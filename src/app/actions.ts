"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  authenticate,
  endSession,
  getCurrentUser,
  registerUser,
  startSession,
} from "@/lib/auth";
import { DIVISIONS, getProduct } from "@/lib/catalog";
import { parseDesign, validateDesign, type DesignDoc } from "@/lib/design";
import {
  advanceStage,
  approveProof,
  createOrder,
  createProofRevision,
  customerDeleteOrder,
  deleteUserAccount,
  deleteDesign,
  generateProductionFiles,
  getOrder,
  getOrderForUser,
  hardDeleteOrder,
  restoreDeletedOrder,
  requestChanges,
  saveDesign,
  type Stage,
} from "@/lib/orders";
import { orderFilePath, saveUpload, uploadStored } from "@/lib/storage";
import { isSupportedArtwork, parseCsv } from "@/lib/print";
import { getSql } from "@/lib/pg";
import { createProofApprovalCheckout, createReorderCheckout } from "@/lib/stripe";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normaliseEmail } from "@/lib/auth";

function fail(pathname: string, message: string): never {
  redirect(`${pathname}${pathname.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`);
}

function done(pathname: string, message: string): never {
  redirect(`${pathname}${pathname.includes("?") ? "&" : "?"}ok=${encodeURIComponent(message)}`);
}

async function currentUserId(): Promise<number> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  return user.id;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export async function signInAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/account");

  const result = await authenticate(email, password);
  if (!result.ok) fail(`/login?next=${encodeURIComponent(next)}`, result.error);

  // Administrators always land in the internal studio after signing in.
  // Customer deep links continue to work through the `next` parameter.
  const user = await getCurrentUser();
  redirect(user?.role === "admin" ? "/admin" : next.startsWith("/") ? next : "/account");
}

export async function signUpAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "");
  const company = String(formData.get("company") ?? "");
  const next = String(formData.get("next") ?? "/account");

  const result = await registerUser({ email, password, name, company });
  if (!result.ok) fail(`/signup?next=${encodeURIComponent(next)}`, result.error);

  redirect(`/login?next=${encodeURIComponent(next.startsWith("/") ? next : "/account")}&error=${encodeURIComponent("Account created. Sign in with your new Supabase account.")}`);
}

export async function signOutAction() {
  await endSession();
  redirect("/login");
}

export async function updateProfileAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account?view=profile");

  const name = String(formData.get("name") ?? "").trim();
  const email = normaliseEmail(String(formData.get("email") ?? ""));
  const company = String(formData.get("company") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (name.length < 2) fail("/account?view=profile", "Please enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("/account?view=profile", "Enter a valid email address.");
  if (password && password.length < 8) fail("/account?view=profile", "A new password must be at least 8 characters.");

  const admin = createAdminClient();
  const { data: duplicate } = await admin.from("users").select("id").eq("email", email).neq("id", user.id).maybeSingle();
  if (duplicate) fail("/account?view=profile", "That email address is already in use.");

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) redirect("/login?next=/account?view=profile");
  const oldEmail = user.email;
  const { error: profileError } = await admin.from("users").update({ name, email, company: company || null }).eq("id", user.id);
  if (profileError) fail("/account?view=profile", "Could not update your profile.");

  const authUpdate: { email?: string; password?: string; email_confirm?: boolean } = {};
  if (email !== oldEmail) {
    authUpdate.email = email;
    authUpdate.email_confirm = true;
  }
  if (password) authUpdate.password = password;
  if (Object.keys(authUpdate).length) {
    const { error: authError } = await admin.auth.admin.updateUserById(authData.user.id, authUpdate);
    if (authError) {
      await admin.from("users").update({ name: user.name, email: oldEmail, company: user.company }).eq("id", user.id);
      fail("/account?view=profile", authError.message);
    }
    await supabase.auth.refreshSession();
  }

  revalidatePath("/account");
  done("/account?view=profile", "Profile updated successfully.");
}

// ---------------------------------------------------------------------------
// Ordering
// ---------------------------------------------------------------------------

export async function createOrderAction(formData: FormData) {
  const user = await getCurrentUser();
  const slug = String(formData.get("slug") ?? "");
  const sizeId = String(formData.get("sizeId") ?? "");
  const materialId = String(formData.get("materialId") ?? "");
  const quantity = Number(formData.get("quantity") ?? 0);
  const notes = String(formData.get("notes") ?? "").slice(0, 600);

  if (!user) {
    const qs = new URLSearchParams({ size: sizeId, material: materialId, qty: String(quantity) }).toString();
    redirect(`/signup?next=${encodeURIComponent(`/products/${slug}?${qs}`)}`);
  }

  let orderId: number;
  try {
    const order = await createOrder({
      userId: user.id,
      slug,
      sizeId,
      materialId,
      quantity,
      notes,
      actorName: user.name,
    });
    orderId = order.id;
  } catch (error) {
    fail(`/products/${slug}`, error instanceof Error ? error.message : "Could not create the order.");
  }

  revalidatePath("/account");
  redirect(`/design/${orderId}`);
}

export async function createOrderFromDesignAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const designId = Number(formData.get("designId") ?? 0);

  const row = (await getSql()`SELECT * FROM designs WHERE id = ${designId} AND user_id = ${user.id}`)[0] as
    | { product_slug: string; config: string; design: string; quantity: number }
    | undefined;
  if (!row) fail("/account", "That saved design no longer exists.");

  const config = (typeof row.config === "string" ? JSON.parse(row.config) : row.config) as { sizeId: string; materialId: string };
  const design = parseDesign(typeof row.design === "string" ? row.design : JSON.stringify(row.design));
  if (!design) fail("/account", "That saved design is corrupted.");

  let id = 0;
  try {
    const order = await createOrder({
      userId: user.id,
      slug: row.product_slug,
      sizeId: config.sizeId,
      materialId: config.materialId,
      quantity: row.quantity,
      design,
      notes: "Ordered from a saved design",
      actorName: user.name,
    });
    id = order.id;
  } catch (error) {
    fail("/account", error instanceof Error ? error.message : "Could not create the order.");
  }
  redirect(`/design/${id}`);
}

export async function reorderAction(formData: FormData) {
  const userId = await currentUserId();
  const orderId = Number(formData.get("orderId") ?? 0);
  const user = await getCurrentUser();

  const order = await getOrderForUser(orderId, userId);
  if (!order) fail("/account", "Order not found.");

  let checkoutUrl: string;
  try {
    checkoutUrl = await createReorderCheckout(order, user?.email ?? "");
  } catch (error) {
    fail(`/account/orders/${orderId}`, error instanceof Error ? error.message : "Could not reorder.");
  }
  redirect(checkoutUrl);
}

export async function customerDeleteOrderAction(formData: FormData) {
  const userId = await currentUserId();
  const rawOrderId = String(formData.get("orderId") ?? "").trim();
  const orderId = Number(rawOrderId);
  if (!Number.isInteger(orderId) || orderId < 1) {
    fail("/account", "That order could not be found.");
  }
  try {
    await customerDeleteOrder(orderId, userId);
  } catch (error) {
    fail("/account", error instanceof Error ? error.message : "Could not delete the order.");
  }
  revalidatePath("/account");
  revalidatePath(`/account/orders/${orderId}`);
  done("/account", "Order removed from your account.");
}

export async function saveDesignAction(formData: FormData) {
  const userId = await currentUserId();
  const orderId = Number(formData.get("orderId") ?? 0);
  const raw = String(formData.get("design") ?? "");
  const doc = parseDesign(raw);
  const order = await getOrderForUser(orderId, userId);
  if (!order) fail("/account", "Order not found.");
  if (!doc) fail(`/design/${orderId}`, "The design could not be read.");

  const issues = validateDesign(doc, order.config.template);
  if (issues.length) fail(`/design/${orderId}`, issues[0].message);

  await getSql()`UPDATE orders SET design = ${getSql().json(doc)}, updated_at = now() WHERE id = ${orderId}`;
  done(`/design/${orderId}`, "Design saved.");
}

export async function saveDesignToLibraryAction(formData: FormData) {
  const userId = await currentUserId();
  const orderId = Number(formData.get("orderId") ?? 0);
  const name = String(formData.get("name") ?? "Saved design").slice(0, 120);
  const order = await getOrderForUser(orderId, userId);
  if (!order || !order.design) fail("/account", "Order not found.");

  await saveDesign({
    userId,
    name,
    productSlug: order.product_slug,
    sizeId: order.config.sizeId,
    materialId: order.config.materialId,
    design: order.design,
    quantity: order.quantity,
  });
  done(`/account/orders/${orderId}`, "Saved to your design library.");
}

export async function deleteDesignAction(formData: FormData) {
  const userId = await currentUserId();
  await deleteDesign(Number(formData.get("designId") ?? 0), userId);
  done("/account", "Saved design removed.");
}

/** Customer submits artwork and asks for a proof. */
export async function submitProofAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const orderId = Number(formData.get("orderId") ?? 0);
  const raw = String(formData.get("design") ?? "");
  const note = String(formData.get("note") ?? "").slice(0, 400);
  const order = await getOrderForUser(orderId, user.id);
  if (!order) fail("/account", "Order not found.");

  const doc: DesignDoc | null = raw ? parseDesign(raw) : order.design;
  if (!doc) fail(`/design/${orderId}`, "There is no artwork to proof yet.");

  const issues = validateDesign(doc, order.config.template);
  if (issues.length) fail(`/design/${orderId}`, issues[0].message);

  await getSql()`UPDATE orders SET design = ${getSql().json(doc)}, updated_at = now() WHERE id = ${orderId}`;

  try {
    await createProofRevision(orderId, doc, user.name, note || "Submitted by customer");
  } catch (error) {
    fail(`/design/${orderId}`, error instanceof Error ? error.message : "Could not create the proof.");
  }

  revalidatePath(`/account/orders/${orderId}`);
  done(`/account/orders/${orderId}`, "Proof issued — review and approve it below.");
}

export async function approveProofAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const orderId = Number(formData.get("orderId") ?? 0);
  const base = user.role === "admin" ? `/admin/jobs/${orderId}` : `/account/orders/${orderId}`;
  const order = user.role === "admin" ? await getOrder(orderId) : await getOrderForUser(orderId, user.id);
  if (!order) fail("/account", "Order not found.");

  if (user.role !== "admin" && !order.paid_at) {
    let checkoutUrl: string;
    try {
      checkoutUrl = await createProofApprovalCheckout(order, user.email);
    } catch (error) {
      fail(base, error instanceof Error ? error.message : "Could not start secure payment.");
    }
    redirect(checkoutUrl);
  }

  try {
    await approveProof(orderId, user.name);
  } catch (error) {
    fail(base, error instanceof Error ? error.message : "Could not approve the proof.");
  }
  revalidatePath(base);
  done(base, "Proof approved — print files unlocked.");
}

export async function requestChangesAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const orderId = Number(formData.get("orderId") ?? 0);
  const message = String(formData.get("message") ?? "").trim().slice(0, 400);
  const base = user.role === "admin" ? `/admin/jobs/${orderId}` : `/account/orders/${orderId}`;
  const order = user.role === "admin" ? await getOrder(orderId) : await getOrderForUser(orderId, user.id);
  if (!order) fail("/account", "Order not found.");
  if (message.length < 3) fail(base, "Tell us what needs changing.");

  await requestChanges(orderId, user.name, message);
  revalidatePath(base);
  done(base, "Change request logged — the studio has been notified.");
}

/** Attach finished artwork (PDF/SVG/AI/PNG) instead of designing in-browser. */
export async function uploadArtworkAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const orderId = Number(formData.get("orderId") ?? 0);
  const order = await getOrderForUser(orderId, user.id);
  if (!order) fail("/account", "Order not found.");

  const file = formData.get("artwork");
  if (!(file instanceof File) || file.size === 0) fail(`/account/orders/${orderId}`, "Choose a file to upload.");
  if (!isSupportedArtwork(file.name)) fail(`/account/orders/${orderId}`, "Use PDF, SVG, AI, PNG, JPG or TIFF.");
  if (file.size > 25 * 1024 * 1024) fail(`/account/orders/${orderId}`, "Files must be 25 MB or smaller.");

  const bytes = Buffer.from(await file.arrayBuffer());
  const url = await saveUpload(file.name, bytes);

  await getSql()`INSERT INTO files (order_id, kind, label, path, size_bytes, meta) VALUES (${orderId}, 'artwork_upload', ${`Customer artwork - ${file.name}`}, ${url}, ${bytes.length}, ${getSql().json({ filename: file.name })})`;
  await getSql()`UPDATE orders SET proof_status = 'awaiting_approval', status = CASE WHEN status IN ('order','quote') THEN 'proof' ELSE status END, updated_at = now() WHERE id = ${orderId}`;
  await getSql()`INSERT INTO order_events (order_id, stage, actor, note) VALUES (${orderId}, 'proof', ${user.name}, ${`Supplied artwork uploaded: ${file.name}`})`;
  done(`/account/orders/${orderId}`, "Artwork uploaded — the studio will check it and issue a proof.");
}

/** Attach a CSV for variable-data products (race numbers, bulk jobs). */
export async function uploadCsvAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const orderId = Number(formData.get("orderId") ?? 0);
  const order = await getOrderForUser(orderId, user.id);
  if (!order) fail("/account", "Order not found.");

  if (order.files_unlocked || ["production", "completed", "cancelled"].includes(order.status)) {
    fail(`/account/orders/${orderId}`, "Variable data can no longer be changed after production has been released.");
  }

  const product = getProduct(order.product_slug);
  if (!product?.variableData) fail(`/account/orders/${orderId}`, "This product does not use variable data.");

  const file = formData.get("csv");
  if (!(file instanceof File) || file.size === 0) fail(`/account/orders/${orderId}`, "Choose a CSV file.");
  if (file.size > 2 * 1024 * 1024) fail(`/account/orders/${orderId}`, "CSV must be under 2 MB.");

  const text = await file.text();
  const table = parseCsv(text);
  if (!table.columns.length) fail(`/account/orders/${orderId}`, "That CSV has no header row.");
  if (!table.rows.length) fail(`/account/orders/${orderId}`, "That CSV has no data rows.");
  if (table.rows.length > 2000) fail(`/account/orders/${orderId}`, "Limit is 2,000 rows per file.");

  const target = orderFilePath(order.order_number, order.product_name, "data", "csv");
  await uploadStored(target, Buffer.from(text, "utf8"), "text/csv");

  await getSql()`DELETE FROM data_sets WHERE order_id = ${orderId}`;
  await getSql()`INSERT INTO data_sets (order_id, filename, rows, columns) VALUES (${orderId}, ${file.name}, ${table.rows.length}, ${getSql().json(table.columns)})`;

  done(`/account/orders/${orderId}`, `${table.rows.length} rows loaded from ${file.name}.`);
}

export async function markNotificationsReadAction() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  await getSql()`UPDATE notifications SET read_at = now() WHERE user_id = ${user.id} AND read_at IS NULL`;
  revalidatePath("/account");
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

async function requireAdminUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") redirect("/account?error=admin-only");
  return user;
}

export async function adminAdvanceStageAction(formData: FormData) {
  const user = await requireAdminUser();
  const orderId = Number(formData.get("orderId") ?? 0);
  const stage = String(formData.get("stage") ?? "") as Stage;
  const note = String(formData.get("note") ?? "").slice(0, 300);

  try {
    await advanceStage(orderId, stage, user.name, note || undefined);
  } catch (error) {
    fail(`/admin/jobs/${orderId}`, error instanceof Error ? error.message : "Could not move the job.");
  }
  revalidatePath(`/admin/jobs/${orderId}`);
  revalidatePath("/admin");
  done(`/admin/jobs/${orderId}`, `Job moved to ${stage}.`);
}

export async function adminIssueProofAction(formData: FormData) {
  const user = await requireAdminUser();
  const orderId = Number(formData.get("orderId") ?? 0);
  const note = String(formData.get("note") ?? "").slice(0, 300);
  const order = await getOrder(orderId);
  if (!order?.design) fail(`/admin/jobs/${orderId}`, "This job has no artwork to proof.");

  try {
    await createProofRevision(orderId, order.design, user.name, note || "Proof issued by studio");
  } catch (error) {
    fail(`/admin/jobs/${orderId}`, error instanceof Error ? error.message : "Could not issue the proof.");
  }
  revalidatePath(`/admin/jobs/${orderId}`);
  done(`/admin/jobs/${orderId}`, "Proof issued and sent to the customer.");
}

export async function adminGenerateFilesAction(formData: FormData) {
  await requireAdminUser();
  const orderId = Number(formData.get("orderId") ?? 0);
  try {
    const files = await generateProductionFiles(orderId);
    revalidatePath(`/admin/jobs/${orderId}`);
    done(`/admin/jobs/${orderId}`, `${files.length} production files generated.`);
  } catch (error) {
    fail(`/admin/jobs/${orderId}`, error instanceof Error ? error.message : "Could not generate files.");
  }
}

export async function adminRestoreOrderAction(formData: FormData) {
  const user = await requireAdminUser();
  const orderId = Number(formData.get("orderId") ?? 0);
  try {
    await restoreDeletedOrder(orderId, user.name);
  } catch (error) {
    fail(`/admin/jobs/${orderId}`, error instanceof Error ? error.message : "Could not restore the order.");
  }
  revalidatePath("/admin");
  revalidatePath(`/admin/jobs/${orderId}`);
  done("/admin", "Order restored.");
}

export async function adminHardDeleteOrderAction(formData: FormData) {
  await requireAdminUser();
  const orderId = Number(formData.get("orderId") ?? 0);
  try {
    await hardDeleteOrder(orderId);
  } catch (error) {
    fail(`/admin/jobs/${orderId}`, error instanceof Error ? error.message : "Could not permanently delete the order.");
  }
  revalidatePath("/admin");
  done("/admin", "Order permanently deleted.");
}

export async function adminSetRoleAction(formData: FormData) {
  const user = await requireAdminUser();
  const userId = Number(formData.get("userId") ?? 0);
  const role = String(formData.get("role") ?? "customer");
  if (userId === user.id) fail("/admin/customers", "You cannot change your own role.");
  if (!["customer", "admin"].includes(role)) fail("/admin/customers", "Unknown role.");

  await getSql()`UPDATE users SET role = ${role} WHERE id = ${userId}`;
  revalidatePath("/admin/customers");
  done("/admin/customers", "Role updated.");
}

export async function adminDeleteUserAction(formData: FormData) {
  const admin = await requireAdminUser();
  const userId = Number(formData.get("userId") ?? 0);
  if (!Number.isInteger(userId) || userId <= 0) fail("/admin/customers", "Invalid user account.");
  if (userId === admin.id) fail("/admin/customers", "You cannot delete your own administrator account.");

  let result: Awaited<ReturnType<typeof deleteUserAccount>>;
  try {
    result = await deleteUserAccount(userId);
  } catch (error) {
    fail("/admin/customers", error instanceof Error ? error.message : "Could not delete the user account.");
  }
  revalidatePath("/admin/customers");
  revalidatePath("/admin");
  done("/admin/customers", `${result.name} and all related data were permanently deleted.`);
}

export async function adminToggleProductAction(formData: FormData) {
  await requireAdminUser();
  const slug = String(formData.get("slug") ?? "");
  const active = String(formData.get("active") ?? "1") === "1" ? 1 : 0;
  const product = getProduct(slug);
  if (!product) fail("/admin/products", "Unknown catalogue product.");
  const sql = getSql();
  await sql`INSERT INTO products (slug, division, name, tagline, description, base_price, base_width, base_height, min_qty, qty_step, definition, active)
    VALUES (${product.slug}, ${product.division}, ${product.name}, ${product.tagline}, ${product.description}, ${product.basePrice}, ${product.baseWidthMm}, ${product.baseHeightMm}, ${product.minQty}, ${product.qtyStep}, ${sql.json(product)}, ${Boolean(active)})
    ON CONFLICT (slug) DO UPDATE SET active = EXCLUDED.active, definition = EXCLUDED.definition`;
  revalidatePath("/admin/products");
  revalidatePath("/products");
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/gallery");
  revalidatePath("/");
  done("/admin/products", active ? "Product published." : "Product hidden from the storefront.");
}

export async function adminUpdateProductImageAction(formData: FormData) {
  await requireAdminUser();
  const slug = String(formData.get("slug") ?? "");
  const file = formData.get("image");
  const product = getProduct(slug);
  if (!product) fail("/admin/products", "Unknown catalogue product.");
  if (!(file instanceof File) || file.size === 0) fail("/admin/products", "Choose an image first.");
  if (file.size > 8 * 1024 * 1024) fail("/admin/products", "Images must be 8 MB or smaller.");
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) fail("/admin/products", "Use a PNG, JPG, WebP or SVG image.");
  const url = await saveUpload(file.name || `${slug}.jpg`, Buffer.from(await file.arrayBuffer()));
  const sql = getSql();
  await sql`INSERT INTO products (slug, division, name, tagline, description, base_price, base_width, base_height, min_qty, qty_step, definition, active)
    VALUES (${product.slug}, ${product.division}, ${product.name}, ${product.tagline}, ${product.description}, ${product.basePrice}, ${product.baseWidthMm}, ${product.baseHeightMm}, ${product.minQty}, ${product.qtyStep}, ${sql.json({ ...product, imageUrl: url })}, true)
    ON CONFLICT (slug) DO UPDATE SET definition = EXCLUDED.definition`;
  revalidatePath("/admin/products");
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/gallery");
  revalidatePath(`/products/${slug}`);
  done("/admin/products", `${product.name} photo updated.`);
}

export async function adminUpdateProductAction(formData: FormData) {
  await requireAdminUser();
  const slug = String(formData.get("slug") ?? "");
  const product = getProduct(slug);
  if (!product) fail("/admin/products", "Unknown catalogue product.");
  const division = String(formData.get("division") ?? product.division);
  if (!DIVISIONS.some((item) => item.slug === division)) fail("/admin/products", "Choose a valid catalogue division.");
  const number = (key: string, fallback: number) => { const value = Number(formData.get(key)); return Number.isFinite(value) ? value : fallback; };
  const sizes = product.sizes.map((size, index) => index === 0 ? { ...size, widthMm: number("baseWidthMm", size.widthMm), heightMm: number("baseHeightMm", size.heightMm), label: `${number("baseWidthMm", size.widthMm)} × ${number("baseHeightMm", size.heightMm)} mm` } : size);
  const definition = {
    ...product,
    name: String(formData.get("name") ?? product.name).trim(),
    division: division as typeof product.division,
    tagline: String(formData.get("tagline") ?? product.tagline).trim(),
    description: String(formData.get("description") ?? product.description).trim(),
    basePrice: number("basePrice", product.basePrice),
    minQty: Math.max(1, Math.round(number("minQty", product.minQty))),
    qtyStep: Math.max(1, Math.round(number("qtyStep", product.qtyStep))),
    baseWidthMm: number("baseWidthMm", product.baseWidthMm),
    baseHeightMm: number("baseHeightMm", product.baseHeightMm),
    printMarginMm: number("printMarginMm", product.printMarginMm),
    bleedMm: number("bleedMm", product.bleedMm),
    dpi: Math.max(72, Math.round(number("dpi", product.dpi))),
    turnaround: String(formData.get("turnaround") ?? product.turnaround).trim(),
    tint: String(formData.get("tint") ?? product.tint).trim(),
    variableData: formData.get("variableData") === "on",
    sizes,
  };
  const sql = getSql();
  const current = await sql`SELECT active FROM products WHERE slug = ${slug}` as unknown as { active: boolean }[];
  await sql`INSERT INTO products (slug, division, name, tagline, description, base_price, base_width, base_height, min_qty, qty_step, definition, active)
    VALUES (${slug}, ${definition.division}, ${definition.name}, ${definition.tagline}, ${definition.description}, ${definition.basePrice}, ${definition.baseWidthMm}, ${definition.baseHeightMm}, ${definition.minQty}, ${definition.qtyStep}, ${sql.json(definition)}, ${current[0]?.active ?? true})
    ON CONFLICT (slug) DO UPDATE SET division = EXCLUDED.division, name = EXCLUDED.name, tagline = EXCLUDED.tagline, description = EXCLUDED.description, base_price = EXCLUDED.base_price, base_width = EXCLUDED.base_width, base_height = EXCLUDED.base_height, min_qty = EXCLUDED.min_qty, qty_step = EXCLUDED.qty_step, definition = EXCLUDED.definition`;
  revalidatePath("/admin/products");
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/gallery");
  revalidatePath(`/products/${slug}`);
  done("/admin/products", `${definition.name} updated.`);
}

export async function adminUpdatePricingAction(formData: FormData) {
  await requireAdminUser();
  const sql = getSql();
  const vatRate = Math.max(0, Math.min(1, Number(formData.get("vatRate")) / 100));
  const tiers = String(formData.get("tiers") ?? "[]");
  let parsedTiers: { minQty: number; pct: number }[];
  try {
    const raw = JSON.parse(tiers);
    if (!Array.isArray(raw)) throw new Error();
    // The editor serializes discount percentages as decimal fractions
    // (5% is 0.05), matching PricingConfig and the pricing engine.
    parsedTiers = raw.map((tier) => ({ minQty: Math.max(1, Math.round(Number(tier.minQty))), pct: Math.max(0, Math.min(1, Number(tier.pct))) })).filter((tier) => Number.isFinite(tier.minQty) && Number.isFinite(tier.pct));
  } catch {
    fail("/admin/pricing", "Discount tiers must be valid JSON.");
  }
  if (!parsedTiers.length) fail("/admin/pricing", "Add at least one volume discount tier.");
  await sql`INSERT INTO pricing_settings (id, currency, vat_rate, volume_tiers, updated_at) VALUES (1, 'INR', ${vatRate}, ${sql.json(parsedTiers)}, now()) ON CONFLICT (id) DO UPDATE SET vat_rate = EXCLUDED.vat_rate, volume_tiers = EXCLUDED.volume_tiers, updated_at = now()`;

  const slug = String(formData.get("slug") ?? "");
  if (slug) {
    const rows = await sql`SELECT definition FROM products WHERE slug = ${slug}` as unknown as { definition: unknown }[];
    const base = getProduct(slug);
    if (!base) fail("/admin/pricing", "Unknown catalogue product.");
    const existing = rows[0]?.definition ? (typeof rows[0].definition === "string" ? JSON.parse(rows[0].definition) : rows[0].definition) : base;
    const basePrice = Math.max(0, Math.round(Number(formData.get("basePriceRupees")) * 100));
    const areaExponent = Math.max(0.01, Number(formData.get("areaExponent")) || base.areaExponent);
    const materials = base.materials.map((material) => ({ ...material, factor: Math.max(0.01, Number(formData.get(`material_${material.id}`)) || material.factor) }));
    const definition = { ...base, ...existing, basePrice, areaExponent, materials };
    await sql`INSERT INTO products (slug, division, name, tagline, description, base_price, base_width, base_height, min_qty, qty_step, definition, active)
      VALUES (${slug}, ${definition.division}, ${definition.name}, ${definition.tagline}, ${definition.description}, ${basePrice}, ${definition.baseWidthMm}, ${definition.baseHeightMm}, ${definition.minQty}, ${definition.qtyStep}, ${sql.json(definition)}, true)
      ON CONFLICT (slug) DO UPDATE SET base_price = EXCLUDED.base_price, definition = EXCLUDED.definition`;
  }
  revalidatePath("/admin/pricing");
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/products/[slug]", "page");
  done("/admin/pricing", slug ? "Pricing and discount rules saved." : "Global pricing rules saved.");
}

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getFile, getOrder } from "@/lib/orders";
import { downloadStored } from "@/lib/storage";

export const runtime = "nodejs";

const CUSTOMER_KINDS = new Set(["proof_pdf", "proof_png", "invoice", "artwork_upload"]);

/**
 * File download. Production output (print_pdf, print_png, variable_zip) is
 * admin-only — the customer view is separated by role, not by hidden links.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const file = await getFile(Number(id));
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const order = await getOrder(file.order_id);
  if (!order) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isOwner = Number(order.user_id) === Number(user.id);
  const isAdmin = user.role === "admin";
  if (!isAdmin && !(isOwner && CUSTOMER_KINDS.has(file.kind))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const bytes = await downloadStored(file.path);
  if (!bytes) return NextResponse.json({ error: "File missing — regenerate it." }, { status: 410 });
  const filename = file.path.split("/").pop() ?? "download";
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": file.path.endsWith(".pdf")
        ? "application/pdf"
        : file.path.endsWith(".zip")
          ? "application/zip"
          : "image/png",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import {
  listDesigns,
  listOrdersForUser,
  latestProof,
  STAGE_LABELS,
  STAGES,
} from "@/lib/orders";
import { listNotifications } from "@/lib/notify";
import { getProduct, money } from "@/lib/catalog";
import { DesignPreview, Empty, ProofChip, SectionTitle, StatusChip, Alert } from "@/components/ui";
import { createOrderFromDesignAction, customerDeleteOrderAction, deleteDesignAction, reorderAction } from "@/app/actions";
import { orderWizardStep, WIZARD_LABELS } from "@/lib/wizard";
import { DeleteOrderButton } from "@/components/delete-order-button";
import { ReorderButton } from "@/components/reorder-button";
import { ProfileEditButton } from "@/components/profile-edit-button";

export const metadata: Metadata = { title: "Dashboard" };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; view?: string; q?: string; status?: string; page?: string }>;
}) {
  const { ok, error, view, q: rawQuery, status: rawStatus, page: rawPage } = await searchParams;
  const user = await requireUser("/account");
  const orders = await listOrdersForUser(user.id);
  const designs = await listDesigns(user.id);
  const notifications = await listNotifications(user.id, 6);

  const awaiting = orders.filter((o) => o.proof_status === "awaiting_approval");
  const spend = orders.reduce((sum, o) => sum + o.total, 0);
  const inProduction = orders.filter((o) => ["proof", "production", "artwork"].includes(o.status)).length;
  const awaitingWithProofs = await Promise.all(awaiting.map(async (order) => ({ order, proof: await latestProof(order.id) })));
  const activeView = ["jobs", "proofs", "saved", "updates", "profile"].includes(view ?? "") ? view! : "jobs";
  const q = String(rawQuery ?? "").trim();
  const status = STAGES.includes(rawStatus as (typeof STAGES)[number]) ? rawStatus! : "all";
  const filteredOrders = orders.filter((order) => {
    const matchesStatus = status === "all" || order.status === status;
    const searchText = `${order.order_number} ${order.product_name} ${STAGE_LABELS[order.status] ?? order.status}`.toLowerCase();
    return matchesStatus && (!q || searchText.includes(q.toLowerCase()));
  });
  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / 10));
  const requestedPage = Math.max(1, Number(rawPage ?? 1) || 1);
  const page = Math.min(requestedPage, pageCount);
  const visibleOrders = filteredOrders.slice((page - 1) * 10, page * 10);
  const orderQueryHref = (nextPage?: number) => {
    const params = new URLSearchParams({ view: "jobs" });
    if (q) params.set("q", q);
    if (status !== "all") params.set("status", status);
    if (nextPage && nextPage > 1) params.set("page", String(nextPage));
    return `/account?${params.toString()}`;
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Customer dashboard</p>
          <h1 className="display mt-2 text-4xl">{user.name.split(" ")[0]}&rsquo;s jobs</h1>
          <p className="spec mt-2 text-ink-soft">
            {user.email}
            {user.company ? ` · ${user.company}` : ""} · account since {new Date().getFullYear()}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/products" className="btn btn-primary">
            Start a new job
          </Link>
          {user.role === "admin" && (
            <Link href="/admin" className="btn btn-ghost">
              Production console
            </Link>
          )}
        </div>
      </div>

      {(ok || error) && <div className="mt-5">{error ? <Alert tone="error">{error}</Alert> : <Alert>{ok}</Alert>}</div>}

      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        {[
          { label: "Jobs to date", value: String(orders.length) },
          { label: "Awaiting approval", value: String(awaiting.length), tone: awaiting.length ? "text-accent" : "" },
          { label: "In flight", value: String(inProduction) },
          { label: "Spend inc VAT", value: money(spend) },
        ].map((stat) => (
          <div key={stat.label} className="card p-4">
            <p className="spec text-ink-soft">{stat.label}</p>
            <p className={`display mt-1 text-2xl ${stat.tone ?? ""}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      <nav className="mt-10 flex gap-2 overflow-x-auto border-b border-line pb-2" aria-label="Dashboard sections">
        {[
          ["jobs", "Order history", orders.length],
          ["proofs", "Proofs waiting", awaiting.length],
          ["saved", "Saved artwork", designs.length],
          ["updates", "Recent updates", notifications.length],
          ["profile", "Profile & settings", null],
        ].map(([key, label, count]) => (
          <Link key={key} href={`/account?view=${key}`} className={`btn shrink-0 px-3 py-2 text-xs ${activeView === key ? "btn-dark" : "btn-ghost"}`}>
            {label} {count !== null && <span className={`ml-1 opacity-70 ${key === "proofs" && awaiting.length ? "text-accent" : ""}`}>{count}</span>}
          </Link>
        ))}
      </nav>

      {/* ------------------------------------------------------ awaiting proofs */}
      <section className={`mt-5 ${activeView === "proofs" ? "" : "hidden"}`}>
        <SectionTitle
          eyebrow="Action needed"
          title="Proofs waiting on you"
          note="Nothing goes to press until you approve it. Every revision is kept, so the approved version is always on record."
        />
        <div className="mt-4 space-y-3">
          {awaiting.length === 0 && (
            <Empty>No proofs waiting. New jobs appear here as soon as artwork is submitted.</Empty>
          )}
          {awaitingWithProofs.map(({ order, proof }) => {
            return (
              <div key={order.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                {proof && <DesignPreview doc={proof.design} className="w-28 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="spec">{order.order_number}</span>
                    <ProofChip state={order.proof_status} />
                    {proof && <span className="chip bg-white text-ink-soft">v{proof.version}</span>}
                  </div>
                  <p className="mt-1 font-semibold">{order.product_name}</p>
                  <p className="spec text-ink-soft">
                    {order.config.template.widthMm} × {order.config.template.heightMm} mm · {order.quantity} units
                  </p>
                </div>
                <Link href={`/account/orders/${order.id}`} className="btn btn-primary shrink-0">
                  Review & approve
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* ------------------------------------------------------------ orders */}
      <section className={`mt-5 ${activeView === "jobs" ? "" : "hidden"}`}>
        <SectionTitle eyebrow="Order history" title="Every job, with its status" />
        <form action="/account" method="get" className="mt-4 flex flex-wrap gap-2 rounded-[3px] border border-line bg-paper-soft p-3">
          <input type="hidden" name="view" value="jobs" />
          <label className="min-w-[220px] flex-1">
            <span className="sr-only">Search orders</span>
            <input name="q" defaultValue={q} className="input w-full" placeholder="Search order number or product" />
          </label>
          <label>
            <span className="sr-only">Filter orders by status</span>
            <select name="status" defaultValue={status} className="select min-w-[165px]">
              <option value="all">All statuses</option>
              {STAGES.map((stage) => <option key={stage} value={stage}>{STAGE_LABELS[stage]}</option>)}
            </select>
          </label>
          <button className="btn btn-dark" type="submit">Search</button>
          {(q || status !== "all") && <Link href="/account?view=jobs" className="btn btn-ghost">Clear</Link>}
        </form>
        <div className="mt-4 overflow-hidden rounded-[3px] border border-line bg-paper-soft">
          {orders.length === 0 ? (
            <div className="p-4">
              <Empty>No orders yet. Start with a price in the calculator, then configure a job.</Empty>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-4">
              <Empty>No orders match your search or selected status.</Empty>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {visibleOrders.map((order) => (
                <div key={order.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/account/orders/${order.id}`} className="spec font-semibold hover:underline">
                        {order.order_number}
                      </Link>
                      <StatusChip status={order.status} />
                      <ProofChip state={order.proof_status} />
                    </div>
                    <p className="mt-1 text-sm font-semibold">{order.product_name}</p>
                    <p className="spec text-ink-soft">
                      {new Date(order.created_at).toLocaleDateString("en-GB")} · {order.quantity} units ·{" "}
                      {money(order.total)} inc VAT
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={orderWizardStep(order) === "artwork" ? `/design/${order.id}` : `/account/orders/${order.id}`} className="btn btn-ghost px-3 py-1.5 text-xs">
                      {WIZARD_LABELS[orderWizardStep(order)]}
                    </Link>
                    <a
                      href={`/api/invoice/${order.id}`}
                      className="btn btn-ghost px-3 py-1.5 text-xs"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Invoice
                    </a>
                    {order.status === "completed" && (
                      <ReorderButton
                        orderId={order.id}
                        orderNumber={order.order_number}
                        productName={order.product_name}
                        action={reorderAction}
                      />
                    )}
                    {["quote", "order", "artwork", "proof"].includes(order.status) && !order.deleted_at && (
                      <DeleteOrderButton orderId={order.id} orderNumber={order.order_number} productName={order.product_name} action={customerDeleteOrderAction} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        {filteredOrders.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="spec text-ink-soft">Page {page} of {pageCount} · {filteredOrders.length} {filteredOrders.length === 1 ? "job" : "jobs"}</p>
            <div className="flex gap-2">
              {page > 1 ? <Link href={orderQueryHref(page - 1)} className="btn btn-ghost px-3 py-2 text-xs">Previous</Link> : <span className="btn btn-ghost cursor-not-allowed px-3 py-2 text-xs opacity-50">Previous</span>}
              {page < pageCount ? <Link href={orderQueryHref(page + 1)} className="btn btn-dark px-3 py-2 text-xs">Next</Link> : <span className="btn btn-dark cursor-not-allowed px-3 py-2 text-xs opacity-50">Next</span>}
            </div>
          </div>
        )}
      </section>

      {/* ------------------------------------------------------------ designs */}
      <section className={`mt-10 ${activeView === "saved" ? "" : "hidden"}`}>
        <SectionTitle
          eyebrow="Design library"
          title="Saved artwork"
          note="A saved design carries its size and stock with it — reorder without redesigning."
        />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {designs.length === 0 && (
            <div className="sm:col-span-2 lg:col-span-3">
              <Empty>Nothing saved yet. Open a job and choose “Save to library”.</Empty>
            </div>
          )}
          {designs.map((design) => {
            const product = getProduct(design.product_slug);
            return (
              <div key={design.id} className="card flex flex-col p-3">
                <DesignPreview doc={design.design} showTrim={false} />
                <p className="mt-3 text-sm font-semibold">{design.name}</p>
                <p className="spec text-ink-soft">
                  {product?.name ?? design.product_slug} · {design.config.sizeId} · {design.quantity} units
                </p>
                <div className="mt-3 flex gap-2 border-t border-line pt-3">
                  <form action={createOrderFromDesignAction} className="flex-1">
                    <input type="hidden" name="designId" value={design.id} />
                    <button className="btn btn-primary w-full px-3 py-1.5 text-xs">Use design</button>
                  </form>
                  <form action={deleteDesignAction}>
                    <input type="hidden" name="designId" value={design.id} />
                    <button className="btn btn-ghost px-3 py-1.5 text-xs">Delete</button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ----------------------------------------------------- notifications */}
      <section className={`mt-10 ${activeView === "updates" ? "" : "hidden"}`}>
        <div className="card p-5">
          <SectionTitle eyebrow="Notifications" title="Recent updates" />
          <ul className="mt-4 space-y-3">
            {notifications.length === 0 && <li className="text-sm text-ink-soft">Nothing yet.</li>}
            {notifications.map((n) => (
              <li key={n.id} className="border-b border-line pb-3 last:border-0 last:pb-0">
                <p className="text-sm font-semibold">{n.subject}</p>
                <p className="text-sm text-ink-soft">{n.body}</p>
                <p className="spec mt-1 text-ink-soft">
                  {new Date(n.created_at).toLocaleDateString("en-GB")} ·{" "}
                  {n.read_at ? "read" : "unread"}
                </p>
              </li>
            ))}
          </ul>
        </div>

      </section>

      <section className={`mt-10 ${activeView === "profile" ? "" : "hidden"}`}>
        <div className="card p-5">
          <div className="flex items-start justify-between gap-4"><SectionTitle eyebrow="Account" title="Profile & settings" /><ProfileEditButton name={user.name} email={user.email} company={user.company} /></div>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between border-b border-line/70 pb-2">
              <dt className="text-ink-soft">Name</dt>
              <dd className="font-semibold">{user.name}</dd>
            </div>
            <div className="flex justify-between border-b border-line/70 pb-2">
              <dt className="text-ink-soft">Email</dt>
              <dd className="spec">{user.email}</dd>
            </div>
            <div className="flex justify-between border-b border-line/70 pb-2">
              <dt className="text-ink-soft">Club / company</dt>
              <dd className="spec">{user.company ?? "—"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">Role</dt>
              <dd className="spec capitalize">{user.role}</dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}

import Link from "next/link";
import { listAllOrders, STAGE_LABELS, STATUS_TONE } from "@/lib/orders";
import { money } from "@/lib/catalog";

const QUEUE_STAGES = ["quote", "order", "artwork", "proof", "production", "completed"] as const;

function queryHref(status: string, q: string, page?: number) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (q) params.set("q", q);
  if (page && page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/admin/jobs${query ? `?${query}` : ""}`;
}

export default async function ProductionPipelinePage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const params = await searchParams;
  const status = QUEUE_STAGES.includes(params.status as (typeof QUEUE_STAGES)[number]) ? params.status! : "all";
  const q = String(params.q ?? "").trim();
  const allOrders = await listAllOrders({ statuses: status === "all" ? [...QUEUE_STAGES] : undefined, status: status === "all" ? "all" : status, q });
  const pageCount = Math.max(1, Math.ceil(allOrders.length / 10));
  const requestedPage = Math.max(1, Number(params.page ?? 1) || 1);
  const page = Math.min(requestedPage, pageCount);
  const orders = allOrders.slice((page - 1) * 10, page * 10);

  return (
    <div>
      <p className="eyebrow">Users & orders · production pipeline</p>
      <h1 className="display mt-2 text-3xl">Production queue</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-soft">Review every order from quote through completed production.</p>

      <form action="/admin/jobs" method="get" className="mt-6 flex max-w-2xl flex-wrap gap-2">
        {status !== "all" && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={q} className="input min-w-[260px] flex-1" placeholder="Search order number, product, or customer" />
        <button className="btn btn-dark" type="submit">Search</button>
        {q && <Link href={queryHref(status, "")} className="btn btn-ghost">Clear</Link>}
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={queryHref("all", q)} className={`btn px-3 py-2 text-xs ${status === "all" ? "btn-dark" : "btn-ghost"}`}>All jobs</Link>
        {QUEUE_STAGES.map((stage) => <Link key={stage} href={queryHref(stage, q)} className={`btn px-3 py-2 text-xs ${status === stage ? "btn-dark" : "btn-ghost"}`}>{STAGE_LABELS[stage]}</Link>)}
      </div>

      <div className="card mt-5 overflow-x-auto">
        <table className="w-full min-w-[900px] text-left">
          <thead className="border-b border-line bg-white/60"><tr>{["Order", "Customer", "Product", "Value", "Stage", "File readiness", "Action"].map((h) => <th className="px-4 py-3 spec font-normal text-ink-soft" key={h}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {orders.map((order) => <tr className="hover:bg-white/50" key={order.id}>
              <td className="px-4 py-3"><Link href={`/admin/jobs/${order.id}`} className="spec font-semibold hover:underline">{order.order_number}</Link><p className="mt-1 spec text-ink-soft">{new Date(order.created_at).toLocaleDateString("en-GB")}</p></td>
              <td className="px-4 py-3 text-sm">{order.customer_name}<p className="spec text-ink-soft">{order.customer_email}</p></td>
              <td className="px-4 py-3 text-sm">{order.product_name}<p className="spec text-ink-soft">{order.quantity} units</p></td>
              <td className="px-4 py-3 spec">{money(order.total)}</td>
              <td className="px-4 py-3"><span className={`chip ${STATUS_TONE[order.status] ?? "bg-stone-200 text-stone-700"}`}>{STAGE_LABELS[order.status] ?? order.status}</span></td>
              <td className="px-4 py-3 spec">{order.status === "completed" ? <span className="text-moss">Completed</span> : order.status === "quote" ? <span className="text-ink-soft">Quote pending</span> : order.status === "order" ? <span className="text-ink-soft">Awaiting artwork</span> : order.status === "artwork" ? <span className="text-ink-soft">Artwork in progress</span> : order.files_unlocked ? <span className="text-moss">Ready for production</span> : <span className="text-ink-soft">Awaiting approval</span>}</td>
              <td className="px-4 py-3"><Link href={`/admin/jobs/${order.id}`} className="btn btn-ghost px-3 py-2 text-xs">Order details</Link></td>
            </tr>)}
          </tbody>
        </table>
        {orders.length === 0 && <p className="p-8 text-center text-sm text-ink-soft">No jobs match your search or selected stage.</p>}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="spec text-ink-soft">Page {page} of {pageCount} · {allOrders.length} jobs</p>
        <div className="flex gap-2">
          {page > 1 ? <Link href={queryHref(status, q, page - 1)} className="btn btn-ghost px-3 py-2 text-xs">Previous</Link> : <span className="btn btn-ghost cursor-not-allowed px-3 py-2 text-xs opacity-50">Previous</span>}
          {page < pageCount ? <Link href={queryHref(status, q, page + 1)} className="btn btn-dark px-3 py-2 text-xs">Next</Link> : <span className="btn btn-dark cursor-not-allowed px-3 py-2 text-xs opacity-50">Next</span>}
        </div>
      </div>
    </div>
  );
}

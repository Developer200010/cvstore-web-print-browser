import Link from "next/link";
import { listAdminFiles } from "@/lib/orders";
import { ProductionDownloads } from "@/components/production-downloads";

export default async function AdminFilesPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const params = await searchParams;
  const q = String(params.q ?? "").trim().toLowerCase();
  const files = await listAdminFiles();
  const visibleFiles = q ? files.filter((file) => [file.order_number, file.product_name, file.customer_name].some((value) => value.toLowerCase().includes(q))) : files;
  const groups = Array.from(visibleFiles.reduce((map, file) => {
    const current = map.get(file.order_id) ?? { order_id: file.order_id, order_number: file.order_number, product_name: file.product_name, customer_name: file.customer_name, created_at: file.created_at, files: [] as typeof files };
    const existing = current.files.find((item) => item.kind === file.kind);
    if (!existing || new Date(file.created_at).getTime() > new Date(existing.created_at).getTime()) current.files = [...current.files.filter((item) => item.kind !== file.kind), file];
    if (new Date(file.created_at).getTime() > new Date(current.created_at).getTime()) current.created_at = file.created_at;
    map.set(file.order_id, current);
    return map;
  }, new Map<number, { order_id: number; order_number: string; product_name: string; customer_name: string; created_at: string; files: typeof files }>()).values());
  const pageCount = Math.max(1, Math.ceil(groups.length / 10));
  const requestedPage = Math.max(1, Number(params.page ?? 1) || 1);
  const page = Math.min(requestedPage, pageCount);
  const visibleGroups = groups.slice((page - 1) * 10, page * 10);
  const queryHref = (nextPage?: number) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (nextPage && nextPage > 1) query.set("page", String(nextPage));
    const value = query.toString();
    return `/admin/files${value ? `?${value}` : ""}`;
  };

  return <div><p className="eyebrow">Production output</p><h1 className="display mt-2 text-3xl">Print-ready files</h1><p className="mt-2 max-w-2xl text-sm text-ink-soft">Each order appears once with its catalogue product. Use Download files to choose the required output.</p><form action="/admin/files" method="get" className="mt-6 flex max-w-2xl gap-2"><label className="relative flex-1"><span className="sr-only">Search files</span><input name="q" defaultValue={params.q ?? ""} className="input w-full pl-4" placeholder="Search order number, product, or customer" /></label><button className="btn btn-dark gap-2" type="submit" aria-label="Search"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg><span>Search</span></button>{q && <Link href="/admin/files" className="btn btn-ghost">Clear</Link>}</form><div className="card mt-5 overflow-x-auto"><table className="w-full min-w-[900px] table-fixed text-left"><colgroup><col className="w-[31%]" /><col className="w-[20%]" /><col className="w-[18%]" /><col className="w-[19%]" /><col className="w-[12%]" /></colgroup><thead className="border-b border-line bg-white/60"><tr>{["File", "Order", "Customer", "Generated", "Download"].map((h) => <th className="px-4 py-3 spec font-normal text-ink-soft" key={h}>{h}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleGroups.map((group) => <tr className="hover:bg-white/50" key={group.order_id}><td className="px-4 py-4"><p className="text-sm font-semibold">{group.product_name}</p><p className="spec text-ink-soft">Production files</p></td><td className="px-4 py-4"><Link href={`/admin/jobs/${group.order_id}`} className="spec font-semibold hover:underline">{group.order_number}</Link></td><td className="px-4 py-4 text-sm">{group.customer_name}</td><td className="px-4 py-4 spec">{new Date(group.created_at).toLocaleString("en-GB")}</td><td className="px-4 py-4"><ProductionDownloads files={group.files} /></td></tr>)}</tbody></table>{groups.length === 0 && <p className="p-8 text-center text-sm text-ink-soft">{q ? "No files match your search." : "No production files have been generated yet."}</p>}</div>{groups.length > 0 && <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="spec text-ink-soft">Page {page} of {pageCount} · {groups.length} {groups.length === 1 ? "order" : "orders"}</p><div className="flex gap-2">{page > 1 ? <Link href={queryHref(page - 1)} className="btn btn-ghost px-3 py-2 text-xs">Previous</Link> : <span className="btn btn-ghost cursor-not-allowed px-3 py-2 text-xs opacity-50">Previous</span>}{page < pageCount ? <Link href={queryHref(page + 1)} className="btn btn-dark px-3 py-2 text-xs">Next</Link> : <span className="btn btn-dark cursor-not-allowed px-3 py-2 text-xs opacity-50">Next</span>}</div></div>}</div>;
}

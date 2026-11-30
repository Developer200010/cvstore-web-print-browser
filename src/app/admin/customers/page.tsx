import Link from "next/link";
import { listCustomers } from "@/lib/orders";
import { money } from "@/lib/catalog";
import { Alert } from "@/components/ui";
import { adminDeleteUserAction } from "@/app/actions";
import { DeleteUserButton } from "@/components/delete-user-button";
import { requireAdmin } from "@/lib/auth";

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; q?: string; page?: string }>;
}) {
  const { ok, error, q: rawQuery, page: rawPage } = await searchParams;
  await requireAdmin();
  const customers = await listCustomers();
  const q = String(rawQuery ?? "").trim();
  const filteredCustomers = customers.filter((customer) => {
    if (!q) return true;
    const searchText = `${customer.name} ${customer.email} ${customer.company ?? ""}`.toLowerCase();
    return searchText.includes(q.toLowerCase());
  });
  const pageCount = Math.max(1, Math.ceil(filteredCustomers.length / 10));
  const requestedPage = Math.max(1, Number(rawPage ?? 1) || 1);
  const page = Math.min(requestedPage, pageCount);
  const visibleCustomers = filteredCustomers.slice((page - 1) * 10, page * 10);
  const queryHref = (nextPage?: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (nextPage && nextPage > 1) params.set("page", String(nextPage));
    const query = params.toString();
    return `/admin/customers${query ? `?${query}` : ""}`;
  };

  return (
    <div>
      <p className="eyebrow">Users & orders</p>
      <h1 className="display mt-2 text-3xl">Customer accounts</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-soft">Manage customer accounts, order history, spending, and account removal from one place.</p>
      {(ok || error) && <div className="mt-4">{error ? <Alert tone="error">{error}</Alert> : <Alert>{ok}</Alert>}</div>}

      <form action="/admin/customers" method="get" className="mt-6 flex max-w-2xl flex-wrap gap-2">
        <label className="min-w-[260px] flex-1">
          <span className="sr-only">Search customers</span>
          <input name="q" defaultValue={q} className="input w-full" placeholder="Search name, email, or company" />
        </label>
        <button className="btn btn-dark" type="submit">Search</button>
        {q && <Link href="/admin/customers" className="btn btn-ghost">Clear</Link>}
      </form>

      <div className="card mt-5 overflow-x-auto">
        <table className="w-full min-w-[1180px] table-fixed text-left">
          <colgroup>
            <col className="w-[18%]" /><col className="w-[22%]" /><col className="w-[18%]" />
            <col className="w-[15%]" /><col className="w-[12%]" /><col className="w-[15%]" />
          </colgroup>
          <thead className="border-b border-line bg-white/60">
            <tr>{["Name", "Email", "Company", "Order number", "Spend", "Actions"].map((h) => <th key={h} className="px-4 py-3 spec font-normal text-ink-soft">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visibleCustomers.map((customer) => (
              <tr key={customer.id} className="align-middle hover:bg-white/50">
                <td className="px-4 py-4 text-sm font-semibold">{customer.name}</td>
                <td className="px-4 py-4"><span className="spec block truncate" title={customer.email}>{customer.email}</span></td>
                <td className="px-4 py-4"><span className="spec block truncate text-ink-soft" title={customer.company ?? "—"}>{customer.company ?? "—"}</span></td>
                <td className="px-4 py-4 spec">{customer.orders}</td>
                <td className="px-4 py-4 spec whitespace-nowrap">{money(customer.spend)}</td>
                <td className="px-4 py-4"><DeleteUserButton userId={customer.id} name={customer.name} email={customer.email} action={adminDeleteUserAction} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredCustomers.length === 0 && <p className="p-8 text-center text-sm text-ink-soft">{q ? "No customers match your search." : "No customer accounts yet."}</p>}
      </div>

      {filteredCustomers.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="spec text-ink-soft">Page {page} of {pageCount} · {filteredCustomers.length} {filteredCustomers.length === 1 ? "customer" : "customers"}</p>
          <div className="flex gap-2">
            {page > 1 ? <Link href={queryHref(page - 1)} className="btn btn-ghost px-3 py-2 text-xs">Previous</Link> : <span className="btn btn-ghost cursor-not-allowed px-3 py-2 text-xs opacity-50">Previous</span>}
            {page < pageCount ? <Link href={queryHref(page + 1)} className="btn btn-dark px-3 py-2 text-xs">Next</Link> : <span className="btn btn-dark cursor-not-allowed px-3 py-2 text-xs opacity-50">Next</span>}
          </div>
        </div>
      )}
    </div>
  );
}

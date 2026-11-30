import { adminStats } from "@/lib/orders";
import { DIVISIONS, money } from "@/lib/catalog";
import { getSql } from "@/lib/pg";

type MonthRow = { month: string; orders: number; revenue: number };

export default async function AdminReportsPage() {
  const stats = await adminStats();
  const months = await getSql()`SELECT to_char(created_at, 'YYYY-MM') AS month, COUNT(*)::int AS orders, COALESCE(SUM(total),0)::int AS revenue FROM orders GROUP BY month ORDER BY month DESC LIMIT 12` as unknown as MonthRow[];

  const peak = Math.max(1, ...stats.byDivision.map((d) => d.revenue));
  const customers = await getSql()`SELECT u.name, u.company, COUNT(o.id)::int AS jobs, COALESCE(SUM(o.total),0)::int AS spend FROM users u JOIN orders o ON o.user_id=u.id AND o.deleted_at IS NULL GROUP BY u.id ORDER BY spend DESC LIMIT 8` as unknown as { name: string; company: string | null; jobs: number; spend: number }[];

  const avg = stats.orders ? Math.round(stats.revenue / stats.orders) : 0;

  return (
    <div>
      <p className="eyebrow">Reports & analytics</p>
      <h1 className="display mt-2 text-3xl">Throughput and revenue</h1>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Orders", value: String(stats.orders) },
          { label: "Revenue inc VAT", value: money(stats.revenue) },
          { label: "Average order", value: money(avg) },
          { label: "Customers", value: String(stats.customers) },
        ].map((stat) => (
          <div key={stat.label} className="card p-4">
            <p className="spec text-ink-soft">{stat.label}</p>
            <p className="display mt-1 text-2xl">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <p className="eyebrow">Revenue by product family</p>
          <div className="mt-4 space-y-3">
            {stats.byDivision.length === 0 && <p className="text-sm text-ink-soft">No orders yet.</p>}
            {stats.byDivision.map((row) => {
              const division = DIVISIONS.find((d) => d.slug === row.division);
              return (
                <div key={row.division}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold">{division?.name ?? row.division}</span>
                    <span className="spec text-ink-soft">
                      {row.orders} jobs · {money(row.revenue)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-line/60">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${Math.max(4, (row.revenue / peak) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card p-5">
          <p className="eyebrow">Last 12 months</p>
          <div className="mt-4 overflow-hidden rounded-[2px] border border-line">
            <table className="w-full text-sm">
              <thead className="bg-white">
                <tr>
                  <th className="px-3 py-2 text-left spec text-ink-soft">Month</th>
                  <th className="px-3 py-2 text-right spec text-ink-soft">Orders</th>
                  <th className="px-3 py-2 text-right spec text-ink-soft">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {months.length === 0 && (
                  <tr>
                    <td className="px-3 py-3 text-ink-soft" colSpan={3}>
                      No orders yet.
                    </td>
                  </tr>
                )}
                {months.map((row) => (
                  <tr key={row.month}>
                    <td className="px-3 py-2 spec">{row.month}</td>
                    <td className="px-3 py-2 text-right spec">{row.orders}</td>
                    <td className="px-3 py-2 text-right spec">{money(row.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card p-5 lg:col-span-2">
          <p className="eyebrow">Top accounts</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {customers.length === 0 && <p className="text-sm text-ink-soft">No customer orders yet.</p>}
            {customers.map((customer) => (
              <div key={customer.name} className="flex items-center justify-between gap-2 rounded-[3px] border border-line bg-white px-3 py-2">
                <div>
                  <p className="text-sm font-semibold">{customer.name}</p>
                  <p className="spec text-ink-soft">{customer.company ?? "—"}</p>
                </div>
                <p className="spec text-right">
                  {customer.jobs} jobs
                  <br />
                  {money(customer.spend)}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

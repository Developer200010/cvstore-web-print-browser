import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { AdminNav } from "@/components/admin-nav";

export const metadata: Metadata = { title: "Admin studio" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <div className="admin-layout"><AdminNav /><main className="admin-main"><header className="admin-topbar"><div><p className="eyebrow">Internal workspace</p><p className="mt-1 text-sm font-semibold">Production administration</p></div><div><span className="status-dot" aria-label="Signed in" /></div></header><div className="admin-content">{children}</div></main></div>;
}

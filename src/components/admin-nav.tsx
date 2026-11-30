"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AdminLogoutButton } from "@/components/admin-logout-button";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", description: "Operations overview", icon: "▦" },
  { href: "/admin/customers", label: "Users & orders", description: "Customers and job history", icon: "♙" },
  { href: "/admin/jobs", label: "Production pipeline", description: "Move jobs through stages", icon: "→" },
  { href: "/admin/files", label: "Print-ready files", description: "Download production output", icon: "⇩" },
  { href: "/admin/products", label: "Products & templates", description: "Catalogue and print settings", icon: "◇" },
  { href: "/admin/pricing", label: "Pricing", description: "INR, GST and discounts", icon: "₹" },
  { href: "/admin/reports", label: "Reports & analytics", description: "Revenue and performance", icon: "⌁" },
];

export function AdminNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => href === "/admin" ? pathname === href : pathname.startsWith(href);
  return (
    <>
      <button className="admin-menu-button" onClick={() => setOpen(true)} aria-label="Open admin navigation">☰</button>
      {open && <button className="admin-nav-backdrop" onClick={() => setOpen(false)} aria-label="Close admin navigation" />}
      <aside className={`admin-sidebar ${open ? "is-open" : ""}`}>
        <div className="flex items-start justify-between gap-3">
          <Link href="/admin" className="block" onClick={() => setOpen(false)}><span className="eyebrow">Digital Heroes</span><span className="display mt-2 block text-xl">Admin studio</span></Link>
          <button className="admin-close-button" onClick={() => setOpen(false)} aria-label="Close admin navigation">×</button>
        </div>
        <div className="mt-8"><p className="eyebrow px-3">Workspace</p><nav className="mt-2 space-y-1" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={`admin-nav-link ${isActive(item.href) ? "is-active" : ""}`}><span className="admin-nav-icon" aria-hidden>{item.icon}</span><span><strong>{item.label}</strong><small>{item.description}</small></span></Link>)}
        </nav></div>
        <div className="admin-sidebar-footer"><div className="flex items-center gap-2"><span className="status-dot" /><span className="spec">Administrator</span></div><AdminLogoutButton /></div>
      </aside>
    </>
  );
}

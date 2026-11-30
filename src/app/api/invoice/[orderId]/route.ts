import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getOrder } from "@/lib/orders";
import { getSql } from "@/lib/pg";
import { renderInvoicePdf } from "@/lib/print";

export const runtime = "nodejs";

/** VAT invoice on demand, built from the order record itself. */
export async function GET(_request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { orderId } = await params;
  const order = await getOrder(Number(orderId));
  if (!order) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (user.role !== "admin" && order.user_id !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const customer = (await getSql()`SELECT name, email, company FROM users WHERE id = ${order.user_id}`)[0] as { name: string; email: string; company: string | null } | undefined;

  const pdf = await renderInvoicePdf({
    orderNumber: order.order_number,
    date: new Date(order.created_at).toLocaleDateString("en-GB"),
    customerName: customer?.name ?? "Customer",
    company: customer?.company ?? null,
    email: customer?.email ?? "",
    productName: order.product_name,
    quantity: order.quantity,
    unitPrice: order.unit_price,
    subtotal: order.subtotal,
    discountPct: order.discount_pct,
    discountAmount: order.discount_amount,
    vat: order.vat,
    total: order.total,
  });

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${order.order_number}_invoice.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

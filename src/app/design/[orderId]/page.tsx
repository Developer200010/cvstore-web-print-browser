import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getOrderForUser } from "@/lib/orders";
import { defaultDesign } from "@/lib/design";
import { Designer } from "@/components/designer";

export const metadata: Metadata = { title: "Designer" };

export default async function DesignPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const numericOrderId = Number(orderId);
  if (!Number.isInteger(numericOrderId) || numericOrderId < 1) {
    redirect("/account?error=That+order+could+not+be+found.");
  }
  const user = await requireUser(`/design/${orderId}`);
  const order = await getOrderForUser(numericOrderId, user.id);
  if (!order) {
    redirect("/account?error=That+order+is+not+available+in+your+account.");
  }

  const template = order.config.template;
  const design =
    order.design ??
    defaultDesign(order.product_slug, template.widthMm, template.heightMm, template.printArea);

  return (
    <Designer
      orderId={order.id}
      orderNumber={order.order_number}
      productName={order.product_name}
      productSlug={order.product_slug}
      template={template}
      initialDesign={design}
      backHref={`/account/orders/${order.id}`}
    />
  );
}

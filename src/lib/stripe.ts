import Stripe from "stripe";
import { approveProof, getOrder, latestProof, markOrderPaid, reorder, type Order } from "@/lib/orders";

let client: Stripe | undefined;

export function getStripe(): Stripe {
  if (!client) {
    const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (!secretKey) throw new Error("Missing STRIPE_SECRET_KEY.");
    client = new Stripe(secretKey);
  }
  return client;
}

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

export async function createProofApprovalCheckout(order: Order, email: string): Promise<string> {
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    customer_email: email,
    line_items: [
      {
        price_data: {
          currency: "inr",
          unit_amount: order.total,
          product_data: { name: `${order.product_name} — ${order.order_number}` },
        },
        quantity: 1,
      },
    ],
    metadata: { kind: "proof_approval", orderId: String(order.id) },
    success_url: `${siteUrl()}/api/stripe/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl()}/account/orders/${order.id}?error=Payment%20cancelled.%20Your%20proof%20is%20still%20waiting%20for%20approval.`,
  });

  if (!session.url) throw new Error("Stripe did not return a checkout URL.");
  return session.url;
}

export async function createReorderCheckout(order: Order, email: string): Promise<string> {
  if (order.status !== "completed" || order.proof_status !== "approved" || !order.files_unlocked || !order.paid_at) {
    throw new Error("Only completed, paid orders with approved artwork can be reordered.");
  }
  const proof = await latestProof(order.id);
  if (!proof?.approved_at) throw new Error("The completed order has no approved proof to reuse.");

  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    customer_email: email,
    line_items: [{
      price_data: {
        currency: "inr",
        unit_amount: order.total,
        product_data: { name: `Reorder — ${order.product_name} — ${order.order_number}` },
      },
      quantity: 1,
    }],
    metadata: { kind: "reorder", sourceOrderId: String(order.id), userId: String(order.user_id) },
    success_url: `${siteUrl()}/api/stripe/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl()}/account?view=jobs&error=Payment%20cancelled.%20The%20reorder%20was%20not%20created.`,
  });

  if (!session.url) throw new Error("Stripe did not return a checkout URL.");
  return session.url;
}

/** Fulfill a paid Checkout Session. Safe to call from both the webhook and success redirect. */
export async function fulfillProofApprovalCheckout(sessionId: string): Promise<number | null> {
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  if (session.payment_status !== "paid") return null;

  const orderId = Number(session.metadata?.orderId ?? 0);
  if (!Number.isInteger(orderId) || orderId <= 0) throw new Error("Stripe session has no valid order.");

  const order = await getOrder(orderId);
  if (!order) throw new Error("The paid order could not be found.");

  if (!order.paid_at) await markOrderPaid(orderId, "Stripe checkout");
  if (order.proof_status !== "approved") await approveProof(orderId, "Stripe checkout");
  return orderId;
}

export async function fulfillReorderCheckout(sessionId: string): Promise<number | null> {
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  if (session.payment_status !== "paid") return null;

  const sourceOrderId = Number(session.metadata?.sourceOrderId ?? 0);
  const userId = Number(session.metadata?.userId ?? 0);
  if (!Number.isInteger(sourceOrderId) || sourceOrderId <= 0 || !Number.isInteger(userId) || userId <= 0) {
    throw new Error("Stripe reorder session has invalid metadata.");
  }

  const created = await reorder(userId, sourceOrderId, "Stripe checkout", session.id);
  return created.id;
}

export async function fulfillStripeCheckout(sessionId: string): Promise<number | null> {
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  if (session.metadata?.kind === "reorder") return fulfillReorderCheckout(sessionId);
  return fulfillProofApprovalCheckout(sessionId);
}

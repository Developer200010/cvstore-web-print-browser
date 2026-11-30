import { NextResponse } from "next/server";
import { fulfillStripeCheckout, getStripe } from "@/lib/stripe";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!signature || !secret) return NextResponse.json({ error: "Stripe webhook is not configured." }, { status: 400 });

  let event;
  try {
    const body = await request.text();
    event = getStripe().webhooks.constructEvent(body, signature, secret);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid webhook." }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    try {
      await fulfillStripeCheckout(event.data.object.id);
    } catch (error) {
      console.error("Stripe checkout fulfillment failed", error);
      return NextResponse.json({ error: "Checkout fulfillment failed." }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}

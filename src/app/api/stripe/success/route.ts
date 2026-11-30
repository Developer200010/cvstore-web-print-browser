import { NextResponse } from "next/server";
import { fulfillStripeCheckout, getStripe } from "@/lib/stripe";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sessionId = url.searchParams.get("session_id");
  if (!sessionId) return NextResponse.redirect(new URL("/account?error=Missing Stripe session.", url.origin));

  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    const orderId = await fulfillStripeCheckout(sessionId);
    if (!orderId) return NextResponse.redirect(new URL("/account?error=Payment was not completed.", url.origin));
    const message = session.metadata?.kind === "reorder"
      ? "Payment received — reorder placed and moved directly to production."
      : "Payment received — proof approved and print files unlocked.";
    return NextResponse.redirect(new URL(`/account/orders/${orderId}?ok=${encodeURIComponent(message)}`, url.origin));
  } catch (error) {
    console.error("Stripe success fulfillment failed", error);
    return NextResponse.redirect(new URL("/account?error=Payment succeeded but the order could not be updated. Please contact the studio.", url.origin));
  }
}

import type { Order } from "./orders";

export const WIZARD_STEPS = ["configure", "artwork", "proof", "production", "complete"] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];

export const WIZARD_LABELS: Record<WizardStep, string> = {
  configure: "Configure",
  artwork: "Artwork",
  proof: "Review & approve",
  production: "Production",
  complete: "Completed",
};

export function orderWizardStep(order: Pick<Order, "status" | "proof_status" | "files_unlocked">): WizardStep {
  if (order.status === "completed") return "complete";
  if (order.status === "production") return "production";
  if (order.proof_status === "approved") return "production";
  if (order.status === "proof" || order.proof_status === "awaiting_approval") return "proof";
  if (order.status === "artwork" || order.proof_status === "changes_requested") return "artwork";
  return "artwork";
}

export function wizardStepIndex(step: WizardStep): number {
  return WIZARD_STEPS.indexOf(step);
}

export function wizardStepHref(step: WizardStep, orderId: number): string {
  if (step === "artwork") return `/design/${orderId}`;
  return `/account/orders/${orderId}`;
}

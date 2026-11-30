import Link from "next/link";
import { WIZARD_LABELS, WIZARD_STEPS, wizardStepHref, wizardStepIndex, type WizardStep } from "@/lib/wizard";

export function OrderWizard({
  orderId,
  current,
  configureHref,
}: {
  orderId?: number;
  current: WizardStep;
  configureHref?: string;
}) {
  const currentIndex = wizardStepIndex(current);

  return (
    <nav aria-label="Order progress" className="card p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        {WIZARD_STEPS.map((step, index) => {
          const complete = index < currentIndex;
          const active = step === current;
          const available = Boolean(configureHref && step === "configure") || Boolean(orderId && index <= currentIndex);
          const className = `chip border ${active ? "border-ink bg-ink text-paper-soft" : complete ? "border-moss/30 bg-moss/10 text-moss" : available ? "border-line bg-white text-ink" : "border-line bg-paper text-ink-soft"}`;
          const content = <span className={className}>{index + 1}. {WIZARD_LABELS[step]}</span>;

          if (available && step === "configure" && configureHref) return <Link key={step} href={configureHref}>{content}</Link>;
          if (available && orderId) return <Link key={step} href={wizardStepHref(step, orderId)}>{content}</Link>;
          return <span key={step} aria-disabled="true">{content}</span>;
        })}
      </div>
      <p className="spec mt-2 text-ink-soft">
        {activeCopy(current)}
      </p>
    </nav>
  );
}

function activeCopy(step: WizardStep): string {
  switch (step) {
    case "configure": return "Choose the product options and confirm the price to begin.";
    case "artwork": return "Create or upload artwork, then send it for proof.";
    case "proof": return "Review the latest proof and approve it or request changes.";
    case "production": return "Your approved job is moving through production.";
    case "complete": return "This job is complete. Your available files and invoice are below.";
  }
}

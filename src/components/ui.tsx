import { designToSvg, type DesignDoc } from "@/lib/design";
import { STAGES, STAGE_LABELS, STATUS_TONE } from "@/lib/orders";

export function StatusChip({ status }: { status: string }) {
  return <span className={`chip ${STATUS_TONE[status] ?? "bg-stone-200 text-stone-700"}`}>{STAGE_LABELS[status] ?? status}</span>;
}

export function ProofChip({ state }: { state: string }) {
  const map: Record<string, string> = {
    none: "bg-stone-200 text-stone-600",
    awaiting_proof: "bg-stone-200 text-stone-600",
    awaiting_approval: "bg-orange-100 text-orange-900",
    approved: "bg-emerald-100 text-emerald-900",
    changes_requested: "bg-rose-100 text-rose-900",
  };
  const label = state.replace(/_/g, " ");
  return <span className={`chip ${map[state] ?? "bg-stone-200 text-stone-600"}`}>{label}</span>;
}

/** The production pipeline as a row of stages, with the current one filled. */
export function Pipeline({ status }: { status: string }) {
  const currentIndex = STAGES.indexOf(status as (typeof STAGES)[number]);
  return (
    <ol className="flex flex-wrap items-center gap-1.5">
      {STAGES.map((stage, i) => {
        const active = stage === status;
        const passed = currentIndex > i && currentIndex !== -1;
        return (
          <li key={stage} className="flex items-center gap-1.5">
            <span
              className={`chip border ${
                active
                  ? "border-ink bg-ink text-paper-soft"
                  : passed
                    ? "border-moss/30 bg-moss/10 text-moss"
                    : "border-line bg-white text-ink-soft"
              }`}
            >
              {STAGE_LABELS[stage]}
            </span>
            {i < STAGES.length - 1 && <span className="text-ink-soft/40">→</span>}
          </li>
        );
      })}
      {status === "cancelled" && <li className="chip bg-stone-200 text-stone-600">cancelled</li>}
    </ol>
  );
}

/** Server-rendered proof thumbnail — same renderer the PDF uses. */
export function DesignPreview({
  doc,
  className = "",
  showTrim = true,
}: {
  doc: DesignDoc;
  className?: string;
  showTrim?: boolean;
}) {
  return (
    <div
      className={`overflow-hidden rounded-[2px] border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${className}`}
      dangerouslySetInnerHTML={{ __html: designToSvg(doc, { showTrim }) }}
    />
  );
}

export function SectionTitle({
  eyebrow,
  title,
  note,
}: {
  eyebrow: string;
  title: string;
  note?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="display mt-1 text-2xl">{title}</h2>
      </div>
      {note && <p className="spec max-w-sm text-ink-soft">{note}</p>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-[3px] border border-dashed border-line px-4 py-6 text-sm text-ink-soft">{children}</p>;
}

export function Alert({ tone = "ok", children }: { tone?: "ok" | "error"; children: React.ReactNode }) {
  const styles =
    tone === "error"
      ? "border-accent/40 bg-accent/10 text-accent-deep"
      : "border-moss/30 bg-moss/10 text-moss";
  return <p className={`rounded-[3px] border px-3 py-2 text-sm ${styles}`}>{children}</p>;
}

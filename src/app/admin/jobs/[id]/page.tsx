import Link from "next/link";
import { notFound } from "next/navigation";
import {
  STAGES,
  STAGE_HELP,
  STAGE_LABELS,
  getOrder,
  latestProof,
  listFiles,
  listOrderEvents,
  listProofEvents,
  listProofs,
} from "@/lib/orders";
import { getProduct, money } from "@/lib/catalog";
import { getSql } from "@/lib/pg";
import { Alert, DesignPreview, Empty, Pipeline, ProofChip, SectionTitle, StatusChip } from "@/components/ui";
import {
  adminAdvanceStageAction,
  adminGenerateFilesAction,
  adminHardDeleteOrderAction,
  adminRestoreOrderAction,
  approveProofAction,
} from "@/app/actions";
import { ConfirmForm } from "@/components/confirm-form";
import { GenerateFilesButton } from "@/components/generate-files-button";
import { AdvanceStageButton } from "@/components/advance-stage-button";
import { ProductionDownloads } from "@/components/production-downloads";

export default async function AdminJobPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const { ok, error } = await searchParams;
  const order = await getOrder(Number(id));
  if (!order) notFound();

  const product = getProduct(order.product_slug);
  const proofs = await listProofs(order.id);
  const proof = await latestProof(order.id);
  const files = await listFiles(order.id);
  const productionFiles = files.filter((file) =>
    ["print_pdf", "print_png", "variable_zip", "invoice"].includes(file.kind),
  );
  const timeline = await listOrderEvents(order.id);
  const proofLog = await listProofEvents(order.id);
  const dataSet = (await getSql()`SELECT filename, rows, columns FROM data_sets WHERE order_id = ${order.id} ORDER BY id DESC LIMIT 1`)[0] as { filename: string; rows: number; columns: string } | undefined;

  const currentIndex = STAGES.indexOf(order.status as (typeof STAGES)[number]);
  const nextStage = STAGES[currentIndex + 1];

  return (
    <div>
      <nav className="flex items-center gap-2 text-ink-soft">
        <Link href="/admin/jobs" className="btn btn-ghost px-3 py-2 text-xs">
          ← Back to jobs
        </Link>
        <span aria-hidden>/</span>
        <span className="spec text-ink">{order.order_number}</span>
      </nav>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-3xl">{order.product_name}</h1>
          <p className="spec mt-1 text-ink-soft">
            {order.order_number} · {order.customer_name} ({order.customer_email}) ·{" "}
            {new Date(order.created_at).toLocaleString("en-GB")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip status={order.status} />
          <ProofChip state={order.proof_status} />
          <span className={`chip ${order.files_unlocked ? "bg-emerald-100 text-emerald-900" : "bg-stone-200 text-stone-600"}`}>
            {order.files_unlocked ? "ready for production" : "files locked"}
          </span>
        </div>
      </div>

      {(ok || error) && <div className="mt-4">{error ? <Alert tone="error">{error}</Alert> : <Alert>{ok}</Alert>}</div>}

      {order.deleted_at && (
        <div className="mt-4 rounded-[3px] border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-accent-deep">
          Deleted by {order.deleted_by} on {new Date(order.deleted_at).toLocaleString("en-GB")}.
          {order.deletion_reason ? ` ${order.deletion_reason}.` : ""}
        </div>
      )}

      <div className="mt-4">
        <Pipeline status={order.status} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.4fr_0.6fr] lg:items-start">
        <div className="space-y-5">
          <section className="card p-5">
            <SectionTitle eyebrow="Artwork & proof" title="Current design" note={`${order.config.template.widthMm} × ${order.config.template.heightMm} mm · print area ${Math.round(order.config.template.printArea.w)} × ${Math.round(order.config.template.printArea.h)} mm`} />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {order.design ? <DesignPreview doc={order.design} /> : <Empty>No artwork on file yet.</Empty>}
              <div className="space-y-3">
                <dl className="space-y-2 text-sm">
                  {[
                    ["Size", `${order.config.template.widthMm} × ${order.config.template.heightMm} mm`],
                    ["Stock", product?.materials.find((m) => m.id === order.config.materialId)?.label ?? order.config.materialId],
                    ["Quantity", String(order.quantity)],
                    ["Output", `${order.config.template.dpi} dpi · bleed ${order.config.template.bleedMm} mm`],
                    ["Total", `${money(order.total)} inc VAT`],
                    ["Payment", order.paid_at ? "Payment done" : "Payment pending"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between border-b border-line/70 pb-1.5">
                      <dt className="text-ink-soft">{k}</dt>
                      <dd className="spec">{v}</dd>
                    </div>
                  ))}
                </dl>
                {dataSet && (
                  <div className="rounded-[3px] border border-line bg-white p-3">
                    <p className="spec text-ink-soft">Variable data</p>
                    <p className="text-sm font-semibold">
                      {dataSet.rows} rows · {dataSet.filename}
                    </p>
                    <p className="spec text-ink-soft">columns: {JSON.parse(dataSet.columns).join(", ")}</p>
                  </div>
                )}
              </div>
            </div>
            <div className="mt-5 border-t border-line pt-5">
              <p className="eyebrow">Proof details</p>
              <h2 className="display mt-2 text-2xl">{proof ? `Revision v${proof.version}` : "No proof issued"}</h2>
            {proof ? (
              <div className="mt-4">
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between border-b border-line/70 pb-1.5">
                      <dt className="text-ink-soft">Issued by</dt>
                      <dd className="spec">{proof.created_by}</dd>
                    </div>
                    <div className="flex justify-between border-b border-line/70 pb-1.5">
                      <dt className="text-ink-soft">Issued</dt>
                      <dd className="spec">{new Date(proof.created_at).toLocaleString("en-GB")}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-ink-soft">Approval</dt>
                      <dd className="spec">
                        {proof.approved_at
                          ? `${new Date(proof.approved_at).toLocaleDateString("en-GB")} · ${proof.approved_by}`
                          : "pending customer"}
                      </dd>
                    </div>
                  </dl>
                  {proof.note && <p className="mt-2 text-sm text-ink-soft">“{proof.note}”</p>}
                  {!proof.approved_at && (
                    <form action={approveProofAction} className="mt-3">
                      <input type="hidden" name="orderId" value={order.id} />
                      <button className="btn btn-ghost w-full text-xs">
                        Approve on the customer&rsquo;s behalf (phone approval)
                      </button>
                    </form>
                  )}
              </div>
            ) : (
              <div className="mt-4">
                <Empty>Issue a proof once artwork is ready — that is the only way files unlock.</Empty>
              </div>
            )}

            {proofLog.length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="eyebrow">Proof log</p>
                <ul className="mt-2 space-y-1">
                  {proofLog.map((entry) => (
                    <li key={entry.id} className="text-xs text-ink-soft">
                      <span className="spec text-ink">v{entry.version}</span> {entry.action.replace(/_/g, " ")} ·{" "}
                      {entry.actor} · {new Date(entry.created_at).toLocaleString("en-GB")}
                      {entry.message ? ` — “${entry.message}”` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {proofs.length > 1 && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="eyebrow">All revisions</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {proofs.map((p) => (
                    <span key={p.id} className="chip bg-white text-ink-soft">
                      v{p.version} · {p.approved_at ? "approved" : "unapproved"}
                    </span>
                  ))}
                </div>
              </div>
            )}
            </div>
          </section>

          <section className="card p-5">
            <SectionTitle eyebrow="Production files" title="Output for the press" />
            <div className="mt-4 space-y-2">
              {productionFiles.length === 0 && <Empty>No files generated yet.</Empty>}
              {productionFiles.map((file) => (
                <div key={file.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-line bg-white px-3 py-2">
                  <div>
                    <p className="text-sm font-semibold">{file.label}</p>
                    <p className="spec text-ink-soft">
                      {file.kind} · {(file.size_bytes / 1024).toFixed(0)} KB · {file.path}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <form action={adminGenerateFilesAction}>
                <input type="hidden" name="orderId" value={order.id} />
                <GenerateFilesButton disabled={!order.files_unlocked} />
              </form>
              <ProductionDownloads files={productionFiles} />
            </div>
            {!order.files_unlocked && (
              <p className="spec mt-2 text-ink-soft">
                Locked: a proof must be approved before files can be generated.
              </p>
            )}
          </section>

        </div>

        <aside className="space-y-4">
          {order.deleted_at && (
            <div className="card border-accent/40 p-5">
              <p className="eyebrow">Deleted order</p>
              <p className="mt-2 text-sm text-ink-soft">This order was removed by the customer before production.</p>
              <form action={adminRestoreOrderAction} className="mt-3">
                <input type="hidden" name="orderId" value={order.id} />
                <button className="btn btn-dark w-full">Restore order</button>
              </form>
              {order.previous_status && ["quote", "order", "artwork", "proof"].includes(order.previous_status) && (
                <ConfirmForm action={adminHardDeleteOrderAction} message="Permanently delete this order and its files? This cannot be undone." className="mt-2">
                  <input type="hidden" name="orderId" value={order.id} />
                  <button className="btn btn-ghost w-full text-accent-deep">Permanently delete</button>
                </ConfirmForm>
              )}
            </div>
          )}
          <div className="card p-5">
            <p className="eyebrow">Advance the pipeline</p>
            {nextStage ? (
              <>
                <p className="mt-2 text-sm text-ink-soft">{STAGE_HELP[nextStage]}</p>
                <form action={adminAdvanceStageAction} className="mt-3 space-y-2">
                  <input type="hidden" name="orderId" value={order.id} />
                  <input type="hidden" name="stage" value={nextStage} />
                  <input name="note" className="input" placeholder="Note for the log (optional)" />
                  <AdvanceStageButton label={`Move to ${STAGE_LABELS[nextStage]} →`} />
                </form>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">This job is complete. Files stay available in the archive.</p>
            )}
          </div>

          <div className="card p-5">
            <p className="eyebrow">Customer</p>
            <p className="mt-2 text-sm font-semibold">{order.customer_name}</p>
            <p className="spec text-ink-soft">{order.customer_email}</p>
            <a href={`mailto:${order.customer_email}?subject=Order ${order.order_number}`} className="btn btn-ghost mt-3 w-full">
              Email customer
            </a>
          </div>

          <section className="card p-5">
            <SectionTitle eyebrow="Timeline" title="Job history" />
            <ol className="mt-4 space-y-3">
              {timeline.map((event) => (
                <li key={event.id} className="flex gap-3">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent" />
                  <div>
                    <p className="text-sm font-semibold">
                      {STAGE_LABELS[event.stage] ?? event.stage}
                      {event.note ? ` — ${event.note}` : ""}
                    </p>
                    <p className="spec text-ink-soft">
                      {event.actor} · {new Date(event.created_at).toLocaleString("en-GB")}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

        </aside>
      </div>
    </div>
  );
}

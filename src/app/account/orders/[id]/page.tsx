import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import {
  getOrderForUser,
  listFiles,
  listOrderEvents,
  listProofEvents,
  listProofs,
  latestProof,
  STAGE_LABELS,
} from "@/lib/orders";
import { getProduct, money } from "@/lib/catalog";
import { getSql } from "@/lib/pg";
import { Alert, DesignPreview, Empty, ProofChip, SectionTitle, StatusChip } from "@/components/ui";
import { OrderWizard } from "@/components/order-wizard";
import { SubmitButton } from "@/components/submit-button";
import { orderWizardStep } from "@/lib/wizard";
import {
  approveProofAction,
  requestChangesAction,
  saveDesignToLibraryAction,
  uploadCsvAction,
} from "@/app/actions";

export const metadata: Metadata = { title: "Order" };

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const { ok, error } = await searchParams;
  const user = await requireUser(`/account/orders/${id}`);
  const order = await getOrderForUser(Number(id), user.id);
  if (!order) notFound();

  const product = getProduct(order.product_slug);
  const proofs = await listProofs(order.id);
  const current = await latestProof(order.id);
  const events = await listProofEvents(order.id);
  const timeline = await listOrderEvents(order.id);
  const files = (await listFiles(order.id)).filter((f) => ["proof_pdf", "proof_png"].includes(f.kind));
  const dataSet = product?.variableData
    ? (await getSql()`SELECT filename, rows, columns FROM data_sets WHERE order_id = ${order.id} ORDER BY id DESC LIMIT 1`)[0] as
        | { filename: string; rows: number; columns: string | string[] }
        | undefined
    : undefined;
  const dataSetColumns = dataSet
    ? Array.isArray(dataSet.columns)
      ? dataSet.columns
      : JSON.parse(dataSet.columns)
    : [];
  const size = product?.sizes.find((s) => s.id === order.config.sizeId);
  const material = product?.materials.find((m) => m.id === order.config.materialId);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav className="spec flex flex-wrap items-center gap-2 text-ink-soft">
        <Link href="/account" className="hover:text-ink">
          Dashboard
        </Link>
        <span aria-hidden>/</span>
        <span className="text-ink">{order.order_number}</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{order.division.replace(/-/g, " ")} division</p>
          <h1 className="display mt-2 text-3xl sm:text-4xl">{order.product_name}</h1>
          <p className="spec mt-2 text-ink-soft">
            {order.quantity} units · {size?.label ?? order.config.sizeId} · {material?.label ?? order.config.materialId} ·{" "}
            {money(order.total)} inc VAT
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip status={order.status} />
          <ProofChip state={order.proof_status} />
        </div>
      </div>

      {(ok || error) && <div className="mt-5">{error ? <Alert tone="error">{error}</Alert> : <Alert>{ok}</Alert>}</div>}

      <div className="mt-5">
        <OrderWizard orderId={order.id} current={orderWizardStep(order)} configureHref={`/account/orders/${order.id}`} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
        <div className="space-y-6">
          {/* ------------------------------------------------------- proof */}
          <section className="card p-5">
            <SectionTitle
              eyebrow="Proof"
              title={current ? `Revision v${current.version}` : "No proof yet"}
              note="Approving the proof unlocks your print files and sends the job to the press."
            />

            {current ? (
              <>
                <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr]">
                  <DesignPreview doc={current.design} />
                  <div className="space-y-3">
                    <dl className="space-y-2 text-sm">
                      <div className="flex justify-between border-b border-line/70 pb-2">
                        <dt className="text-ink-soft">Version</dt>
                        <dd className="spec">v{current.version}</dd>
                      </div>
                      <div className="flex justify-between border-b border-line/70 pb-2">
                        <dt className="text-ink-soft">Issued</dt>
                        <dd className="spec">{new Date(current.created_at).toLocaleString("en-GB")}</dd>
                      </div>
                      <div className="flex justify-between border-b border-line/70 pb-2">
                        <dt className="text-ink-soft">Issued by</dt>
                        <dd className="spec">{current.created_by}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-ink-soft">Approved</dt>
                        <dd className="spec">
                          {current.approved_at
                            ? `${new Date(current.approved_at).toLocaleDateString("en-GB")} · ${current.approved_by}`
                            : "—"}
                        </dd>
                      </div>
                    </dl>
                    {current.note && <p className="text-sm text-ink-soft">“{current.note}”</p>}

                    <Link href={`/design/${order.id}`} className="btn btn-dark w-full">
                      Edit design
                    </Link>

                    <div className="rounded-[3px] border border-line bg-paper-soft p-3">
                      <p className="eyebrow">Save this design</p>
                      <p className="spec mt-1 text-ink-soft">Order {order.order_number}</p>
                      <form action={saveDesignToLibraryAction} className="mt-2 flex gap-2">
                        <input type="hidden" name="orderId" value={order.id} />
                        <input name="name" className="input min-w-0" placeholder="Design name" defaultValue={`${order.product_name} — ${order.order_number}`} required />
                        <button className="btn btn-ghost shrink-0">Save to library</button>
                      </form>
                    </div>

                    {current.approved_at ? (
                      <p className="rounded-[3px] border border-moss/30 bg-moss/10 px-3 py-2 text-sm text-moss">
                        Approved — print files unlocked.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <form action={approveProofAction}>
                          <input type="hidden" name="orderId" value={order.id} />
                          <SubmitButton pendingLabel="Please wait — opening secure payment…">Approve v{current.version} for print</SubmitButton>
                        </form>
                        <form action={requestChangesAction} className="space-y-1.5">
                          <input type="hidden" name="orderId" value={order.id} />
                          <textarea
                            name="message"
                            rows={2}
                            className="textarea resize-none"
                            placeholder="Ask for a change — e.g. make the logo 20% bigger"
                            required
                            minLength={3}
                            maxLength={400}
                          />
                          <button className="btn btn-ghost w-full">Request changes</button>
                        </form>
                      </div>
                    )}
                  </div>
                </div>

                {proofs.length > 1 && (
                  <div className="mt-5 border-t border-line pt-4">
                    <p className="eyebrow">Version history</p>
                    <ul className="mt-2 space-y-2">
                      {proofs.map((proof) => (
                        <li key={proof.id} className="flex items-center justify-between gap-3 text-sm">
                          <span className="spec">v{proof.version}</span>
                          <span className="min-w-0 flex-1 truncate text-ink-soft">{proof.note ?? "—"}</span>
                          <span className="spec text-ink-soft">
                            {proof.approved_at ? `approved ${new Date(proof.approved_at).toLocaleDateString("en-GB")}` : "not approved"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {events.length > 0 && (
                  <div className="mt-5 border-t border-line pt-4">
                    <p className="eyebrow">Approval log</p>
                    <ul className="mt-2 space-y-1.5">
                      {events.map((event) => (
                        <li key={event.id} className="flex flex-wrap gap-2 text-xs text-ink-soft">
                          <span className="spec text-ink">v{event.version}</span>
                          <span>{event.action.replace(/_/g, " ")}</span>
                          <span>· {event.actor}</span>
                          <span>· {new Date(event.created_at).toLocaleString("en-GB")}</span>
                          {event.message && <span className="w-full">“{event.message}”</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <div className="mt-4">
                <Empty>No proof issued yet. Edit your design and send it for proof when ready.</Empty>
                <Link href={`/design/${order.id}`} className="btn btn-dark mt-3 w-full">
                  Edit design
                </Link>
              </div>
            )}
          </section>

          {/* ---------------------------------------------------- timeline */}
          <section className="hidden">
            <SectionTitle eyebrow="Pipeline" title="What has happened so far" />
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
        </div>

        {/* ------------------------------------------------------- sidebar */}
        <aside className="space-y-4">
          <div className="card p-5">
            <p className="eyebrow">Order</p>
            <dl className="mt-3 space-y-2 text-sm">
              {[
                ["Order number", order.order_number],
                ["Placed", new Date(order.created_at).toLocaleDateString("en-GB")],
                ["Quantity", `${order.quantity} units`],
                ["Unit price", money(order.unit_price)],
                ["Subtotal", money(order.subtotal)],
                [
                  `Volume discount${order.discount_pct ? ` (${Math.round(order.discount_pct * 100)}%)` : ""}`,
                  order.discount_amount ? `−${money(order.discount_amount)}` : "—",
                ],
                ["VAT 20%", money(order.vat)],
                [order.paid_at ? "Total paid" : "Total due", money(order.total)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 border-b border-line/70 pb-1.5 last:border-0">
                  <dt className="text-ink-soft">{label}</dt>
                  <dd className="spec text-right">{value}</dd>
                </div>
              ))}
            </dl>
            <a href={`/api/invoice/${order.id}`} className="btn btn-ghost mt-3 w-full" target="_blank" rel="noreferrer">
              Download VAT invoice
            </a>
            {files.length > 0 && (
              <div className="mt-3 space-y-2 border-t border-line pt-3">
                {files.map((file) => (
                  <a
                    key={file.id}
                    href={`/api/files/${file.id}`}
                    className="btn btn-ghost flex w-full items-center justify-between px-3 py-2 text-xs"
                  >
                    <span>{file.label}</span>
                    <span className="spec text-ink-soft">{(file.size_bytes / 1024).toFixed(0)} KB</span>
                  </a>
                ))}
              </div>
            )}
          </div>

          {product?.variableData && !order.deleted_at && !["production", "completed", "cancelled"].includes(order.status) && (
            <section className="card p-5">
              <SectionTitle
                eyebrow="Variable data"
                title="Upload your CSV"
                note="One artwork file will be generated for every row after the proof is approved."
              />
              <form action={uploadCsvAction} encType="multipart/form-data" className="mt-4 space-y-3">
                <input type="hidden" name="orderId" value={order.id} />
                <label className="block">
                  <span className="spec text-ink-soft">CSV file</span>
                  <input name="csv" type="file" accept=".csv,text/csv" required className="input mt-1 file:mr-3 file:border-0 file:bg-ink file:px-3 file:py-2 file:text-xs file:font-semibold file:text-paper" />
                </label>
                <p className="spec text-ink-soft">
                  Include a header row matching your design placeholders, such as <code>number,name,club</code>. Maximum 2 MB and 2,000 rows.
                </p>
                <button type="submit" className="btn btn-dark">Upload CSV</button>
              </form>
              {dataSet && (
                <div className="mt-4 rounded-[3px] border border-moss/30 bg-moss/10 p-3">
                  <p className="spec text-moss">Loaded variable data</p>
                  <p className="mt-1 text-sm font-semibold">{dataSet.rows} rows · {dataSet.filename}</p>
                  <p className="spec mt-1 text-moss">Columns: {dataSetColumns.join(", ")}</p>
                </div>
              )}
            </section>
          )}

          {order.notes && (
            <div className="card p-5">
              <p className="eyebrow">Notes</p>
              <p className="mt-2 text-sm text-ink-soft">{order.notes}</p>
            </div>
          )}

          <div className="hidden">
            <p className="eyebrow">Need a hand?</p>
            <p className="mt-2 text-sm text-ink-soft">
              Questions on stock, colour or turnaround go to the studio — quote {order.order_number}.
            </p>
            <a href="mailto:studio@digitalheroes.co.uk" className="btn btn-ghost mt-3 w-full">
              Email the studio
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}

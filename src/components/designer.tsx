"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import {
  FONTS,
  defaultDesign,
  layoutText,
  rotatedBounds,
  uid,
  type DesignDoc,
  type DesignElement,
  type ImageElement,
  type ShapeElement,
  type TextElement,
} from "@/lib/design";
import type { PrintTemplate } from "@/lib/catalog";
import { saveDesignAction, submitProofAction } from "@/app/actions";
import { OrderWizard } from "@/components/order-wizard";

const SWATCHES = ["#14140f", "#ffffff", "#e85532", "#1d4d3f", "#2b3a67", "#8a6a2f", "#7a2e4a"];

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function ProofSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="btn btn-primary mt-3 w-full disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? "Please wait — creating proof…" : "Send for proof →"}
    </button>
  );
}

function DraftSaveButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="btn btn-ghost w-full disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? "Please wait — saving draft…" : "Save draft"}
    </button>
  );
}

/**
 * Constrain an element to the printable rectangle. Rejects nothing silently:
 * the geometry is rewritten so the artwork can never be built unprintably,
 * and the server validates the same rule again on save.
 */
function fitToArea(el: DesignElement, area: { x: number; y: number; w: number; h: number }): DesignElement {
  let w = Math.max(2, el.w);
  let h = Math.max(1, el.h);
  for (let i = 0; i < 40; i++) {
    const b = rotatedBounds({ ...el, x: 0, y: 0, w, h });
    if (b.w <= area.w + 0.001 && b.h <= area.h + 0.001) break;
    w *= 0.94;
    h *= 0.94;
  }
  const b = rotatedBounds({ ...el, x: 0, y: 0, w, h });
  const xMin = area.x + b.w / 2 - w / 2;
  const xMax = area.x + area.w - b.w / 2 - w / 2;
  const yMin = area.y + b.h / 2 - h / 2;
  const yMax = area.y + area.h - b.h / 2 - h / 2;
  return {
    ...el,
    w,
    h,
    x: clamp(el.x, Math.min(xMin, xMax), Math.max(xMin, xMax)),
    y: clamp(el.y, Math.min(yMin, yMax), Math.max(yMin, yMax)),
  };
}

export function Designer({
  orderId,
  orderNumber,
  productName,
  productSlug,
  template,
  initialDesign,
  backHref,
}: {
  orderId: number;
  orderNumber: string;
  productName: string;
  productSlug: string;
  template: PrintTemplate;
  initialDesign: DesignDoc;
  backHref: string;
}) {
  const [doc, setDoc] = useState<DesignDoc>(initialDesign);
  const [selectedId, setSelectedId] = useState<string | null>(initialDesign.elements[0]?.id ?? null);
  const [pxPerMm, setPxPerMm] = useState(2);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const pageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    mode: "move" | "resize";
    id: string;
    startX: number;
    startY: number;
    origin: { x: number; y: number; w: number; h: number };
  } | null>(null);

  const area = template.printArea;
  const selected = doc.elements.find((el) => el.id === selectedId) ?? null;

  // Keep millimetres → pixels in sync with the rendered page width.
  useEffect(() => {
    const node = pageRef.current;
    if (!node) return;
    const measure = () => setPxPerMm(node.clientWidth / doc.widthMm || 2);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [doc.widthMm]);

  const update = useCallback((id: string, patch: Partial<DesignElement>) => {
    setDoc((prev) => ({
      ...prev,
      elements: prev.elements.map((el) =>
        el.id === id ? fitToArea({ ...el, ...patch } as DesignElement, area) : el,
      ),
    }));
  }, [area]);

  function onPointerDown(event: React.PointerEvent, el: DesignElement, mode: "move" | "resize") {
    event.stopPropagation();
    event.preventDefault();
    setSelectedId(el.id);
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    drag.current = {
      mode,
      id: el.id,
      startX: event.clientX,
      startY: event.clientY,
      origin: { x: el.x, y: el.y, w: el.w, h: el.h },
    };
  }

  function onPointerMove(event: React.PointerEvent) {
    const state = drag.current;
    if (!state) return;
    const dx = (event.clientX - state.startX) / pxPerMm;
    const dy = (event.clientY - state.startY) / pxPerMm;
    setDoc((prev) => ({
      ...prev,
      elements: prev.elements.map((el) => {
        if (el.id !== state.id) return el;
        if (state.mode === "move") {
          return fitToArea({ ...el, x: state.origin.x + dx, y: state.origin.y + dy }, area);
        }
        return fitToArea({ ...el, w: state.origin.w + dx, h: state.origin.h + dy }, area);
      }),
    }));
  }

  function endDrag() {
    drag.current = null;
  }

  function addText() {
    const el: TextElement = {
      id: uid("text"),
      type: "text",
      text: "New line of type",
      font: "sans",
      sizeMm: Math.max(3, Math.min(10, area.h / 6)),
      weight: "600",
      color: "#14140f",
      align: "left",
      tracking: 0,
      uppercase: false,
      x: area.x + area.w * 0.1,
      y: area.y + area.h * 0.4,
      w: area.w * 0.8,
      h: area.h * 0.2,
      rotation: 0,
    };
    setDoc((prev) => ({ ...prev, elements: [...prev.elements, fitToArea(el, area)] }));
    setSelectedId(el.id);
  }

  function addShape(shape: ShapeElement["shape"]) {
    const el: ShapeElement = {
      id: uid("shape"),
      type: "shape",
      shape,
      color: "#e85532",
      x: area.x + area.w * 0.1,
      y: area.y + area.h * 0.7,
      w: shape === "rule" ? area.w * 0.4 : area.w * 0.25,
      h: shape === "rule" ? 0.8 : area.h * 0.15,
      rotation: 0,
    };
    setDoc((prev) => ({ ...prev, elements: [...prev.elements, fitToArea(el, area)] }));
    setSelectedId(el.id);
  }

  async function addLogo(file: File) {
    setUploading(true);
    setMessage(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "Upload failed");
      const el: ImageElement = {
        id: uid("img"),
        type: "image",
        src: json.url,
        opacity: 1,
        x: area.x + area.w * 0.25,
        y: area.y + area.h * 0.25,
        w: area.w * 0.5,
        h: area.h * 0.5,
        rotation: 0,
      };
      setDoc((prev) => ({ ...prev, elements: [...prev.elements, fitToArea(el, area)] }));
      setSelectedId(el.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function removeSelected() {
    if (!selectedId) return;
    setDoc((prev) => ({ ...prev, elements: prev.elements.filter((el) => el.id !== selectedId) }));
    setSelectedId(null);
  }

  function duplicateSelected() {
    if (!selected) return;
    const copy = fitToArea({ ...selected, id: uid(selected.type), x: selected.x + 3, y: selected.y + 3 }, area);
    setDoc((prev) => ({ ...prev, elements: [...prev.elements, copy] }));
    setSelectedId(copy.id);
  }

  const designJson = useMemo(() => JSON.stringify(doc), [doc]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Designer · {orderNumber}</p>
          <h1 className="display mt-1 text-2xl sm:text-3xl">{productName}</h1>
          <p className="spec mt-1 text-ink-soft">
            Trim {Math.round(doc.widthMm)} × {Math.round(doc.heightMm)} mm · print area{" "}
            {Math.round(area.w)} × {Math.round(area.h)} mm · editing is locked to the dashed area
          </p>
        </div>
        <Link href={backHref} className="btn btn-ghost">
          ← Back to order
        </Link>
      </div>

      <div className="mt-5">
        <OrderWizard orderId={orderId} current="artwork" configureHref={`/account/orders/${orderId}`} />
      </div>

      {message && (
        <p className="mt-4 rounded-[3px] border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-accent-deep">
          {message}
        </p>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px] lg:items-start">
        {/* ---------------------------------------------------------- stage */}
        <div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={addText} className="btn btn-ghost px-3 py-1.5 text-xs">
              + Text
            </button>
            <button type="button" onClick={() => addShape("rect")} className="btn btn-ghost px-3 py-1.5 text-xs">
              + Block
            </button>
            <button type="button" onClick={() => addShape("rule")} className="btn btn-ghost px-3 py-1.5 text-xs">
              + Rule
            </button>
            <label className="btn btn-ghost cursor-pointer px-3 py-1.5 text-xs">
              {uploading ? "Uploading…" : "+ Logo / image"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void addLogo(file);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                const next = defaultDesign(productSlug, doc.widthMm, doc.heightMm, area);
                setDoc(next);
                setSelectedId(next.elements[0]?.id ?? null);
              }}
              className="btn btn-ghost ml-auto px-3 py-1.5 text-xs"
            >
              Reset composition
            </button>
          </div>

          <div className="design-stage mt-3 rounded-[4px] p-3 sm:p-6">
            <div
              ref={pageRef}
              className="design-page mx-auto w-full max-w-[560px] select-none"
              style={{ aspectRatio: `${doc.widthMm} / ${doc.heightMm}`, background: doc.background, touchAction: "none" }}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerLeave={endDrag}
              onClick={() => setSelectedId(null)}
            >
              <div
                className="print-area absolute"
                style={{
                  left: `${(area.x / doc.widthMm) * 100}%`,
                  top: `${(area.y / doc.heightMm) * 100}%`,
                  width: `${(area.w / doc.widthMm) * 100}%`,
                  height: `${(area.h / doc.heightMm) * 100}%`,
                }}
              />
              {doc.elements.map((el) => {
                const isSelected = el.id === selectedId;
                const style: React.CSSProperties = {
                  left: `${(el.x / doc.widthMm) * 100}%`,
                  top: `${(el.y / doc.heightMm) * 100}%`,
                  width: `${(el.w / doc.widthMm) * 100}%`,
                  height: `${(el.h / doc.heightMm) * 100}%`,
                  transform: `rotate(${el.rotation}deg)`,
                };

                if (el.type === "text") {
                  const layout = layoutText(el);
                  return (
                    <div
                      key={el.id}
                      className="design-element overflow-hidden"
                      data-selected={isSelected}
                      style={style}
                      onPointerDown={(e) => onPointerDown(e, el, "move")}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(el.id);
                      }}
                    >
                      <div
                        style={{
                          fontFamily: FONTS[el.font],
                          fontSize: `${layout.fontSizeMm * pxPerMm}px`,
                          lineHeight: 1.16,
                          fontWeight: Number(el.weight),
                          color: el.color,
                          letterSpacing: `${el.tracking * layout.fontSizeMm * pxPerMm}px`,
                          textAlign: el.align,
                          textTransform: el.uppercase ? "uppercase" : "none",
                          height: "100%",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "center",
                          whiteSpace: "pre",
                        }}
                      >
                        {layout.lines.map((line, i) => (
                          <span key={i}>{line || " "}</span>
                        ))}
                      </div>
                      {isSelected && (
                        <span
                          className="design-handle"
                          onPointerDown={(e) => onPointerDown(e, el, "resize")}
                          aria-hidden
                        />
                      )}
                    </div>
                  );
                }

                if (el.type === "shape") {
                  return (
                    <div
                      key={el.id}
                      className="design-element"
                      data-selected={isSelected}
                      style={{
                        ...style,
                        background: el.color,
                        borderRadius: el.shape === "ellipse" ? "999px" : 0,
                      }}
                      onPointerDown={(e) => onPointerDown(e, el, "move")}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(el.id);
                      }}
                    >
                      {isSelected && (
                        <span className="design-handle" onPointerDown={(e) => onPointerDown(e, el, "resize")} aria-hidden />
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={el.id}
                    className="design-element"
                    data-selected={isSelected}
                    style={style}
                    onPointerDown={(e) => onPointerDown(e, el, "move")}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(el.id);
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={el.src}
                      alt=""
                      draggable={false}
                      style={{ width: "100%", height: "100%", objectFit: "contain", opacity: el.opacity }}
                    />
                    {isSelected && (
                      <span className="design-handle" onPointerDown={(e) => onPointerDown(e, el, "resize")} aria-hidden />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <p className="spec mt-2 text-ink-soft">
            Drag to move · corner handle to resize · nothing can leave the print area. Approve a proof to unlock print
            files.
          </p>
        </div>

        {/* ------------------------------------------------------ inspector */}
        <div className="space-y-3">
          <div className="card p-4">
            <p className="eyebrow">Selection</p>
            {!selected && <p className="mt-2 text-sm text-ink-soft">Pick an element on the artwork to edit it.</p>}
            {selected && selected.type === "text" && (
              <div className="mt-3 space-y-3">
                <textarea
                  className="textarea resize-none"
                  rows={3}
                  value={selected.text}
                  onChange={(e) => update(selected.id, { text: e.target.value } as Partial<TextElement>)}
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="spec text-ink-soft">Font</span>
                    <select
                      className="select mt-1"
                      value={selected.font}
                      onChange={(e) => update(selected.id, { font: e.target.value as TextElement["font"] })}
                    >
                      <option value="sans">Sans</option>
                      <option value="serif">Serif</option>
                      <option value="mono">Mono</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="spec text-ink-soft">Weight</span>
                    <select
                      className="select mt-1"
                      value={selected.weight}
                      onChange={(e) => update(selected.id, { weight: e.target.value as TextElement["weight"] })}
                    >
                      <option value="400">Regular</option>
                      <option value="600">Medium</option>
                      <option value="800">Heavy</option>
                    </select>
                  </label>
                </div>
                <label className="block">
                  <span className="spec text-ink-soft">Size — {selected.sizeMm.toFixed(1)} mm</span>
                  <input
                    type="range"
                    min={2}
                    max={Math.round(doc.heightMm / 2)}
                    step={0.5}
                    value={selected.sizeMm}
                    className="mt-1 w-full accent-[#e85532]"
                    onChange={(e) => update(selected.id, { sizeMm: Number(e.target.value) } as Partial<TextElement>)}
                  />
                </label>
                <div className="flex items-center gap-2">
                  <span className="spec text-ink-soft">Align</span>
                  {(["left", "center", "right"] as const).map((align) => (
                    <button
                      key={align}
                      type="button"
                      onClick={() => update(selected.id, { align } as Partial<TextElement>)}
                      className={`chip border ${selected.align === align ? "border-ink bg-ink text-paper-soft" : "border-line bg-white text-ink-soft"}`}
                    >
                      {align[0].toUpperCase()}
                    </button>
                  ))}
                  <label className="ml-auto flex items-center gap-1.5 text-xs text-ink-soft">
                    <input
                      type="checkbox"
                      checked={selected.uppercase}
                      onChange={(e) => update(selected.id, { uppercase: e.target.checked } as Partial<TextElement>)}
                      className="accent-[#e85532]"
                    />
                    Caps
                  </label>
                </div>
                <label className="block">
                  <span className="spec text-ink-soft">Tracking — {(selected.tracking * 100).toFixed(0)}%</span>
                  <input
                    type="range"
                    min={-0.03}
                    max={0.25}
                    step={0.01}
                    value={selected.tracking}
                    className="mt-1 w-full accent-[#e85532]"
                    onChange={(e) => update(selected.id, { tracking: Number(e.target.value) } as Partial<TextElement>)}
                  />
                </label>
                {template.placeholders.length > 0 && (
                  <label className="block">
                    <span className="spec text-ink-soft">Variable data</span>
                    <select
                      className="select mt-1"
                      value={selected.bindsTo ?? ""}
                      onChange={(e) =>
                        update(selected.id, { bindsTo: e.target.value || undefined } as Partial<TextElement>)
                      }
                    >
                      <option value="">Not bound</option>
                      {template.placeholders.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}

            {selected && (
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
                <label className="block">
                  <span className="spec text-ink-soft">Rotation · {Math.round(selected.rotation)}°</span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={selected.rotation}
                    className="mt-1 w-full accent-[#e85532]"
                    onChange={(e) => update(selected.id, { rotation: Number(e.target.value) })}
                  />
                </label>
                {selected.type === "image" && (
                  <label className="block">
                    <span className="spec text-ink-soft">Opacity · {Math.round(selected.opacity * 100)}%</span>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={selected.opacity}
                      className="mt-1 w-full accent-[#e85532]"
                      onChange={(e) => update(selected.id, { opacity: Number(e.target.value) })}
                    />
                  </label>
                )}
              </div>
            )}

            <div className="mt-4 flex items-center gap-2">
              <span className="spec text-ink-soft">Colour</span>
              <div className="flex gap-1">
                {SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Colour ${swatch}`}
                    onClick={() => selected && update(selected.id, { color: swatch } as Partial<TextElement>)}
                    className="h-5 w-5 rounded-full border border-line"
                    style={{ background: swatch }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom colour"
                  value={selected && "color" in selected ? selected.color : "#14140f"}
                  onChange={(e) => selected && update(selected.id, { color: e.target.value } as Partial<TextElement>)}
                  className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
              </div>
            </div>

            {selected && (
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-3">
                <button type="button" onClick={duplicateSelected} className="btn btn-ghost px-2.5 py-1.5 text-xs">
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={removeSelected}
                  className="btn btn-ghost px-2.5 py-1.5 text-xs text-accent-deep"
                >
                  Delete
                </button>
                <span className="spec ml-auto self-center text-ink-soft">
                  {selected.w.toFixed(1)} × {selected.h.toFixed(1)} mm
                </span>
              </div>
            )}
          </div>

          <div className="card p-4">
            <p className="eyebrow">Background</p>
            <div className="mt-2 flex gap-1">
              {["#f3efe6", "#ffffff", "#14140f", "#1d4d3f", "#e85532"].map((bg) => (
                <button
                  key={bg}
                  type="button"
                  aria-label={`Background ${bg}`}
                  onClick={() => setDoc((prev) => ({ ...prev, background: bg }))}
                  className="h-7 w-7 rounded-[2px] border border-line"
                  style={{ background: bg }}
                />
              ))}
            </div>
          </div>

          <form action={saveDesignAction} className="card p-4">
            <input type="hidden" name="orderId" value={orderId} />
            <input type="hidden" name="design" value={designJson} />
            <DraftSaveButton />
            <p className="spec mt-2 text-ink-soft">
              Saving keeps your work on the order. Nothing is printed until a proof is approved.
            </p>
          </form>

          <form action={submitProofAction} className="card border-accent/40 bg-accent/5 p-4">
            <input type="hidden" name="orderId" value={orderId} />
            <input type="hidden" name="design" value={designJson} />
            <label className="block">
              <span className="spec text-ink-soft">Note for the studio (optional)</span>
              <input name="note" className="input mt-1" placeholder="e.g. match Pantone 485" maxLength={400} />
            </label>
            <ProofSubmitButton />
            <p className="spec mt-2 text-ink-soft">
              Issues the next proof revision (v1, v2 …). You approve it before anything is printed.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

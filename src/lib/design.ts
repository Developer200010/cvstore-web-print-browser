/**
 * Design document model, shared by the browser designer, the proof renderer
 * and the print-file engine.
 *
 * Everything is expressed in millimetres on the *trim* page. The printable
 * rectangle comes from the product template (see getTemplate) and is enforced
 * in three places: in the designer UI, in validateDesign() on the server, and
 * again before any production file is generated.
 */

import type { PrintTemplate } from "./catalog";

export type DesignElement =
  | TextElement
  | ShapeElement
  | ImageElement;

export type BaseElement = {
  id: string;
  /** Top-left of the unrotated box, mm from the trim origin. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Degrees, clockwise, around the box centre. */
  rotation: number;
};

export type FontKey = "sans" | "serif" | "mono";

export type TextElement = BaseElement & {
  type: "text";
  text: string;
  font: FontKey;
  /** Nominal size in mm; the renderer shrinks it to fit the box. */
  sizeMm: number;
  weight: "400" | "600" | "800";
  color: string;
  align: "left" | "center" | "right";
  /** Extra tracking as a fraction of font size (0 = normal). */
  tracking: number;
  /** Variable-data placeholder this text is bound to, if any. */
  bindsTo?: string;
  uppercase?: boolean;
};

export type ShapeElement = BaseElement & {
  type: "shape";
  shape: "rect" | "rule" | "ellipse";
  color: string;
};

export type ImageElement = BaseElement & {
  type: "image";
  /** `/uploads/<file>` served by the app, or a data: URL. */
  src: string;
  opacity: number;
};

export type DesignDoc = {
  widthMm: number;
  heightMm: number;
  background: string;
  elements: DesignElement[];
};

export const FONTS: Record<FontKey, string> = {
  sans: "Helvetica, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, 'Courier New', monospace",
};

/** Average glyph width as a fraction of font size, per family. */
const AVG_GLYPH: Record<FontKey, number> = { sans: 0.54, serif: 0.5, mono: 0.6 };

export function uid(prefix = "el"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** A default composition that already looks like a finished label. */
export function defaultDesign(productSlug: string, widthMm: number, heightMm: number, printArea: { x: number; y: number; w: number; h: number }): DesignDoc {
  const pa = printArea;
  const station = productSlug.includes("race") ? "RACE CONTROL" : "DIGITAL HEROES · EST. 2016";
  const title = productSlug.includes("race") ? "1042" : "FELL & DALE";
  const sub = productSlug.includes("race") ? "A. WHITTAKER" : "SMALL BATCH PRINT";

  return {
    widthMm,
    heightMm,
    background: "#f3efe6",
    elements: [
      {
        id: uid("bar"),
        type: "shape",
        shape: "rect",
        x: pa.x,
        y: pa.y,
        w: pa.w,
        h: Math.max(2, pa.h * 0.06),
        rotation: 0,
        color: "#14140f",
      },
      {
        id: uid("title"),
        type: "text",
        text: title,
        font: "sans",
        sizeMm: Math.max(4, Math.min(pa.h * 0.22, pa.w * 0.18)),
        weight: "800",
        color: "#14140f",
        align: "left",
        tracking: -0.01,
        uppercase: true,
        x: pa.x,
        y: pa.y + pa.h * 0.16,
        w: pa.w,
        h: pa.h * 0.26,
        rotation: 0,
        bindsTo: productSlug.includes("race") ? "number" : undefined,
      },
      {
        id: uid("sub"),
        type: "text",
        text: sub,
        font: "mono",
        sizeMm: Math.max(2.4, pa.h * 0.055),
        weight: "400",
        color: "#3a3a30",
        align: "left",
        tracking: 0.06,
        uppercase: true,
        x: pa.x,
        y: pa.y + pa.h * 0.46,
        w: pa.w,
        h: pa.h * 0.12,
        rotation: 0,
        bindsTo: productSlug.includes("race") ? "name" : undefined,
      },
      {
        id: uid("rule"),
        type: "shape",
        shape: "rule",
        x: pa.x,
        y: pa.y + pa.h * 0.63,
        w: pa.w * 0.4,
        h: 0.6,
        rotation: 0,
        color: "#e8552f",
      },
      {
        id: uid("station"),
        type: "text",
        text: station,
        font: "mono",
        sizeMm: Math.max(2, pa.h * 0.042),
        weight: "600",
        color: "#6b6b5e",
        align: "left",
        tracking: 0.1,
        uppercase: true,
        x: pa.x,
        y: pa.y + pa.h * 0.72,
        w: pa.w,
        h: pa.h * 0.1,
        rotation: 0,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Text fitting — the same algorithm runs in the browser and on the server, so
// the proof a customer approves matches the file that gets printed.
// ---------------------------------------------------------------------------

export type TextLayout = {
  lines: string[];
  fontSizeMm: number;
  lineHeightMm: number;
  trackedWidthMm: (line: string, size: number) => number;
  /** True when the text had to shrink below its nominal size. */
  shrunk: boolean;
};

function measure(line: string, sizeMm: number, font: FontKey, tracking: number): number {
  const chars = [...line].length;
  return chars * sizeMm * (AVG_GLYPH[font] + tracking);
}

function wrap(text: string, sizeMm: number, maxWidth: number, font: FontKey, tracking: number): { lines: string[]; widest: number } {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return { lines: [""], widest: 0 };
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate, sizeMm, font, tracking) <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return { lines, widest: Math.max(...lines.map((l) => measure(l, sizeMm, font, tracking))) };
}

export function layoutText(el: TextElement, maxChars?: number): TextLayout {
  const text = el.uppercase ? el.text.toUpperCase() : el.text;
  const source = maxChars && text.length > maxChars ? text.slice(0, maxChars) : text;
  let size = el.sizeMm;
  const minSize = 1.2;
  let lines = [source];
  let widest = 0;

  // Shrink-to-fit: step down until the block fits the box, floor at 1.2 mm.
  for (let i = 0; i < 60; i++) {
    const wrapped = wrap(source, size, el.w, el.font, el.tracking);
    lines = wrapped.lines;
    widest = wrapped.widest;
    const lineHeight = size * 1.16;
    const blockHeight = lineHeight * lines.length;
    if (widest <= el.w + 0.01 && blockHeight <= el.h + 0.01) break;
    if (size <= minSize) break;
    size = Math.max(minSize, size * 0.94);
  }

  return {
    lines,
    fontSizeMm: size,
    lineHeightMm: size * 1.16,
    trackedWidthMm: (line, s) => measure(line, s, el.font, el.tracking),
    shrunk: size < el.sizeMm - 0.01,
  };
}

/** Bounding box of a rotated element, in page millimetres. */
export function rotatedBounds(el: DesignElement) {
  const cx = el.x + el.w / 2;
  const cy = el.y + el.h / 2;
  const rad = (el.rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const w = el.w * cos + el.h * sin;
  const h = el.w * sin + el.h * cos;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

export type DesignIssue = { elementId?: string; message: string };

/** Server-side enforcement of the print-area constraint. */
export function validateDesign(doc: DesignDoc, template: PrintTemplate): DesignIssue[] {
  const issues: DesignIssue[] = [];
  const pa = template.printArea;
  const tolerance = 0.01;

  if (Math.abs(doc.widthMm - template.widthMm) > 0.5 || Math.abs(doc.heightMm - template.heightMm) > 0.5) {
    issues.push({ message: `Design page size must match the product size (${template.widthMm} × ${template.heightMm} mm).` });
  }
  if (!Array.isArray(doc.elements)) {
    return [...issues, { message: "Design has no elements array." }];
  }
  if (doc.elements.length > 60) {
    issues.push({ message: "Too many elements (max 60)." });
  }

  for (const el of doc.elements) {
    for (const key of ["x", "y", "w", "h", "rotation"] as const) {
      if (!Number.isFinite(el[key])) {
        issues.push({ elementId: el.id, message: `Element ${el.id} has an invalid ${key}.` });
      }
    }
    if (el.w <= 0 || el.h <= 0) {
      issues.push({ elementId: el.id, message: `Element ${el.id} has zero size.` });
    }
    const box = rotatedBounds(el);
    if (
      box.x < pa.x - tolerance ||
      box.y < pa.y - tolerance ||
      box.x + box.w > pa.x + pa.w + tolerance ||
      box.y + box.h > pa.y + pa.h + tolerance
    ) {
      issues.push({
        elementId: el.id,
        message: `“${el.type === "text" ? el.text.slice(0, 24) : el.type}” sits outside the printable area.`,
      });
    }
    if (el.type === "text") {
      if (el.text.length > 400) {
        issues.push({ elementId: el.id, message: "Text element is too long (max 400 characters)." });
      }
      if (el.sizeMm < 1.2) {
        issues.push({ elementId: el.id, message: "Text is too small to print (minimum 1.2 mm)." });
      }
    }
    if (el.type === "image" && !/^(data:image\/|https?:\/\/|\/uploads\/)/.test(el.src)) {
      issues.push({ elementId: el.id, message: "Image source is not allowed." });
    }
  }
  return issues;
}

/** Escape text for SVG/XML. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Render a design to standalone SVG (mm units). Used for the proof PNG and for
 * the proof preview thumbnail; the PDF renderer in print.ts mirrors this layout.
 */
export function designToSvg(doc: DesignDoc, opts: { showTrim?: boolean } = {}): string {
  const { widthMm: W, heightMm: H } = doc;
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">`,
  );
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${escapeXml(doc.background)}"/>`);

  for (const el of doc.elements) {
    const transform = `rotate(${el.rotation} ${(el.x + el.w / 2).toFixed(3)} ${(el.y + el.h / 2).toFixed(3)})`;
    if (el.type === "shape") {
      if (el.shape === "ellipse") {
        parts.push(
          `<ellipse cx="${el.x + el.w / 2}" cy="${el.y + el.h / 2}" rx="${el.w / 2}" ry="${el.h / 2}" fill="${escapeXml(el.color)}" transform="${transform}"/>`,
        );
      } else {
        parts.push(
          `<rect x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" fill="${escapeXml(el.color)}" transform="${transform}"/>`,
        );
      }
      continue;
    }
    if (el.type === "image") {
      const href = escapeXml(el.src);
      parts.push(
        `<image x="${el.x}" y="${el.y}" width="${el.w}" height="${el.h}" href="${href}" preserveAspectRatio="xMidYMid meet" opacity="${el.opacity}" transform="${transform}"/>`,
      );
      continue;
    }

    const layout = layoutText(el);
    const anchor = el.align === "left" ? "start" : el.align === "center" ? "middle" : "end";
    const anchorX = el.align === "left" ? el.x : el.align === "center" ? el.x + el.w / 2 : el.x + el.w;
    const blockHeight = layout.lineHeightMm * layout.lines.length;
    const startY = el.y + (el.h - blockHeight) / 2 + layout.fontSizeMm * 0.86;
    const tspans = layout.lines
      .map(
        (line, i) =>
          `<tspan x="${anchorX.toFixed(3)}" y="${(startY + i * layout.lineHeightMm).toFixed(3)}">${escapeXml(line) || " "}</tspan>`,
      )
      .join("");
    parts.push(
      `<text font-family="${escapeXml(FONTS[el.font])}" font-size="${layout.fontSizeMm.toFixed(3)}" font-weight="${el.weight}" fill="${escapeXml(el.color)}" text-anchor="${anchor}" letter-spacing="${(el.tracking * layout.fontSizeMm).toFixed(3)}" transform="${transform}">${tspans}</text>`,
    );
  }

  if (opts.showTrim) {
    parts.push(
      `<rect x="0.25" y="0.25" width="${W - 0.5}" height="${H - 0.5}" fill="none" stroke="#b9b3a5" stroke-width="0.3" stroke-dasharray="1.5 1.5"/>`,
    );
  }
  parts.push("</svg>");
  return parts.join("");
}

/** Parse a stored design JSON string defensively. */
export function parseDesign(json: string | DesignDoc | null | undefined): DesignDoc | null {
  if (!json) return null;
  try {
    const doc = (typeof json === "string" ? JSON.parse(json) : json) as DesignDoc;
    if (!doc || !Array.isArray(doc.elements)) return null;
    return doc;
  } catch {
    return null;
  }
}

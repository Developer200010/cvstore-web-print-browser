import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import sharp from "sharp";
import JSZip from "jszip";
import { designToSvg, type DesignDoc, type TextElement } from "./design";
import { bytesToDataUrl, mimeForExt, uploadBytes } from "./storage";
import { ensureFontsConfig } from "./fonts";

/**
 * Print-file engine.
 *
 * Design → SVG (one renderer shared with the on-screen proof) → high-resolution
 * raster at the product's required DPI → print-ready PDF with bleed and crop
 * marks. Everything runs server-side, so the customer's device never does the
 * heavy lifting and output is identical for every order.
 */

const MM_TO_PT = 72 / 25.4;
const MAX_LONG_EDGE_PX = 4200;

export type RenderOptions = {
  dpi: number;
  bleedMm: number;
  /** Draw crop marks outside the trim box on the PDF. */
  marks?: boolean;
  title?: string;
};

function hexToRgb(hex: string) {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const int = parseInt(full.slice(0, 6) || "000000", 16);
  return rgb(((int >> 16) & 255) / 255, ((int >> 8) & 255) / 255, (int & 255) / 255);
}

/** Embedded raster assets must be inlined before handing the SVG to sharp. */
async function inlineImages(doc: DesignDoc): Promise<DesignDoc> {
  const elements = await Promise.all(
    doc.elements.map(async (el) => {
      if (el.type !== "image" || !el.src.startsWith("/uploads/")) return el;
      const bytes = await uploadBytes(el.src);
      if (!bytes) return el;
      const ext = el.src.split(".").pop() ?? "png";
      return { ...el, src: bytesToDataUrl(bytes, `.${ext}`) };
    }),
  );
  return { ...doc, elements };
}

async function rasterise(doc: DesignDoc, dpi: number, bleedMm: number): Promise<Buffer> {
  ensureFontsConfig();
  const longEdgeMm = Math.max(doc.widthMm, doc.heightMm) + bleedMm * 2;
  const capped = Math.min(dpi, Math.floor((MAX_LONG_EDGE_PX / longEdgeMm) * 25.4));
  const svg = designToSvg(await inlineImages(doc));
  return sharp(Buffer.from(svg), { density: Math.max(72, capped) })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Artwork-only PNG at (capped) production resolution. */
export async function renderPng(doc: DesignDoc, dpi: number): Promise<Buffer> {
  return rasterise(doc, dpi, 0);
}

/** Print-ready PDF: bleed, crop marks, embedded high-resolution artwork. */
export async function renderPdf(doc: DesignDoc, opts: RenderOptions): Promise<Buffer> {
  const { dpi, bleedMm, marks = true } = opts;
  const art = await rasterise(doc, dpi, bleedMm);

  const pdf = await PDFDocument.create();
  const widthPt = (doc.widthMm + bleedMm * 2) * MM_TO_PT;
  const heightPt = (doc.heightMm + bleedMm * 2) * MM_TO_PT;
  const page = pdf.addPage([widthPt, heightPt]);

  page.drawRectangle({ x: 0, y: 0, width: widthPt, height: heightPt, color: hexToRgb(doc.background) });
  const image = await pdf.embedPng(art);
  page.drawImage(image, { x: 0, y: 0, width: widthPt, height: heightPt });

  if (marks) {
    const ink = rgb(0.1, 0.1, 0.1);
    const trimX = bleedMm * MM_TO_PT;
    const trimY = bleedMm * MM_TO_PT;
    const mark = 4 * MM_TO_PT;
    const gap = 1 * MM_TO_PT;
    const strokes: [number, number, number, number][] = [
      [trimX - gap - mark, trimY, trimX - gap, trimY],
      [trimX, trimY - gap - mark, trimX, trimY - gap],
      [widthPt - trimX + gap, trimY, widthPt - trimX + gap + mark, trimY],
      [widthPt - trimX, trimY - gap - mark, widthPt - trimX, trimY - gap],
      [trimX - gap - mark, heightPt - trimY, trimX - gap, heightPt - trimY],
      [trimX, heightPt - trimY + gap, trimX, heightPt - trimY + gap + mark],
      [widthPt - trimX + gap, heightPt - trimY, widthPt - trimX + gap + mark, heightPt - trimY],
      [widthPt - trimX, heightPt - trimY + gap, widthPt - trimX, heightPt - trimY + gap + mark],
    ];
    for (const [x1, y1, x2, y2] of strokes) {
      page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.25, color: ink });
    }
  }

  pdf.setTitle(opts.title ?? "Digital Heroes — print-ready artwork");
  pdf.setProducer("Digital Heroes web-to-print engine");
  pdf.setCreator("Digital Heroes");
  pdf.setCreationDate(new Date());
  return Buffer.from(await pdf.save());
}

// ---------------------------------------------------------------------------
// Variable data
// ---------------------------------------------------------------------------

export type CsvTable = { columns: string[]; rows: Record<string, string>[] };

/** RFC4180-ish CSV parser: quoted fields, escaped quotes, CRLF, BOM. */
export function parseCsv(text: string): CsvTable {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let quoted = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }

  const nonEmpty = rows.filter((r) => r.some((c) => c.trim() !== ""));
  if (nonEmpty.length === 0) return { columns: [], rows: [] };
  const columns = nonEmpty[0].map((c) => c.trim());
  const dataRows = nonEmpty.slice(1).map((cells) => {
    const record: Record<string, string> = {};
    columns.forEach((col, i) => {
      record[col] = (cells[i] ?? "").trim();
    });
    return record;
  });
  return { columns, rows: dataRows };
}

/** Substitute every element bound to a placeholder with the row's value. */
export function applyRow(doc: DesignDoc, row: Record<string, string>): DesignDoc {
  return {
    ...doc,
    elements: doc.elements.map((el) => {
      if (el.type !== "text" || !el.bindsTo) return el;
      const value = row[el.bindsTo];
      if (value === undefined || value === "") return el;
      return { ...el, text: value } as TextElement;
    }),
  };
}

/** One artwork file per CSV row, zipped for the production team. */
export async function buildVariableDataZip(
  doc: DesignDoc,
  table: CsvTable,
  opts: { dpi: number; bleedMm: number; orderNumber: string; productName: string },
): Promise<{ zip: Buffer; count: number; filenames: string[] }> {
  const zip = new JSZip();
  const filenames: string[] = [];
  const keyColumn =
    table.columns.find((c) => /number|bib|ref|id/i.test(c)) ?? table.columns[0] ?? "row";

  for (let i = 0; i < table.rows.length; i++) {
    const row = table.rows[i];
    const key = (row["number"] ?? row[keyColumn] ?? String(i + 1)).replace(/[^\w-]/g, "") || String(i + 1);
    const pdf = await renderPdf(applyRow(doc, row), {
      dpi: Math.min(opts.dpi, 300),
      bleedMm: opts.bleedMm,
      marks: false,
      title: `${opts.orderNumber} — row ${key}`,
    });
    const filename = `${opts.orderNumber}_${opts.productName.replace(/\s+/g, "_")}_${key}.pdf`;
    zip.file(filename, pdf);
    filenames.push(filename);
  }

  const zipBuffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  return { zip: Buffer.from(zipBuffer), count: table.rows.length, filenames };
}

// ---------------------------------------------------------------------------
// Invoice (accounting-ready PDF)
// ---------------------------------------------------------------------------

export type InvoiceData = {
  orderNumber: string;
  date: string;
  customerName: string;
  company?: string | null;
  email: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  vat: number;
  total: number;
};

const inr = (paise: number) =>
  `INR ${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export async function renderInvoicePdf(data: InvoiceData): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0.08, 0.08, 0.06);
  const muted = rgb(0.42, 0.42, 0.36);
  const accent = rgb(0.91, 0.33, 0.18);

  page.drawRectangle({ x: 0, y: 780, width: 595.28, height: 62, color: rgb(0.96, 0.94, 0.9) });
  page.drawText("DIGITAL HEROES", { x: 48, y: 806, size: 18, font: bold, color: ink });
  page.drawText("web-to-print · labels · race numbers · signage", {
    x: 48,
    y: 790,
    size: 8,
    font,
    color: muted,
  });
  page.drawText("INVOICE", { x: 448, y: 806, size: 14, font: bold, color: accent });

  let y = 730;
  const line = (label: string, value: string, size = 10) => {
    page.drawText(label, { x: 48, y, size, font, color: muted });
    page.drawText(value, { x: 190, y, size, font: bold, color: ink });
    y -= 16;
  };

  line("Invoice no.", data.orderNumber);
  line("Date", data.date);
  line("Bill to", data.customerName);
  if (data.company) line("Company", data.company);
  line("Email", data.email);

  y -= 18;
  page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 1, color: ink });
  y -= 22;

  page.drawText("Description", { x: 48, y, size: 9, font: bold, color: muted });
  page.drawText("Qty", { x: 340, y, size: 9, font: bold, color: muted });
  page.drawText("Unit", { x: 400, y, size: 9, font: bold, color: muted });
  page.drawText("Amount", { x: 480, y, size: 9, font: bold, color: muted });
  y -= 18;
  page.drawText(data.productName, { x: 48, y, size: 11, font, color: ink });
  page.drawText(String(data.quantity), { x: 340, y, size: 11, font, color: ink });
  page.drawText(inr(data.unitPrice), { x: 400, y, size: 11, font, color: ink });
  page.drawText(inr(data.subtotal), { x: 480, y, size: 11, font, color: ink });

  y -= 30;
  page.drawLine({ start: { x: 300, y }, end: { x: 547, y }, thickness: 0.5, color: muted });
  y -= 18;
  const totalRow = (label: string, value: string, strong = false) => {
    page.drawText(label, { x: 300, y, size: strong ? 12 : 10, font: strong ? bold : font, color: strong ? ink : muted });
    page.drawText(value, { x: 480, y, size: strong ? 12 : 10, font: strong ? bold : font, color: ink });
    y -= strong ? 22 : 16;
  };
  totalRow("Subtotal (ex GST)", inr(data.subtotal));
  if (data.discountAmount > 0) {
    totalRow(`Volume discount (${Math.round(data.discountPct * 100)}%)`, `-${inr(data.discountAmount)}`);
  }
  totalRow("GST", inr(data.vat));
  totalRow("Total paid", inr(data.total), true);

  page.drawText("Paid in full. GST inclusive. Reverse charge does not apply.", {
    x: 48,
    y: 96,
    size: 8,
    font,
    color: muted,
  });
  page.drawText("Digital Heroes", {
    x: 48,
    y: 80,
    size: 8,
    font,
    color: muted,
  });

  pdf.setTitle(`Invoice ${data.orderNumber}`);
  pdf.setProducer("Digital Heroes web-to-print engine");
  return Buffer.from(await pdf.save());
}

/** Utility used by uploads: is this a plausible artwork file? */
export function isSupportedArtwork(filename: string): boolean {
  return /\.(pdf|svg|ai|png|jpe?g|tiff?)$/i.test(filename);
}

export { mimeForExt };

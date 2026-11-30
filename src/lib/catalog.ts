/**
 * Catalogue + pricing engine.
 *
 * Products are *parameter driven*: one definition covers every size, material
 * and orientation, so the catalogue does not accumulate near-duplicate SKUs.
 * The same definition feeds the storefront configurator, the designer's print
 * template, the pricing engine and the production output — one source of truth.
 *
 * All money is handled in integer paise; GST is added at the end.
 */

export const VAT_RATE = 0.18;

export type DivisionSlug =
  | "labels"
  | "race-numbers"
  | "mtb-boards"
  | "stamps"
  | "trophies"
  | "laser-cut";

export type Division = {
  slug: DivisionSlug;
  name: string;
  short: string;
  blurb: string;
};

export const DIVISIONS: Division[] = [
  {
    slug: "labels",
    name: "Labels & Stickers",
    short: "Labels",
    blurb: "Sheet and roll labels on vinyl, kraft and clear stock. Die-cut, kiss-cut, any shape.",
  },
  {
    slug: "race-numbers",
    name: "Race & Event Numbers",
    short: "Race no.",
    blurb: "Tyvek and PVC bibs with variable data merge for whole start lists in one run.",
  },
  {
    slug: "mtb-boards",
    name: "MTB Boards",
    short: "MTB",
    blurb: "Course, sponsor and rider boards built to survive a British winter.",
  },
  {
    slug: "stamps",
    name: "Stamps",
    short: "Stamps",
    blurb: "Self-inking and pre-inked stamps, made from your artwork, dispatched next day.",
  },
  {
    slug: "trophies",
    name: "Trophies",
    short: "Trophies",
    blurb: "Acrylic, glass and metal awards with laser-engraved plates and custom shapes.",
  },
  {
    slug: "laser-cut",
    name: "Laser-Cut Work",
    short: "Laser",
    blurb: "Birch, acrylic and felt cut to your vector artwork, plus signage and props.",
  },
];

export type SizeOption = {
  id: string;
  label: string;
  widthMm: number;
  heightMm: number;
};

export type MaterialOption = {
  id: string;
  label: string;
  /** Multiplier applied to the base price. */
  factor: number;
  note: string;
};

export type Placeholder = {
  id: string;
  label: string;
  sample: string;
  /** Max characters before the fitter starts shrinking. */
  maxChars: number;
};

export type ProductDefinition = {
  slug: string;
  division: DivisionSlug;
  name: string;
  tagline: string;
  description: string;
  /** Paise, ex GST, at the base size with the default material. */
  basePrice: number;
  baseWidthMm: number;
  baseHeightMm: number;
  /** How strongly area drives price. 1 = linear in area, 0.8 = softer. */
  areaExponent: number;
  minQty: number;
  qtyStep: number;
  sizes: SizeOption[];
  materials: MaterialOption[];
  /** Inset from the trim edge that cannot be printed (mm). */
  printMarginMm: number;
  bleedMm: number;
  dpi: number;
  variableData: boolean;
  placeholders: Placeholder[];
  highlights: string[];
  turnaround: string;
  /** Accent used in catalogue artwork (CSS colour). */
  tint: string;
  pricing?: PricingConfig;
};

export type VolumeTier = { minQty: number; pct: number };
export type PricingConfig = {
  currency: "INR";
  vatRate: number;
  volumeTiers: VolumeTier[];
};

export const DEFAULT_PRICING: PricingConfig = {
  currency: "INR",
  vatRate: 0.18,
  volumeTiers: [
    { minQty: 100, pct: 0.05 },
    { minQty: 250, pct: 0.1 },
    { minQty: 500, pct: 0.15 },
    { minQty: 1000, pct: 0.22 },
  ],
};

export const PRODUCTS: ProductDefinition[] = [
  {
    slug: "vinyl-labels",
    division: "labels",
    name: "Vinyl Labels",
    tagline: "Weatherproof labels for jars, bottles and kit",
    description:
      "Digitally printed, laminated vinyl labels with a durable adhesive. Choose a size, pick your stock and print as few as fifty. Artwork can be designed in-browser inside the print area or uploaded finished.",
    basePrice: 42,
    baseWidthMm: 50,
    baseHeightMm: 50,
    areaExponent: 0.85,
    minQty: 50,
    qtyStep: 10,
    sizes: [
      { id: "50x50", label: "50 × 50 mm", widthMm: 50, heightMm: 50 },
      { id: "75x50", label: "75 × 50 mm", widthMm: 75, heightMm: 50 },
      { id: "100x100", label: "100 × 100 mm", widthMm: 100, heightMm: 100 },
      { id: "120x60", label: "120 × 60 mm", widthMm: 120, heightMm: 60 },
    ],
    materials: [
      { id: "gloss", label: "Gloss vinyl", factor: 1, note: "Standard, laminated for scuff resistance" },
      { id: "matte", label: "Matte vinyl", factor: 1.05, note: "No glare — best for photography and copy" },
      { id: "clear", label: "Clear vinyl", factor: 1.15, note: "Printed on clear stock for a no-label look" },
      { id: "kraft", label: "Kraft paper", factor: 1.1, note: "Recycled uncoated stock, hand-feel finish" },
    ],
    printMarginMm: 2,
    bleedMm: 2,
    dpi: 300,
    variableData: false,
    placeholders: [],
    highlights: ["Laminated to IP54", "Kiss-cut or sheeted", "Low 50-unit minimum"],
    turnaround: "3–4 working days",
    tint: "#e8552f",
  },
  {
    slug: "race-bibs",
    division: "race-numbers",
    name: "Race Numbers",
    tagline: "Variable-data bibs, merged from a start list",
    description:
      "Tyvek and PVC race numbers with four corner eyelets. Upload your start list as CSV and the server generates one print-ready file per entry, fitting every number and name inside the printable area automatically.",
    basePrice: 115,
    baseWidthMm: 150,
    baseHeightMm: 200,
    areaExponent: 0.8,
    minQty: 10,
    qtyStep: 1,
    sizes: [
      { id: "150x200", label: "150 × 200 mm (bib)", widthMm: 150, heightMm: 200 },
      { id: "200x250", label: "200 × 250 mm (large)", widthMm: 200, heightMm: 250 },
      { id: "100x150", label: "100 × 150 mm (youth)", widthMm: 100, heightMm: 150 },
    ],
    materials: [
      { id: "tyvek", label: "Tyvek 105gsm", factor: 1, note: "Tear-proof, pinned or eyeleted" },
      { id: "pvc", label: "PVC 500 micron", factor: 1.25, note: "Reusable, weather sealed" },
    ],
    printMarginMm: 6,
    bleedMm: 3,
    dpi: 300,
    variableData: true,
    placeholders: [
      { id: "number", label: "Race number", sample: "1042", maxChars: 5 },
      { id: "name", label: "Runner name", sample: "A. WHITTAKER", maxChars: 22 },
      { id: "club", label: "Club", sample: "FELL & DALE RC", maxChars: 24 },
    ],
    highlights: ["CSV merge included", "Four eyelets as standard", "Shrink-to-fit placeholders"],
    turnaround: "5 working days",
    tint: "#1d4d3f",
  },
  {
    slug: "mtb-boards",
    division: "mtb-boards",
    name: "MTB Boards",
    tagline: "Course and sponsor boards that survive the mud",
    description:
      "Large-format boards for trail centres, races and bike parks. Printed UV-cured onto correx, foamex or aluminium composite, with optional stake mounts. Sizes scale the price by area, not by SKU.",
    basePrice: 1250,
    baseWidthMm: 297,
    baseHeightMm: 420,
    areaExponent: 0.9,
    minQty: 1,
    qtyStep: 1,
    sizes: [
      { id: "a3", label: "A3 — 297 × 420 mm", widthMm: 297, heightMm: 420 },
      { id: "a2", label: "A2 — 420 × 594 mm", widthMm: 420, heightMm: 594 },
      { id: "600x400", label: "600 × 400 mm", widthMm: 600, heightMm: 400 },
      { id: "a1", label: "A1 — 594 × 841 mm", widthMm: 594, heightMm: 841 },
    ],
    materials: [
      { id: "correx", label: "3 mm correx", factor: 1, note: "Lightweight, temporary course signage" },
      { id: "correx5", label: "5 mm correx", factor: 1.2, note: "Stiffer, reusable season after season" },
      { id: "alu", label: "3 mm aluminium composite", factor: 1.9, note: "Permanent trailhead signage" },
    ],
    printMarginMm: 8,
    bleedMm: 3,
    dpi: 200,
    variableData: false,
    placeholders: [],
    highlights: ["UV-cured inks", "Stake kits available", "Area-based pricing"],
    turnaround: "4–6 working days",
    tint: "#2b3a67",
  },
  {
    slug: "self-inking-stamps",
    division: "stamps",
    name: "Self-Inking Stamps",
    tagline: "Your artwork, on a desk in two days",
    description:
      "Precision laser-engraved rubber on a self-inking mechanism. Artwork must sit inside the engrave area — the designer locks you to it. Great for bakeries, bike shops and market traders.",
    basePrice: 2200,
    baseWidthMm: 38,
    baseHeightMm: 14,
    areaExponent: 0.55,
    minQty: 1,
    qtyStep: 1,
    sizes: [
      { id: "38x14", label: "38 × 14 mm", widthMm: 38, heightMm: 14 },
      { id: "47x18", label: "47 × 18 mm", widthMm: 47, heightMm: 18 },
      { id: "58x22", label: "58 × 22 mm", widthMm: 58, heightMm: 22 },
    ],
    materials: [
      { id: "self-inking", label: "Self-inking", factor: 1, note: "Replaceable ink pad, 5,000 impressions" },
      { id: "pre-inked", label: "Pre-inked", factor: 1.3, note: "No pad, 15,000 impressions" },
      { id: "wooden", label: "Wooden handle", factor: 0.85, note: "Traditional stamp, needs a separate pad" },
    ],
    printMarginMm: 2.5,
    bleedMm: 0,
    dpi: 600,
    variableData: false,
    placeholders: [],
    highlights: ["Black, blue or red ink", "Vector artwork preferred", "Next-day dispatch"],
    turnaround: "2 working days",
    tint: "#7a2e4a",
  },
  {
    slug: "acrylic-trophies",
    division: "trophies",
    name: "Acrylic Trophies",
    tagline: "Awards with a laser-etched plate",
    description:
      "Free-standing awards in acrylic, glass or metal. The engraved plate area is fixed per size so names and categories always sit correctly. Ideal for race podiums and club nights.",
    basePrice: 2800,
    baseWidthMm: 120,
    baseHeightMm: 160,
    areaExponent: 0.7,
    minQty: 1,
    qtyStep: 1,
    sizes: [
      { id: "small", label: "Small — 120 × 160 mm", widthMm: 120, heightMm: 160 },
      { id: "medium", label: "Medium — 150 × 200 mm", widthMm: 150, heightMm: 200 },
      { id: "large", label: "Large — 180 × 240 mm", widthMm: 180, heightMm: 240 },
    ],
    materials: [
      { id: "acrylic", label: "20 mm acrylic", factor: 1, note: "Polished edge, etched face" },
      { id: "glass", label: "Optical glass", factor: 1.45, note: "Heavier, sandblasted finish" },
      { id: "metal", label: "Brushed metal", factor: 1.6, note: "Anodised plate on a metal body" },
    ],
    printMarginMm: 10,
    bleedMm: 0,
    dpi: 300,
    variableData: false,
    placeholders: [],
    highlights: ["Free engraving setup", "Velvet pouch included", "Bulk club pricing"],
    turnaround: "6–8 working days",
    tint: "#8a6a2f",
  },
  {
    slug: "laser-cut-signage",
    division: "laser-cut",
    name: "Laser-Cut Work",
    tagline: "Birch, acrylic and felt cut to your vector",
    description:
      "Cut and engraved sheet work for signage, display props and packaging inserts. Send vector artwork or compose a sign in the designer. Priced per sheet area with a cutting setup included.",
    basePrice: 900,
    baseWidthMm: 200,
    baseHeightMm: 200,
    areaExponent: 0.75,
    minQty: 1,
    qtyStep: 1,
    sizes: [
      { id: "200x200", label: "200 × 200 mm", widthMm: 200, heightMm: 200 },
      { id: "300x300", label: "300 × 300 mm", widthMm: 300, heightMm: 300 },
      { id: "400x600", label: "400 × 600 mm", widthMm: 400, heightMm: 600 },
    ],
    materials: [
      { id: "birch3", label: "3 mm birch ply", factor: 1, note: "Warm, light, indoor use" },
      { id: "birch6", label: "6 mm birch ply", factor: 1.4, note: "Structural, for freestanding pieces" },
      { id: "acrylic3", label: "3 mm acrylic", factor: 1.25, note: "Clean edges, coloured or clear" },
    ],
    printMarginMm: 4,
    bleedMm: 0,
    dpi: 300,
    variableData: false,
    placeholders: ["Cut line", "Engrave fill"].map((label, i) => ({
      id: `layer${i}`,
      label,
      sample: label,
      maxChars: 20,
    })),
    highlights: ["Vector-native output", "Cut + engrave passes", "Offcuts returned on request"],
    turnaround: "4–5 working days",
    tint: "#4a5a32",
  },
];

export function getProduct(slug: string): ProductDefinition | undefined {
  return PRODUCTS.find((p) => p.slug === slug);
}

export function getDivision(slug: string): Division | undefined {
  return DIVISIONS.find((d) => d.slug === slug);
}

/** The printable rectangle for a given product + size, in millimetres. */
export type PrintTemplate = {
  widthMm: number;
  heightMm: number;
  printArea: { x: number; y: number; w: number; h: number };
  bleedMm: number;
  dpi: number;
  placeholders: Placeholder[];
};

export function getTemplate(product: ProductDefinition, sizeId: string): PrintTemplate {
  const size = product.sizes.find((s) => s.id === sizeId) ?? product.sizes[0];
  const inset = product.printMarginMm;
  return {
    widthMm: size.widthMm,
    heightMm: size.heightMm,
    printArea: {
      x: inset,
      y: inset,
      w: Math.max(1, size.widthMm - inset * 2),
      h: Math.max(1, size.heightMm - inset * 2),
    },
    bleedMm: product.bleedMm,
    dpi: product.dpi,
    placeholders: product.placeholders,
  };
}

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

/** Default volume discount tiers, applied automatically from 100 units. */
export const VOLUME_TIERS = DEFAULT_PRICING.volumeTiers;

export type PriceRequest = { sizeId: string; materialId: string; quantity: number };

export type PriceBreakdown = {
  sizeId: string;
  materialId: string;
  quantity: number;
  /** Paise, ex GST, per unit after volume discount. */
  unitPrice: number
  unitPriceBeforeDiscount: number;
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  net: number;
  vat: number;
  total: number;
  areaFactor: number;
};

export function clampQuantity(product: ProductDefinition, quantity: number): number {
  const step = Math.max(1, product.qtyStep);
  const n = Number.isFinite(quantity) ? quantity : product.minQty;
  const stepped = Math.round(n / step) * step;
  return Math.max(product.minQty, Math.min(100000, stepped));
}

export function priceOrder(product: ProductDefinition, req: PriceRequest): PriceBreakdown {
  const size = product.sizes.find((s) => s.id === req.sizeId) ?? product.sizes[0];
  const material = product.materials.find((mm) => mm.id === req.materialId) ?? product.materials[0];
  const quantity = clampQuantity(product, req.quantity);

  const areaFactor = Math.pow(
    (size.widthMm * size.heightMm) / (product.baseWidthMm * product.baseHeightMm),
    product.areaExponent,
  );

  const unitBase = Math.max(
    1,
    Math.round(product.basePrice * areaFactor * material.factor),
  );

  const pricing = product.pricing ?? DEFAULT_PRICING;
  const tier = [...pricing.volumeTiers].reverse().find((t) => quantity >= t.minQty);
  const discountPct = tier?.pct ?? 0;

  const subtotal = unitBase * quantity;
  const discountAmount = Math.round(subtotal * discountPct);
  const net = subtotal - discountAmount;
  const vat = Math.round(net * pricing.vatRate);
  const total = net + vat;
  const unitPrice = Math.round(net / quantity);

  return {
    sizeId: size.id,
    materialId: material.id,
    quantity,
    unitPrice,
    unitPriceBeforeDiscount: unitBase,
    subtotal,
    discountPct,
    discountAmount,
    net,
    vat,
    total,
    areaFactor: Number(areaFactor.toFixed(3)),
  };
}

export function money(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(paise / 100);
}

/** Next volume tier the customer has not reached yet, for the nudge in UI. */
export function nextTier(quantity: number): VolumeTier | undefined {
  return VOLUME_TIERS.find((t) => quantity < t.minQty);
}

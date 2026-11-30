# Digital Heroes — web-to-print platform

A working implementation of the *Digital Heroes PRD (Level 2)*: six print divisions on one
transactional platform, from instant pricing through to press-ready files.

- **Storefront** — six divisions, parameter-driven products, live per-unit pricing with automatic
  volume discounts, VAT-inclusive totals, a work gallery.
- **Designer** — in-browser editor locked to the printable area, with shrink-to-fit type, logo
  upload, rotation, and a server-generated proof that matches what gets printed.
- **Proofing** — versioned proofs (v1, v2 …), approval log, change requests, and a hard gate: print
  files unlock only once a proof is approved.
- **Print engine** — server-side 300 dpi PDF with bleed and crop marks, PNG, per-row CSV/variable
  data merge as a ZIP, and a VAT invoice PDF. Files land in
  `orders/DH-2026-000101/Vinyl_Labels_2026-11-28_print.pdf` in the private Supabase Storage bucket.
  (i.e. `OrderID_ProductType_Date_Output`).
- **Customer dashboard** — profile, order history with live status, proof actions, saved designs,
  one-click reorder, invoice downloads, notifications.
- **Production console** — searchable/filterable job queue, ready-for-production flags, stage
  advancement, proof issuing and on-behalf approval, file downloads, reports, customer and
  catalogue management.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

The Supabase database stores the application data, including orders,
proofs and a saved design.

| Role | Email | Password |
| --- | --- | --- |
| Customer | `customer@digitalheroes.co.uk` | `Customer123!` |
| Administrator | `admin@digitalheroes.co.uk` | `Admin123!` |

```bash
npm run typecheck   # tsc --noEmit
npm run build       # production build
```

Copy `.env.example` to `.env.local` to override paths, VAT rate or gateway keys.

## Transactional email setup

Order and proof events are sent through Resend from the server. Create a Resend API
key, verify the sending domain in Resend, then add these values to `.env.local`:

```bash
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=Digital Heroes <notifications@your-verified-domain.com>
RESEND_REPLY_TO_EMAIL=studio@your-verified-domain.com
```

Restart the dev server after changing environment variables. For an initial local
test, Resend also provides the `onboarding@resend.dev` sender for test messages;
use the recipient address permitted by your Resend account. For production, use a
verified domain and a real business sender address. Resend's API examples use the
same `from`, `to`, `subject`, and `html` fields as this implementation.

## Stack and why

| Concern | Choice | Reasoning |
| --- | --- | --- |
| App | Next.js 15 (App Router, React 19, Server Actions) | Server-rendered, mobile-first, one deployable for storefront + admin. |
| Styling | Tailwind CSS v4 + a small design-token layer | Fast, consistent, no runtime CSS-in-JS. |
| Data | Supabase Postgres via `postgres` and Supabase clients | Application state is stored in the linked Supabase project. |
| Files | Private Supabase Storage bucket, ordered per job | Server-only Storage access; object paths are stored in Postgres. |
| Print output | Design → SVG (shared renderer) → `sharp` raster at product DPI → `pdf-lib` PDF with bleed + crop marks | Guarantees the approved proof and the press file are the same artwork. Text is rasterised at 300 dpi (600 dpi for stamps). |
| Auth | Supabase Auth with server-managed session cookies | User profiles and roles are stored in the Supabase Postgres `users` table. |
| Email | Resend HTTP API + `notifications` table | Every order/proof event is stored in-app and sent through the configured transactional email address. |

## Data model (see `db/schema.postgres.sql`)

`users` · `sessions` · `products` · `orders` · `order_events` · `proofs` · `proof_events` ·
`files` · `designs` · `notifications` · `data_sets`.

Design decisions worth calling out:

- **Money in integer pence.** No floating point in prices, discounts or VAT.
- **Order snapshots.** `orders.config` and `orders.design` are frozen at order time, so editing a
  product or a saved design never rewrites history.
- **Proofs are immutable.** A new revision is a new row; `proof_events` records who created,
  approved, requested changes or superseded each version. `orders.files_unlocked` is the gate.
- **Role separation is server-side.** `/admin/*` requires `role = 'admin'`; file downloads check
  ownership, and customer-facing kinds (`proof_pdf`, `proof_png`, `invoice`) exclude production
  output.
- **Products are definitions, not SKUs.** Sizes, stocks, print margins, bleed, DPI and variable
  placeholders live in one JSON definition per product (`src/lib/catalog.ts`), seeded into the
  `products` table so the admin can hide/publish without a deploy.

## Pricing model

```
areaFactor  = ((sizeW × sizeH) / (baseW × baseH)) ^ areaExponent
unitBase    = basePrice × areaFactor × materialFactor     (pence, rounded)
subtotal    = unitBase × quantity
discount    = subtotal × tierPct          // from 100 units: 5% · 250: 10% · 500: 15% · 1000: 22%
net         = subtotal − discount
vat         = net × 20%
total       = net + vat
```

The identical function runs in the browser calculator, the configurator and on the server when the
order row is written, so a displayed price can never diverge from the recorded one.

## Print pipeline

1. `validateDesign()` checks the page size and that every element's **rotated bounding box** sits
   inside the product's print area (also re-checked at proof creation and file generation).
2. `designToSvg()` is the single renderer used for on-screen proofs, PNG output and PDF output.
3. `renderPdf()` rasterises at the product DPI (long edge capped at 4200 px to stay sane), adds
   bleed, crop marks, a background flood and PDF metadata.
4. Clicking **Generate production files** (admin) writes print PDF + PNG, a variable-data ZIP when a
   CSV is attached (one PDF per row, shrink-to-fit placeholders applied), and the invoice.

## Ambiguities resolved (PRD §16)

- **Who issues the proof?** The PRD implies a studio-issued proof with an approval gate. The
  platform supports both: a customer can submit artwork for proof (self-serve, proof v1 is generated
  immediately), and the studio can issue revisions from the console. Approving on a customer's
  behalf is possible but logged with the admin's name.
- **Uploaded finished artwork.** Stored as an order file, flags the job as awaiting approval and is
  served back to the studio; PDF/SVG are not re-rendered client-side, so the studio approves the
  supplied file itself.
- **Currency/VAT.** GBP with 20% VAT inclusive pricing; totals are shown both ways in checkout.
- **Payment.** Stripe needs live keys; without them the checkout runs in test mode and the order is
  recorded as paid so the full production pipeline is exercised. The seam is `orders.createOrder`
  (`paid_at`) plus the documented `STRIPE_SECRET_KEY` env pair.
- **Email delivery.** Queued in the database and sent through Resend when `RESEND_API_KEY` and
  `RESEND_FROM_EMAIL` are configured. Provider failures are logged without rolling back the order
  or proof action.
- **Variable data format.** CSV with a header row; columns bind to placeholders (`number`, `name`,
  `club`) from the designer's "Variable data" selector.

## Accessibility, responsiveness, performance

Mobile-first layouts throughout (single column → two/three columns), pointer-event dragging with
`touch-action: none` (works with touch and mouse), keyboard-focusable controls, `prefers-reduced-motion`
respected, no blocking third-party scripts, and images served through `next/image`.

## Project layout

```
db/schema.postgres.sql     Postgres relational schema (documented)
src/app/                   routes: storefront, designer, account, admin, API handlers
src/app/actions.ts         server actions for every mutation
src/lib/catalog.ts         product definitions + pricing engine + templates
src/lib/design.ts          design document model, fitting, validation, SVG renderer
src/lib/print.ts           PDF/PNG/variable-data/invoice generation
src/lib/orders.ts          order, proof and file workflows
src/lib/db.ts              connection + schema bootstrap + seed data
src/lib/auth.ts            sessions, roles, registration
src/components/            header/footer, calculator, configurator, designer, UI primitives
data/                      local runtime storage for uploads and generated files (git-ignored)
```

## Not done / next steps

- Stripe Checkout session + webhook (test-mode orders are currently marked paid immediately).
- Password self-service reset.
- Xero API sync (order records already carry the accounting-ready shape: net, VAT, gross,
  customer, line items, dates).
- Supabase/Postgres database and private Supabase Storage are the runtime persistence layer.

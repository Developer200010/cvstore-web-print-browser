# Digital Heroes

Digital Heroes is a web-to-print platform for ordering custom printed products. Customers can choose a product, configure its size and material, create artwork in the browser, upload variable data, review a proof, approve it, and pay. Studio administrators can manage orders, issue proofs, approve artwork, generate press-ready files, and download production output.

This repository contains the Next.js application, Supabase database migrations, print-file generation code, and the product catalogue.

## What the application does

### Customer area

- Browse the product catalogue and gallery.
- Configure a product and see a live price.
- Create artwork in the browser or upload finished artwork.
- Add a CSV file for variable-data printing.
- Review proofs and request changes.
- Approve a proof and pay through Stripe.
- View order progress, notifications, invoices, and saved designs.
- Reorder a completed job.

### Admin area

- View the order dashboard and job queue.
- Search and filter orders.
- Issue new proof revisions.
- Approve a proof on behalf of a customer, with an audit entry.
- Move jobs through the production stages.
- Generate production files after proof approval.
- Download print PDF, print PNG, variable-data ZIP, and invoice files.
- Manage products and pricing.
- View customers and reports.

## Technology

- Next.js 15 with the App Router and React 19
- TypeScript
- Tailwind CSS v4
- Supabase Auth, PostgreSQL, and private Storage
- Stripe Checkout and webhooks
- Resend for transactional email
- `sharp` and `pdf-lib` for PNG and PDF generation
- `jszip` for variable-data output

## Requirements

Install these before starting:

- Node.js 20 or newer
- npm
- A Supabase project
- Git

Optional integrations:

- A Stripe account, if real checkout is required
- A Resend account and verified sending domain, if email delivery is required
- The Supabase CLI, if you want to apply migrations from the command line

## Quick start

### 1. Install dependencies

```bash
npm install
```

### 2. Create the environment file

Copy the example file:

```bash
cp .env.example .env.local
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env.local
```

Open `.env.local` and fill in the required Supabase values. The variables are described in the [Environment variables](#environment-variables) section below.

### 3. Set up Supabase

Create a Supabase project, then collect these values from the project settings:

- Project URL
- Publishable key
- Service role key
- PostgreSQL connection string

Apply the migrations in this repository. If you use the Supabase CLI:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

The migrations create the application tables, pricing settings, and the private `digital-heroes` Storage bucket. The bucket must remain private because order files are served through authenticated server routes.

If the migrations have already been applied to the project, do not apply them again manually. Check the Supabase migration history first.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Restart the server whenever you change `.env.local`.

### 5. Check the project

```bash
npm run typecheck
npm run build
```

There is currently no separate lint script in `package.json`.

## Environment variables

Put these values in `.env.local` for local development. Add the same values to the hosting provider's environment settings for production.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. It is safe to expose in the browser. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable/anon key used by Auth and middleware. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only key used for profile lookups and private Storage. Never expose it to the browser. |
| `SUPABASE_STORAGE_BUCKET` | No | Storage bucket name. Defaults to `digital-heroes`. |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by the server. Use Supabase's transaction pooler connection in serverless production. |
| `DH_DB_POOL_MAX` | No | Database connections per app instance. Defaults to `1`; keep it at `1` on Vercel. |
| `NEXT_PUBLIC_SITE_URL` | Yes | The public app URL used for Auth redirects and Stripe return URLs. Use `http://localhost:3000` locally. |
| `STRIPE_SECRET_KEY` | Only for Stripe | Stripe secret key. Use a test key locally and a live key only in production. |
| `STRIPE_WEBHOOK_SECRET` | Only for Stripe | Secret for validating Stripe webhook requests. |
| `RESEND_API_KEY` | Only for email | Resend API key. |
| `RESEND_FROM_EMAIL` | Only for email | Verified sender, for example `Digital Heroes <notifications@example.com>`. |
| `RESEND_REPLY_TO_EMAIL` | No | Reply-to address for notification emails. |

Example local file:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
SUPABASE_STORAGE_BUCKET=digital-heroes
DATABASE_URL=postgresql://postgres.YOUR_PROJECT_REF:YOUR_PASSWORD@aws-0-REGION.pooler.supabase.com:6543/postgres?sslmode=require
DH_DB_POOL_MAX=1

NEXT_PUBLIC_SITE_URL=http://localhost:3000
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

RESEND_API_KEY=
RESEND_FROM_EMAIL=
RESEND_REPLY_TO_EMAIL=
```

### Database connection notes

Use the Supabase **Transaction pooler** connection string for Vercel or another serverless host. It normally uses port `6543` and includes `sslmode=require`.

Do not commit `.env.local`, API keys, database passwords, or service-role keys. They are ignored by Git when created from `.env.example`.

## Creating an administrator

New users who register through the application are customers by default.

To create an administrator:

1. Register the account through `/signup`.
2. Confirm that the account exists in Supabase Auth.
3. Run this SQL in the Supabase SQL Editor, replacing the email address:

```sql
update public.users
set role = 'admin'
where lower(email) = lower('admin@example.com');
```

4. Sign out and sign in again. Open `/admin` to verify access.

The role check is performed on the server. Changing only a client-side value cannot grant admin access.

## Stripe setup

Stripe is optional for local development. Without Stripe keys, the checkout path that requires Stripe cannot be used.

For a test setup:

1. Create or use a Stripe test account.
2. Add the test secret key to `STRIPE_SECRET_KEY`.
3. Create a webhook endpoint pointing to:

   ```text
   https://YOUR_DOMAIN/api/stripe/webhook
   ```

4. Subscribe the endpoint to `checkout.session.completed`.
5. Add the endpoint signing secret to `STRIPE_WEBHOOK_SECRET`.

The application uses INR for Stripe Checkout and stores monetary values as integer paise. Confirm that your Stripe account and product pricing are configured for the intended market before going live.

## Resend email setup

Email delivery is optional. Notifications are always written to the database; email delivery is skipped when Resend is not configured.

For email delivery:

1. Create a Resend account.
2. Verify the sending domain.
3. Create an API key.
4. Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL`.
5. Optionally set `RESEND_REPLY_TO_EMAIL`.

For local testing, you can leave these variables empty and use the in-app notification list.

## Customer-to-production workflow

The normal workflow is:

1. A customer chooses a product and configures it.
2. The customer creates or uploads artwork.
3. The system creates a proof revision.
4. The customer reviews the proof and either approves it or requests changes.
5. After approval, the order is unlocked for production and payment can be completed through Stripe.
6. An administrator opens the job and clicks **Generate production files**.
7. The server creates the press-ready PDF and PNG, a variable-data ZIP when a CSV is attached, and the invoice.
8. The administrator downloads the files from the production console.

Proof PDFs and PNGs are customer-facing proof files. Production output is generated separately and is not created by merely issuing a proof.

## Variable-data CSV files

CSV uploads must have a header row. The column names should match the variable placeholders available in the designer, such as:

```csv
number,name,club
001,Asha Patel,Northside RC
002,Ravi Kumar,East Track Club
```

The current upload limit is 2,000 rows. When production files are generated, the server creates one output file per CSV row and packages the results as a ZIP.

## Pricing and money

- Prices are stored as integer paise, not floating-point numbers.
- The application currency is INR.
- VAT/GST and volume-discount settings are stored in the database and can be managed from the admin pricing screen.
- The same pricing rules are used by the public calculator and the server when the order is saved.

Check the pricing settings after applying migrations, especially the tax rate and volume tiers, before accepting real orders.

## Important routes

| Route | Purpose |
| --- | --- |
| `/` | Storefront home page |
| `/products` | Product catalogue |
| `/gallery` | Work gallery |
| `/signup` | Customer registration |
| `/login` | Sign in |
| `/account` | Customer dashboard |
| `/account/orders/:id` | Customer order details and proof actions |
| `/admin` | Admin dashboard |
| `/admin/jobs` | Admin job queue |
| `/admin/jobs/:id` | Admin order, proof, and production controls |
| `/admin/files` | Generated production files |
| `/admin/products` | Product visibility and catalogue management |
| `/admin/pricing` | Pricing, tax, and quantity-discount settings |
| `/api/files/:id` | Authenticated file download |
| `/api/stripe/webhook` | Stripe webhook receiver |

## Project structure

```text
src/app/                    Next.js pages, layouts, API routes, and server actions
src/components/             Reusable UI and client components
src/lib/catalog.ts          Product definitions and product templates
src/lib/pricing.ts          Database-backed pricing settings
src/lib/design.ts           Design model, validation, fitting, and SVG rendering
src/lib/print.ts            PDF, PNG, invoice, and variable-data generation
src/lib/orders.ts           Orders, proofs, files, stages, and production workflow
src/lib/auth.ts             Supabase Auth and application roles
src/lib/storage.ts          Private Supabase Storage helpers and file paths
src/lib/stripe.ts           Stripe Checkout and webhook fulfillment
src/lib/notify.ts           In-app notifications and Resend delivery
supabase/migrations/        Ordered database and Storage migrations
db/schema.postgres.sql      Reference SQL schema
public/gallery/             Public gallery images
assets/fonts/               Fonts used by the print renderer
.env.example                Environment-variable template
```

## Security notes

- Keep `SUPABASE_SERVICE_ROLE_KEY` server-side only.
- Keep the Storage bucket private.
- File downloads check the current user and the order they are allowed to access.
- Admin routes require the `admin` role on the server.
- Proof approval is the gate that unlocks production files.
- Use HTTPS and production Stripe/Resend credentials in production.
- Rotate any secret that has been accidentally committed or shared.

## Deployment

The application can be deployed to Vercel or another Node-compatible Next.js host.

Before deploying:

1. Apply all Supabase migrations.
2. Create the private Storage bucket through the migration or Supabase dashboard.
3. Add all required environment variables to the production environment.
4. Set `NEXT_PUBLIC_SITE_URL` to the final HTTPS domain.
5. Add the final Auth callback URL in Supabase Auth settings.
6. Add the final Stripe webhook URL and secret if Stripe is enabled.
7. Run `npm run typecheck` and `npm run build`.
8. Create and test an administrator account.
9. Place a test order, issue a proof, approve it, generate files, and download each output type.

For Vercel, keep `DH_DB_POOL_MAX=1` and use the Supabase transaction pooler URL to avoid exhausting database connections.

## Troubleshooting

### `DATABASE_URL is required`

`DATABASE_URL` is missing or the development server was not restarted after editing `.env.local`.

### `Missing Supabase server environment variables`

Check `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The service-role key must be present on the server but must not be prefixed with `NEXT_PUBLIC_`.

### Login succeeds but the user is sent back to login

The Supabase Auth account needs a matching row in `public.users` with the same lowercase email address.

### Files fail to upload or download

Check that the `digital-heroes` bucket exists, is private, and that `SUPABASE_SERVICE_ROLE_KEY` belongs to the same Supabase project as the URL.

### Stripe checkout fails

Check `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_SITE_URL`, and the webhook configuration. Use test keys with test mode and live keys with live mode; do not mix them.

### Emails are not being sent

Check `RESEND_API_KEY` and `RESEND_FROM_EMAIL`. The sender domain must be verified in Resend. In-app notifications should still be available even when email delivery is unavailable.

## Known limitations

- Stripe Checkout is implemented, but the live/test configuration must be supplied by the deployment owner.
- Password reset and self-service password management are not currently included.
- Xero accounting sync is not currently included.
- There is no automated test suite or lint script in the repository yet.

## Useful commands

```bash
npm install          # Install dependencies
npm run dev          # Start local development
npm run typecheck    # Run TypeScript checks
npm run build        # Create a production build
npm run start        # Start the production build
npx supabase db push # Apply migrations to the linked Supabase project
```

/**
 * Returns the public origin used for auth callbacks and payment redirects.
 *
 * Priority:
 * 1. NEXT_PUBLIC_SITE_URL, when explicitly configured (recommended for production).
 * 2. Vercel's automatic deployment URL, for previews or an initial deployment.
 * 3. localhost for local development.
 */
export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return `https://${vercelUrl.replace(/^https?:\/\//, "")}`;

  return "http://localhost:3000";
}

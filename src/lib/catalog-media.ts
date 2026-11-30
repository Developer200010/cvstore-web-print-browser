import { getSql } from "@/lib/pg";

export async function getCatalogueImage(slug: string, fallback: string): Promise<string> {
  try {
    const rows = await getSql()`SELECT definition->>'imageUrl' AS image_url FROM products WHERE slug = ${slug} LIMIT 1` as unknown as { image_url: string | null }[];
    return rows[0]?.image_url || fallback;
  } catch {
    return fallback;
  }
}

export async function getCatalogueImages(slugs: string[]): Promise<Map<string, string>> {
  if (!slugs.length) return new Map();
  try {
    const rows = await getSql()`SELECT slug, definition->>'imageUrl' AS image_url FROM products WHERE slug = ANY(${slugs})` as unknown as { slug: string; image_url: string | null }[];
    return new Map(rows.filter((row) => row.image_url).map((row) => [row.slug, row.image_url!]));
  } catch {
    return new Map();
  }
}

import { BRAND_DOMAIN } from "@/constants/domains";

/**
 * Absolute origin used for every asset URL inside a rendered page (images,
 * favicon). Pages are also served through the main site's reverse proxy
 * (seelectronicsbd.com/page/<slug>), so URLs must never be host-relative.
 * Optional override: SITE_PAGES_MEDIA_BASE (e.g. a preview deployment).
 */
export function sitePageMediaBase(requestUrl?: string) {
  const env = process.env.SITE_PAGES_MEDIA_BASE?.trim().replace(/\/+$/, "");
  if (env && /^https?:\/\//i.test(env)) return env;
  if (process.env.NODE_ENV === "production") return `https://admin.${BRAND_DOMAIN}`;
  try {
    return requestUrl ? new URL(requestUrl).origin : "";
  } catch {
    return "";
  }
}

/** Public, customer-facing address of a page (main site, via the proxy). */
export const sitePagePublicUrl = (slug: string) => `https://${BRAND_DOMAIN}/page/${slug}`;

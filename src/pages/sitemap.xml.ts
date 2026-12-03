import type { APIRoute } from "astro";
import { ROUTES } from "../data/msmcp.mjs";

/**
 * Generated from the route table so the sitemap cannot list a page that does
 * not exist, or omit one that does. `verify-build` checks the built output.
 */
export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL("https://msmcp.dev");
  const urls = ROUTES.map(
    (route) => `  <url>\n    <loc>${new URL(route.path, origin).toString()}</loc>\n  </url>`,
  ).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};

import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";

const router: IRouter = Router();
const escapeXml = (value: string) => value.replace(/[<>&"']/g, (character) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[character]!);
router.get("/sitemap.xml", async (_req, res): Promise<void> => {
  const siteUrl = process.env.SITE_URL || process.env.APP_ORIGIN;
  if (!siteUrl) { res.status(503).type("text/plain").send("Configure SITE_URL with the published custom domain to enable the sitemap."); return; }
  const base = new URL(siteUrl).origin;
  const products = (await pool.query('SELECT id::text AS id,updated_at AS "updatedAt" FROM public.products WHERE is_active')).rows;
  const pages = ["/", "/store"].map((route) => `<url><loc>${escapeXml(`${base}${route}`)}</loc></url>`);
  const productPages = products.map((product) => `<url><loc>${escapeXml(`${base}/product/${product.id}`)}</loc><lastmod>${product.updatedAt.toISOString().slice(0, 10)}</lastmod></url>`);
  res.set("Cache-Control", "public, max-age=300").type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...pages, ...productPages].join("")}</urlset>`);
});
export default router;
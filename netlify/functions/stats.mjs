// Private numbers page. Needs the right key in the address.
import { getStore } from "@netlify/blobs"
import { createHash } from "node:crypto"
const HASH = "fc8c918c7dc710f44f8bde8a44c88b23edbcb42eff8fc3bdb01ab5966f9d9fef"
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))
const dec = (s) => { try { return decodeURIComponent(s) } catch { return s } }

export default async (req) => {
  const u = new URL(req.url)
  if (createHash("sha256").update(u.searchParams.get("key") || "").digest("hex") !== HASH)
    return new Response("Not found", { status: 404 })
  const days = Math.min(Math.max(parseInt(u.searchParams.get("days")) || 7, 1), 90)
  const store = getStore("visits")
  const list = []
  for (let i = 0; i < days; i++)
    list.push(new Date(Date.now() - i * 864e5).toLocaleDateString("en-CA", { timeZone: "America/New_York" }))
  const res = await Promise.all(list.map((d) => store.list({ prefix: d + "/" })))
  const c = { pages: {}, from: {}, clicks: {}, device: {}, place: {}, day: {} }, secs = []
  let views = 0, visits = 0
  const add = (o, k) => { o[k] = (o[k] || 0) + 1 }
  res.forEach((r, i) => {
    c.day[list[i]] = 0
    for (const { key } of r.blobs) {
      const [, t, p, ref, d, dev, geo] = key.split("|").map(dec)
      if (t === "view") {
        views++; c.day[list[i]]++; add(c.pages, p)
        // ref is "same" when they moved from one page of the site to another
        if (ref !== "same") { visits++; add(c.from, ref || "typed it in or unknown"); add(c.device, dev); add(c.place, geo || "unknown") }
      } else if (t === "click") add(c.clicks, d)
      else if (t === "leave" && +d >= 0) secs.push(+d)
    }
  })
  secs.sort((a, b) => a - b)
  const mid = secs.length ? secs[Math.floor(secs.length / 2)] : null
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 12)
  const data = { days, visits, pageViews: views, typicalSecondsOnPage: mid, ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, k === "day" ? v : Object.fromEntries(top(v))])) }
  const headers = { "cache-control": "no-store", "x-robots-tag": "noindex", "referrer-policy": "no-referrer" }
  if (u.searchParams.get("format") === "json") return Response.json(data, { headers })
  const table = (title, rows) => `<section><h2>${title}</h2>${rows.length ? `<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join("")}</table>` : "<p>Nothing yet.</p>"}</section>`
  const key = esc(u.searchParams.get("key"))
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>SellingAudra visitors</title><style>body{margin:0;background:#F6F1E7;color:#111;font:17px/1.5 system-ui,sans-serif}main{max-width:900px;margin:auto;padding:32px 20px}h1,h2{font-family:Georgia,serif;margin:0 0 12px}h2{font-size:20px}.n{display:flex;flex-wrap:wrap;gap:16px;margin:24px 0}.n div{flex:1 1 180px;background:#111;color:#F6F1E7;border-radius:14px;padding:18px}.n b{display:block;font-size:34px;color:#C9A25E}.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:16px}section{background:#fff;border:1px solid #E3D9C4;border-radius:14px;padding:18px}table{width:100%;border-collapse:collapse}td{padding:6px 0;border-top:1px solid #eee;overflow-wrap:anywhere}td:last-child{text-align:right;font-weight:600;padding-left:12px}a{color:#8A6528}</style><main><h1>Who came to sellingaudra.com</h1><p>Last ${days} days. <a href="?key=${key}&days=7">7 days</a> · <a href="?key=${key}&days=30">30 days</a> · <a href="?key=${key}&days=90">90 days</a></p><div class="n"><div><b>${visits}</b>visits</div><div><b>${views}</b>pages looked at</div><div><b>${mid === null ? "–" : mid + "s"}</b>typical time on a page</div></div><div class="g">${table("Where they came from", top(c.from))}${table("What they clicked", top(c.clicks))}${table("Pages", top(c.pages))}${table("Phone or computer", top(c.device))}${table("State or country", top(c.place))}${table("By day", Object.entries(c.day))}</div><p>Visits from this browser are not counted from now on.</p></main><script>try{localStorage.setItem("sa_skip","1")}catch(e){}</script></html>`, { headers: { ...headers, "content-type": "text/html; charset=utf-8" } })
}
export const config = { path: "/api/stats" }

// Counts visits. No cookies, no IP addresses, no names. One small record per event.
import { getStore } from "@netlify/blobs"
const enc = (s, n) => encodeURIComponent(String(s ?? "").slice(0, n))
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|monitor/i

export default async (req, context) => {
  const ok = new Response(null, { status: 204 })
  if (context.deploy?.context && context.deploy.context !== "production") return ok
  const origin = req.headers.get("origin") || ""
  if (!/^https:\/\/(www\.)?sellingaudra\.com$/.test(origin)) return ok
  const ua = req.headers.get("user-agent") || ""
  if (!ua || BOT.test(ua)) return ok
  let b
  try {
    const raw = await req.text()
    if (raw.length > 1000) return ok
    b = JSON.parse(raw)
  } catch { return ok }
  if (!["view", "click", "leave"].includes(b?.t)) return ok
  const now = new Date()
  const day = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" })
  const key = [
    `${day}/${now.getTime()}-${crypto.randomUUID().slice(0, 6)}`, b.t,
    enc(b.p, 80), enc(b.r, 60), enc(b.d, 60),
    /mobi|android|iphone/i.test(ua) ? "phone" : "computer",
    enc(context.geo?.subdivision?.code || context.geo?.country?.code, 6),
  ].join("|")
  await getStore("visits").set(key, "")
  return ok
}
export const config = {
  path: "/api/hit", method: "POST",
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] },
}

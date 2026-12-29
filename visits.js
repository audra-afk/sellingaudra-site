// Counts visits to this site. No cookies and nothing personal.
(function () {
  try { if (localStorage.getItem("sa_skip")) return } catch (e) {}
  if (navigator.webdriver) return
  var ref = ""
  try {
    var q = new URLSearchParams(location.search).get("utm_source")
    if (q) ref = q
    else if (document.referrer) {
      var h = new URL(document.referrer).hostname.replace(/^www\./, "")
      ref = h === location.hostname.replace(/^www\./, "") ? "same" : h
    }
  } catch (e) {}
  function send(t, d) {
    var body = JSON.stringify({ t: t, p: location.pathname, r: ref, d: d || "" })
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/hit", body)))
      fetch("/api/hit", { method: "POST", body: body, keepalive: true }).catch(function () {})
  }
  send("view")
  var seen = 0, since = document.hidden ? 0 : Date.now(), done = false
  function pause() { if (since) { seen += Date.now() - since; since = 0 } }
  document.addEventListener("visibilitychange", function () { document.hidden ? pause() : (since = Date.now()) })
  addEventListener("pagehide", function () { pause(); if (!done) { done = true; send("leave", String(Math.min(3600, Math.round(seen / 1000)))) } })
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]")
    if (a) send("click", (a.textContent.trim().replace(/\s+/g, " ") || a.getAttribute("href")).slice(0, 60))
  })
})()

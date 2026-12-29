# Speed Check - HANDOFF

## Kya hai
Download speed test website (200/250/300 MB) speed limiter ke saath. Maqsad: pata karna ki slow download site ki wajah se hai ya data ki.

## Stack / hosting
Plain HTML/CSS/JS. Sirf GitHub Pages (Vercel nahi). Repo: CHAMANRK/speed-test (public). Koi key nahi.

## Layout
- index.html, style.css
- engine.js: download, limiter, retry (data: speed.cloudflare.com/__down, 25 MB tukde)
- app.js: UI, graph, result, history (localStorage)

## Rules
- Pehle concept + confirm, phir build. Device test pass hone ke baad hi next step.
- MB = 1,000,000 bytes.
- Limiter sirf is page ke test pe.
- Browser parallel downloads ko ek hi connection pe bhej sakta hai (HTTP/2, HTTP/3), isliye "1 vs 6" per-connection limit saabit nahi karta.

## Status
v1 bana. Logic nakli (mock) server se check hua. Asli Cloudflare aur phone test PENDING.

## Baaki
Device test: normal test, limit 2 MB/s, compare mode, Stop button.

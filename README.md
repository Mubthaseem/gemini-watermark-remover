# Gemini Watermark Remover

**Lossless, 100% client-side Google Gemini Image & Veo Video Watermark Remover** powered by Reverse Alpha Blending, WebCodecs, and optional 4K UHD FFmpeg upscaling.

**Live App:** [https://zarc.site](https://zarc.site)

![Gemini Watermark Remover Preview](docs/preview.png)

---

## Features

- **100% Client-Side Image Cleaning:** Removes visible Gemini corner watermarks (`48x48` / `96x96`) mathematically via Reverse Alpha Blending inside your browser — zero server uploads, zero quality loss.
- **Client-Side Video Cleaning (WebCodecs + AI FDnCNN):** Cleans MP4, MOV, WebM, and MKV videos directly in Chrome, Edge, or Safari with automatic device/browser capability detection.
- **Interactive Before / After Slider:** Inspect pixel-accurate restoration before downloading lossless PNGs or cleaned MP4s.
- **Batch Processing:** Clean multiple images or queue multiple videos sequentially.
- **Optional Local 4K Studio (`server.js`):** Run locally with Node.js + FFmpeg for server-side 4K UHD Lanczos upscaling and custom ROI box selection.
- **Free & Open Source (MIT):** No credits, no watermarks, no sign-up.

---

## Quick Start (Local Studio with 4K FFmpeg)

```bash
git clone https://github.com/Mubthaseem/gemini-watermark-remover.git
cd gemini-watermark-remover
npm install
npm start
```

Open `http://localhost:4000` in your browser.

---

## Static Deployment (Vercel)

The repository is preconfigured with `vercel.json` (`npm run build` copies `@pilio/gemini-watermark-remover` browser assets into `public/gwr/` and serves `public/` with `COOP` / `COEP` / `CSP` headers).

---

## Disclaimer

Intended strictly for removing visible watermarks from your own AI-generated media. Does not alter invisible SynthID provenance signals.

## License

MIT — If you find this useful, please consider starring the repository!

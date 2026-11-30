# Video Cleaner & 4K Studio 🚀
**AI Watermark Remover & 4K UHD Video Upscaler**

A modern web application & desktop-ready tool that allows anyone to upload a video, automatically or manually erase watermarks/logos, and upscale the video to crystal-clear 4K UHD resolution in a single pass.

---

## ✨ Features
* ⚡ **1-Click Clean & 4K Pipeline:** Erases watermarks and resamples to 4K UHD (`3840x2160` landscape / `2160x3840` portrait) in a single unified FFmpeg pass.
* 🎯 **Dual Watermark Modes:**
  * **Auto-Detect AI Watermarks:** Pre-calibrated for Google Veo, Gemini, and Sora portrait (9:16) & landscape (16:9) watermarks.
  * **Interactive Canvas Box Selector:** Draw a custom rectangle over any custom watermark, logo, or timestamp.
* 🌟 **Ultra Crisp 4K Upscaling:** Lanczos high-order polynomial interpolation + unsharp edge enhancement for crisp text and textures.
* 📊 **Live Real-Time Dashboard:** Server-Sent Events (SSE) tracking encoding speed, processing FPS, progress %, and live ETA.
* 🎬 **Instant HTML5 Preview & 1-Click Download:** Review the final video directly in the browser and download with one click.
* 🔒 **100% Local & Private:** Processes videos entirely on your local machine using FFmpeg — no cloud upload fees, no bandwidth limits.

---

## 🚀 How to Run

### Option 1: 1-Click Desktop Launcher
Simply double-click:
```
start_studio.bat
```
This automatically boots the server and opens your web browser to `http://localhost:4000`.

### Option 2: Terminal / Command Line
```powershell
cd "C:\Users\srikanth\Downloads\video-cleaner-studio"
npm start
```
Then visit **http://localhost:4000** in your browser.

---

## 📦 Packaging as a Desktop .exe (Optional)
To turn this into a standalone Windows `.exe` desktop application without running a terminal:
```bash
npm install --save-dev electron
```
Or package with [Nativefier](https://github.com/nativefier/nativefier) / Tauri:
```bash
npx nativefier --name "Video Cleaner 4K" "http://localhost:4000"
```

---

## 🌐 Deploying to the Web (SaaS)
To make this accessible to anyone on the internet:
1. Deploy the Node.js service to **Railway**, **Render**, or a **VPS** (DigitalOcean, Hetzner, AWS EC2).
2. Ensure `ffmpeg` is installed on the host environment (included in standard Docker video images).
3. Connect your custom domain (e.g. `videocleaner4k.com`).

// ============================================================================
//  Gemini Watermark Remover — Unified Image & 4K Video Studio (v10)
// ============================================================================
import { createWatermarkEngine, removeWatermarkFromImage } from '/gwr/src/sdk/browser.js';

// ── Tab Switcher ──────────────────────────────────────────────────────────
const tabImageBtn = document.getElementById('tabImageBtn');
const tabVideoBtn = document.getElementById('tabVideoBtn');
const imageWorkspace = document.getElementById('imageWorkspace');
const videoWorkspace = document.getElementById('videoWorkspace');

function switchTab(tab) {
  const isImage = tab === 'image';
  tabImageBtn.classList.toggle('active', isImage);
  tabImageBtn.setAttribute('aria-selected', String(isImage));
  tabVideoBtn.classList.toggle('active', !isImage);
  tabVideoBtn.setAttribute('aria-selected', String(!isImage));
  imageWorkspace.style.display = isImage ? 'block' : 'none';
  videoWorkspace.style.display = isImage ? 'none' : 'block';
}

tabImageBtn.addEventListener('click', () => switchTab('image'));
tabVideoBtn.addEventListener('click', () => switchTab('video'));

// ============================================================================
//  PART 1: 100% CLIENT-SIDE IMAGE CLEANER
// ============================================================================
const imageFileInput = document.getElementById('imageFileInput');
const imageDropZone = document.getElementById('imageDropZone');
const browseImageBtn = document.getElementById('browseImageBtn');
const imageResultCard = document.getElementById('imageResultCard');
const imageResultName = document.getElementById('imageResultName');
const imageMetaBadge = document.getElementById('imageMetaBadge');
const imageStatusBadge = document.getElementById('imageStatusBadge');
const imageBeforeImg = document.getElementById('imageBeforeImg');
const imageAfterImg = document.getElementById('imageAfterImg');
const imageDownloadBtn = document.getElementById('imageDownloadBtn');
const resetImageBtn = document.getElementById('resetImageBtn');
const compareRange = document.getElementById('compareRange');
const compareBeforeBox = document.getElementById('compareBeforeBox');
const compareDivider = document.getElementById('compareDivider');
const imageBatchCard = document.getElementById('imageBatchCard');
const imageBatchCount = document.getElementById('imageBatchCount');
const imageBatchList = document.getElementById('imageBatchList');
const clearImageBatchBtn = document.getElementById('clearImageBatchBtn');

let sharedImageEngine = null;
let activeImageUrls = [];

async function getImageEngine() {
  if (!sharedImageEngine) {
    sharedImageEngine = await createWatermarkEngine();
  }
  return sharedImageEngine;
}

function updateCompareSlider(val) {
  const pct = Math.max(0, Math.min(100, Number(val)));
  compareBeforeBox.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
  compareDivider.style.left = `${pct}%`;
}

compareRange.addEventListener('input', (e) => updateCompareSlider(e.target.value));

browseImageBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  imageFileInput.click();
});
imageDropZone.addEventListener('click', () => imageFileInput.click());

['dragenter', 'dragover'].forEach((ev) => {
  imageDropZone.addEventListener(ev, (e) => {
    e.preventDefault();
    imageDropZone.classList.add('drag-over');
  });
});
['dragleave', 'drop'].forEach((ev) => {
  imageDropZone.addEventListener(ev, (e) => {
    e.preventDefault();
    imageDropZone.classList.remove('drag-over');
  });
});

imageDropZone.addEventListener('drop', (e) => {
  if (e.dataTransfer.files?.length) handleImageFiles(Array.from(e.dataTransfer.files));
});
imageFileInput.addEventListener('change', () => {
  if (imageFileInput.files?.length) handleImageFiles(Array.from(imageFileInput.files));
});

function loadHtmlImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Failed to decode image: ${file.name}`));
    };
    img.src = url;
  });
}

function canvasToPngUrl(canvas) {
  if (typeof canvas.convertToBlob === 'function') {
    return canvas.convertToBlob({ type: 'image/png' }).then((blob) => URL.createObjectURL(blob));
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error('PNG export failed'));
      resolve(URL.createObjectURL(blob));
    }, 'image/png');
  });
}

function resetImageState() {
  for (const u of activeImageUrls) URL.revokeObjectURL(u);
  activeImageUrls = [];
  imageResultCard.style.display = 'none';
  imageFileInput.value = '';
}

resetImageBtn.addEventListener('click', resetImageState);
clearImageBatchBtn.addEventListener('click', () => {
  imageBatchList.innerHTML = '';
  imageBatchCard.style.display = 'none';
});

async function handleImageFiles(files) {
  const imgs = files.filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(f.name));
  if (!imgs.length) return;

  const engine = await getImageEngine();

  if (imgs.length === 1) {
    resetImageState();
    const file = imgs[0];
    try {
      const { img, url: origUrl } = await loadHtmlImage(file);
      activeImageUrls.push(origUrl);

      const result = await removeWatermarkFromImage(img, { engine, adaptiveMode: 'always' });
      const cleanUrl = await canvasToPngUrl(result.canvas);
      activeImageUrls.push(cleanUrl);

      imageResultName.textContent = file.name;
      imageMetaBadge.textContent = `${img.naturalWidth} x ${img.naturalHeight}`;
      const applied = result.meta?.applied !== false;
      imageStatusBadge.textContent = applied ? 'Watermark Removed (Lossless)' : 'No Gemini Watermark Found';

      imageBeforeImg.src = origUrl;
      imageAfterImg.src = cleanUrl;
      updateCompareSlider(50);
      compareRange.value = '50';

      const baseName = file.name.replace(/\.[^.]+$/, '');
      imageDownloadBtn.href = cleanUrl;
      imageDownloadBtn.download = `${baseName}_clean.png`;

      imageResultCard.style.display = 'block';
    } catch (err) {
      alert('Image processing error: ' + err.message);
    }
    return;
  }

  // Batch mode for multiple images
  imageResultCard.style.display = 'none';
  imageBatchCard.style.display = 'block';
  imageBatchCount.textContent = `${imgs.length} images`;

  for (const file of imgs) {
    const row = document.createElement('div');
    row.className = 'batch-item active';
    row.innerHTML = `
      <img class="batch-item-thumb" alt="">
      <div class="batch-item-info">
        <div class="batch-item-name" title="${escHtml(file.name)}">${escHtml(shortName(file.name))}</div>
        <div class="batch-item-meta">Processing locally...</div>
      </div>
      <span class="batch-item-status status-active">Cleaning</span>
      <a class="batch-item-dl" href="#" download>Download PNG</a>
    `;
    imageBatchList.appendChild(row);

    try {
      const { img, url: origUrl } = await loadHtmlImage(file);
      const result = await removeWatermarkFromImage(img, { engine, adaptiveMode: 'always' });
      const cleanUrl = await canvasToPngUrl(result.canvas);
      URL.revokeObjectURL(origUrl);

      row.classList.remove('active');
      row.classList.add('done');
      row.querySelector('.batch-item-thumb').src = cleanUrl;
      row.querySelector('.batch-item-meta').textContent = `${img.naturalWidth} x ${img.naturalHeight} • Lossless PNG`;
      const stat = row.querySelector('.batch-item-status');
      stat.textContent = 'Done';
      stat.className = 'batch-item-status status-done';

      const dl = row.querySelector('.batch-item-dl');
      dl.href = cleanUrl;
      dl.download = `${file.name.replace(/\.[^.]+$/, '')}_clean.png`;
      dl.style.display = 'inline-flex';
    } catch (err) {
      row.classList.remove('active');
      row.classList.add('failed');
      row.querySelector('.batch-item-meta').textContent = err.message;
      const stat = row.querySelector('.batch-item-status');
      stat.textContent = 'Failed';
      stat.className = 'batch-item-status status-failed';
    }
  }
  imageFileInput.value = '';
}

// ============================================================================
//  PART 2: VIDEO CLEANER & 4K STUDIO
// ============================================================================
let currentJobId = null;
let currentMeta = null;
let autoBox = null;
let customBox = null;
let isCustomMode = false;
let currentMode = 'combined';

let batchQueue = [];
let batchRunning = false;
let batchMode = 'combined';
let batchSharpness = 'crisp';

const dropZone = document.getElementById('dropZone');
const uploadLoading = document.getElementById('uploadLoading');
const videoFileInput = document.getElementById('videoFileInput');
const browseBtn = document.getElementById('browseBtn');

const uploadSection = document.getElementById('uploadSection');
const batchSection = document.getElementById('batchSection');
const configSection = document.getElementById('configSection');
const progressSection = document.getElementById('progressSection');
const resultSection = document.getElementById('resultSection');

const configVideoName = document.getElementById('configVideoName');
const badgeRes = document.getElementById('badgeRes');
const badgeDuration = document.getElementById('badgeDuration');
const badgeFps = document.getElementById('badgeFps');
const badgeSize = document.getElementById('badgeSize');

const sampleFrameImg = document.getElementById('sampleFrameImg');
const roiCanvas = document.getElementById('roiCanvas');
const coordsText = document.getElementById('coordsText');
const modeAutoBtn = document.getElementById('modeAutoBtn');
const modeCustomBtn = document.getElementById('modeCustomBtn');

const watermarkSettingsBlock = document.getElementById('watermarkSettingsBlock');
const upscaleSettingsBlock = document.getElementById('upscaleSettingsBlock');
const startProcessBtn = document.getElementById('startProcessBtn');

const progressBar = document.getElementById('progressBar');
const statPercent = document.getElementById('statPercent');
const statSpeed = document.getElementById('statSpeed');
const statFps = document.getElementById('statFps');
const statEta = document.getElementById('statEta');

const resultVideo = document.getElementById('resultVideo');
const downloadBtn = document.getElementById('downloadBtn');

const batchCountBadge = document.getElementById('batchCountBadge');
const batchList = document.getElementById('batchList');
const startBatchBtn = document.getElementById('startBatchBtn');
const clearQueueBtn = document.getElementById('clearQueueBtn');
const addMoreInput = document.getElementById('addMoreInput');
const videoCompatBanner = document.getElementById('videoCompatBanner');

// ── Automatic Device & Browser Capability Detection ──────────────────────
const videoCaps = {
  hasWebCodecs: typeof VideoDecoder === 'function' && typeof VideoEncoder === 'function',
  hasSAB: typeof SharedArrayBuffer !== 'undefined',
  hasWebGPU: Boolean(navigator.gpu),
  hasBackend: false,
  checked: false
};

async function detectVideoCapabilities() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1500);
    const res = await fetch('/api/health', { signal: ctrl.signal });
    clearTimeout(timer);
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = await res.json();
      videoCaps.hasBackend = Boolean(data && data.ok === true);
    } else {
      videoCaps.hasBackend = false;
    }
  } catch {
    videoCaps.hasBackend = false;
  }
  videoCaps.checked = true;
  renderCompatBanner();
}

function renderCompatBanner() {
  if (!videoCompatBanner) return;
  videoCompatBanner.style.display = 'flex';

  if (videoCaps.hasBackend) {
    videoCompatBanner.className = 'compat-banner compat-ok';
    videoCompatBanner.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      <span>Full Studio Engine Ready — AI Watermark Removal + 4K UHD FFmpeg Upscaling enabled.</span>
    `;
  } else if (videoCaps.hasWebCodecs) {
    videoCompatBanner.className = 'compat-banner compat-ok';
    const gpuLabel = videoCaps.hasWebGPU ? 'WebGPU + WebCodecs' : 'WASM + WebCodecs';
    videoCompatBanner.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      <span>100% Client-Side Video Ready (${gpuLabel}) — Videos are cleaned directly in your browser without uploading.</span>
    `;
  } else {
    videoCompatBanner.className = 'compat-banner compat-err';
    videoCompatBanner.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>
      <span>This browser/device does not support WebCodecs hardware video processing. Please use Chrome, Edge, or Safari for Video Cleaner (Image Cleaner works on all devices).</span>
    `;
    dropZone.style.opacity = '0.5';
    dropZone.style.pointerEvents = 'none';
    browseBtn.disabled = true;
  }
}

detectVideoCapabilities();

// ── Optional 4K Encoding Choice ──────────────────────────────────────────
let clientVideo4K = false;
document.querySelectorAll('#videoQualityBar [data-vquality]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#videoQualityBar [data-vquality]').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    clientVideo4K = btn.dataset.vquality === '4k';
    if (typeof selectedMode !== 'undefined') {
      selectedMode = clientVideo4K ? 'combined' : 'delogo';
    }
    if (typeof batchMode !== 'undefined') {
      batchMode = clientVideo4K ? 'combined' : 'delogo';
    }
  });
});

// ── Client-Side Video Engine (WebCodecs + FDnCNN via /gwr/dist/video-preview.html) ─
function processVideoClientSide(file, onProgress, enable4K = clientVideo4K) {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.src = '/gwr/dist/video-preview.html';
    document.body.appendChild(iframe);

    const cleanup = () => {
      try { iframe.remove(); } catch {}
    };

    const timeoutId = setTimeout(() => {
      cleanup();
      reject(new Error('Client-side video processing timed out.'));
    }, 10 * 60 * 1000);

    iframe.onload = async () => {
      try {
        const doc = iframe.contentDocument;
        const win = iframe.contentWindow;
        const fileInput = doc.getElementById('fileInput');
        const buf = await file.arrayBuffer();
        const iframeFile = new win.File([buf], file.name, {
          type: file.type || 'video/mp4',
          lastModified: file.lastModified
        });
        const dt = new win.DataTransfer();
        dt.items.add(iframeFile);
        fileInput.files = dt.files;
        fileInput.dispatchEvent(new win.Event('change', { bubbles: true }));

        await new Promise((r) => setTimeout(r, 400));

        const setVal = (id, val, isCheck = false) => {
          const el = doc.getElementById(id);
          if (!el) return;
          if (isCheck) {
            if (el.checked !== Boolean(val)) el.click();
          } else {
            el.value = String(val);
            el.dispatchEvent(new win.Event('input', { bubbles: true }));
            el.dispatchEvent(new win.Event('change', { bubbles: true }));
          }
        };

        // Wait briefly for initial metadata/detection before applying presets and starting
        for (let w = 0; w < 20; w++) {
          const pt = doc.getElementById('progressText')?.textContent || '';
          if (pt.includes('完成') || pt.includes('就绪')) break;
          await new Promise((r) => setTimeout(r, 250));
        }

        win.__gwrVideoOverrideAllowLowConfidence = true;

        setVal('adaptiveAlpha', true, true);
        setVal('allowLowConfidence', true, true);
        setVal('edgeDenoiseStrength', 2.2);
        setVal('residualCleanup', 1.5);
        setVal('videoBitrateMbps', enable4K ? 35 : 14);

        const processBtn = doc.getElementById('processBtn');
        let retriedLowConf = false;
        processBtn.click();

        const poll = setInterval(async () => {
          try {
            const lowConfEl = doc.getElementById('allowLowConfidence');
            if (lowConfEl && !lowConfEl.checked) lowConfEl.checked = true;

            const statusEl = doc.getElementById('status');
            const statusText = statusEl?.textContent || '';
            const tone = statusEl?.dataset?.tone || '';
            const progressLabel = doc.getElementById('progressText')?.textContent || '';
            const barStyle = doc.getElementById('progressBar')?.style?.width || '0%';
            const pct = Math.min(99, Math.round(parseFloat(barStyle) || 0));
            const dlBtn = doc.getElementById('downloadBtn');
            const isReady = dlBtn?.href && dlBtn.getAttribute('aria-disabled') !== 'true' && !dlBtn.disabled;

            if (onProgress) onProgress({ progress: pct, status: pct > 12 ? `Cleaning (${pct}%)` : 'AI Denoising...' });

            if (isReady) {
              clearInterval(poll);
              clearTimeout(timeoutId);
              const blob = await win.fetch(dlBtn.href).then((r) => r.blob());
              const outUrl = URL.createObjectURL(blob);
              cleanup();
              resolve({ outUrl, size: blob.size });
            } else if (!retriedLowConf && /置信度偏低/.test(statusText + ' ' + progressLabel)) {
              retriedLowConf = true;
              if (lowConfEl) lowConfEl.checked = true;
              processBtn.click();
            } else if (tone === 'error' || /failed|error|不支持|missing webcodecs/i.test(statusText + ' ' + progressLabel)) {
              clearInterval(poll);
              clearTimeout(timeoutId);
              cleanup();
              reject(new Error(statusText || progressLabel || 'Client-side video export failed'));
            }
          } catch (e) {
            clearInterval(poll);
            clearTimeout(timeoutId);
            cleanup();
            reject(e);
          }
        }, 500);
      } catch (err) {
        clearTimeout(timeoutId);
        cleanup();
        reject(err);
      }
    };

    iframe.onerror = () => {
      clearTimeout(timeoutId);
      cleanup();
      reject(new Error('Failed to load client-side video engine.'));
    };
  });
}

document.querySelectorAll('.mode-card').forEach((card) => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.mode-card').forEach((c) => c.classList.remove('selected'));
    card.classList.add('selected');
    currentMode = card.getAttribute('data-mode');
    watermarkSettingsBlock.style.display = currentMode === 'upscale' ? 'none' : 'block';
    upscaleSettingsBlock.style.display = currentMode === 'delogo' ? 'none' : 'block';
  });
});

document.querySelectorAll('.option-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.option-pill').forEach((p) => p.classList.remove('selected'));
    pill.classList.add('selected');
  });
});

browseBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  videoFileInput.click();
});
dropZone.addEventListener('click', () => videoFileInput.click());

['dragenter', 'dragover'].forEach((ev) => {
  dropZone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
  });
});
['dragleave', 'drop'].forEach((ev) => {
  dropZone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
  });
});

dropZone.addEventListener('drop', (e) => {
  if (e.dataTransfer.files?.length) handleFilesSelected(Array.from(e.dataTransfer.files));
});
videoFileInput.addEventListener('change', () => {
  if (videoFileInput.files?.length) handleFilesSelected(Array.from(videoFileInput.files));
});
addMoreInput.addEventListener('change', () => {
  if (addMoreInput.files?.length) {
    addFilesToBatch(Array.from(addMoreInput.files));
    addMoreInput.value = '';
  }
});

function handleFilesSelected(files) {
  if (!videoCaps.hasBackend && !videoCaps.hasWebCodecs) {
    alert('Video processing requires WebCodecs (Chrome, Edge, or Safari).');
    return;
  }
  const videoFiles = files.filter((f) => f.type.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/i.test(f.name));
  if (!videoFiles.length) return;
  if (videoFiles.length === 1 && batchQueue.length === 0) {
    handleSingleFileUpload(videoFiles[0]);
  } else {
    addFilesToBatch(videoFiles);
  }
}

function resetToUpload() {
  currentJobId = null;
  currentMeta = null;
  autoBox = null;
  customBox = null;
  isCustomMode = false;
  if (videoFileInput) videoFileInput.value = '';

  uploadSection.style.display = 'block';
  batchSection.style.display = batchQueue.length ? 'block' : 'none';
  configSection.style.display = 'none';
  progressSection.style.display = 'none';
  resultSection.style.display = 'none';
  dropZone.style.display = 'block';
  uploadLoading.style.display = 'none';
  progressBar.style.width = '0%';
  statPercent.textContent = '0%';
  statSpeed.textContent = '--';
  statFps.textContent = '--';
  statEta.textContent = 'Calculating...';
  if (resultVideo) {
    resultVideo.pause();
    resultVideo.removeAttribute('src');
    resultVideo.load();
  }
}

document.getElementById('changeVideoBtn').addEventListener('click', resetToUpload);
document.getElementById('restartBtn').addEventListener('click', resetToUpload);

function handleSingleFileUpload(file) {
  if (!file) return;

  // Client-side static hosting mode (e.g., Vercel): run WebCodecs + FDnCNN directly in browser
  if (!videoCaps.hasBackend) {
    if (!videoCaps.hasWebCodecs) {
      alert('Video processing is not supported on this browser/device.');
      return;
    }
    uploadSection.style.display = 'none';
    progressSection.style.display = 'block';
    progressBar.style.width = '2%';
    statPercent.textContent = '0%';
    statSpeed.textContent = 'Client';
    statFps.textContent = 'WebCodecs';
    statEta.textContent = 'Initializing...';

    processVideoClientSide(file, ({ progress, status }) => {
      progressBar.style.width = `${progress}%`;
      statPercent.textContent = `${progress}%`;
      if (status) statEta.textContent = status.slice(0, 28);
    })
      .then(({ outUrl }) => {
        progressSection.style.display = 'none';
        resultSection.style.display = 'block';
        resultVideo.src = outUrl;
        resultVideo.load();
        downloadBtn.href = outUrl;
        downloadBtn.download = `Clean_${file.name.replace(/\.[^.]+$/, '')}.mp4`;
      })
      .catch((err) => {
        alert('Client-side video error: ' + err.message);
        resetToUpload();
      });
    return;
  }

  const formData = new FormData();
  formData.append('video', file);

  dropZone.style.display = 'none';
  uploadLoading.style.display = 'block';

  fetch('/api/upload', { method: 'POST', body: formData })
    .then((res) => {
      if (!res.ok) throw new Error('Upload failed');
      return res.json();
    })
    .then((data) => {
      currentJobId = data.jobId;
      currentMeta = data.meta;
      autoBox = data.autoBox;
      customBox = null;
      isCustomMode = false;

      configVideoName.textContent = data.originalName;
      badgeRes.textContent = `${data.meta.width} x ${data.meta.height}`;
      badgeDuration.textContent = `${data.meta.duration.toFixed(1)}s`;
      badgeFps.textContent = `${data.meta.fps} FPS`;
      badgeSize.textContent = `${(data.meta.size / (1024 * 1024)).toFixed(1)} MB`;

      sampleFrameImg.src = data.frameUrl;
      sampleFrameImg.onload = () => initCanvas();

      uploadLoading.style.display = 'none';
      dropZone.style.display = 'block';
      uploadSection.style.display = 'none';
      configSection.style.display = 'block';
    })
    .catch((err) => {
      alert('Error uploading video: ' + err.message);
      resetToUpload();
    });
}

const ctx = roiCanvas.getContext('2d');
let isDrawing = false, startX = 0, startY = 0;

function initCanvas() {
  roiCanvas.width = sampleFrameImg.clientWidth;
  roiCanvas.height = sampleFrameImg.clientHeight;
  drawOverlay();
}

window.addEventListener('resize', () => {
  if (configSection.style.display !== 'none' && sampleFrameImg.clientWidth) {
    roiCanvas.width = sampleFrameImg.clientWidth;
    roiCanvas.height = sampleFrameImg.clientHeight;
    drawOverlay();
  }
});

modeAutoBtn.addEventListener('click', () => {
  isCustomMode = false;
  modeAutoBtn.classList.add('active');
  modeCustomBtn.classList.remove('active');
  drawOverlay();
});
modeCustomBtn.addEventListener('click', () => {
  isCustomMode = true;
  modeCustomBtn.classList.add('active');
  modeAutoBtn.classList.remove('active');
  drawOverlay();
});

function drawOverlay() {
  ctx.clearRect(0, 0, roiCanvas.width, roiCanvas.height);
  if (!currentMeta) return;
  const scaleX = roiCanvas.width / currentMeta.width;
  const scaleY = roiCanvas.height / currentMeta.height;
  const box = isCustomMode && customBox ? customBox : autoBox;
  if (!box) return;

  const rx = box.x * scaleX, ry = box.y * scaleY;
  const rw = box.w * scaleX, rh = box.h * scaleY;

  ctx.fillStyle = isCustomMode ? 'rgba(220,38,38,0.22)' : 'rgba(79,70,229,0.22)';
  ctx.fillRect(rx, ry, rw, rh);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = isCustomMode ? '#dc2626' : '#4f46e5';
  ctx.strokeRect(rx, ry, rw, rh);
  ctx.fillStyle = isCustomMode ? '#dc2626' : '#4f46e5';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(isCustomMode ? 'Custom Box' : 'Auto-Detect (AI Engine)', rx, ry > 15 ? ry - 5 : ry + 15);
  coordsText.textContent = `Target Region: (x: ${Math.round(box.x)}, y: ${Math.round(box.y)}, w: ${Math.round(box.w)}, h: ${Math.round(box.h)})`;
}

roiCanvas.addEventListener('mousedown', (e) => {
  if (!isCustomMode) {
    isCustomMode = true;
    modeCustomBtn.classList.add('active');
    modeAutoBtn.classList.remove('active');
  }
  const rect = roiCanvas.getBoundingClientRect();
  startX = e.clientX - rect.left;
  startY = e.clientY - rect.top;
  isDrawing = true;
});

roiCanvas.addEventListener('mousemove', (e) => {
  if (!isDrawing) return;
  const rect = roiCanvas.getBoundingClientRect();
  const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
  const x = Math.min(startX, cx), y = Math.min(startY, cy);
  const w = Math.abs(cx - startX), h = Math.abs(cy - startY);
  ctx.clearRect(0, 0, roiCanvas.width, roiCanvas.height);
  ctx.fillStyle = 'rgba(220,38,38,0.22)';
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#dc2626';
  ctx.strokeRect(x, y, w, h);
});

roiCanvas.addEventListener('mouseup', (e) => {
  if (!isDrawing) return;
  isDrawing = false;
  const rect = roiCanvas.getBoundingClientRect();
  const ex = e.clientX - rect.left, ey = e.clientY - rect.top;
  const rx = Math.min(startX, ex), ry = Math.min(startY, ey);
  const rw = Math.max(10, Math.abs(ex - startX)), rh = Math.max(10, Math.abs(ey - startY));
  const scaleX = currentMeta.width / roiCanvas.width;
  const scaleY = currentMeta.height / roiCanvas.height;
  customBox = {
    x: Math.round(rx * scaleX),
    y: Math.round(ry * scaleY),
    w: Math.round(rw * scaleX),
    h: Math.round(rh * scaleY)
  };
  drawOverlay();
});

startProcessBtn.addEventListener('click', () => {
  if (!currentJobId) return;
  configSection.style.display = 'none';
  progressSection.style.display = 'block';

  const sharpness = document.querySelector('input[name="sharpness"]:checked')?.value || 'crisp';
  const targetBox = isCustomMode && customBox ? customBox : autoBox;

  fetch('/api/process', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jobId: currentJobId,
      mode: currentMode,
      watermark: targetBox,
      isCustom: isCustomMode,
      upscaleTarget: '4k',
      sharpness
    })
  })
    .then((res) => res.json())
    .then(() => trackProgress(currentJobId, null))
    .catch((err) => {
      alert('Failed to start processing: ' + err.message);
      location.reload();
    });
});

function trackProgress(jobId, itemEl) {
  const es = new EventSource(`/api/progress/${jobId}`);

  es.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);

      if (itemEl) {
        const fill = itemEl.querySelector('.batch-item-bar-fill');
        const pct = itemEl.querySelector('.batch-item-pct');
        const stat = itemEl.querySelector('.batch-item-status');
        if (fill) fill.style.width = `${data.progress}%`;
        if (pct) pct.textContent = `${data.progress}%`;
        if (stat) {
          stat.textContent = data.status === 'completed' ? 'Done' : data.status === 'failed' ? 'Failed' : `${data.progress}%`;
          stat.className = 'batch-item-status ' + (data.status === 'completed' ? 'status-done' : data.status === 'failed' ? 'status-failed' : 'status-active');
        }
        if (data.status === 'completed') {
          es.close();
          itemEl.classList.remove('active');
          itemEl.classList.add('done');
          const dlLink = itemEl.querySelector('.batch-item-dl');
          if (dlLink && data.outputUrl) {
            dlLink.href = `/api/download/${jobId}`;
            dlLink.style.display = 'inline-flex';
          }
          const qi = batchQueue.find((q) => q.jobId === jobId);
          if (qi) { qi.status = 'done'; qi.outputUrl = data.outputUrl; }
          runNextBatchItem();
        } else if (data.status === 'failed') {
          es.close();
          itemEl.classList.remove('active');
          itemEl.classList.add('failed');
          const qi = batchQueue.find((q) => q.jobId === jobId);
          if (qi) qi.status = 'failed';
          runNextBatchItem();
        }
      } else {
        progressBar.style.width = `${data.progress}%`;
        statPercent.textContent = `${data.progress}%`;
        statSpeed.textContent = data.speed || '1x';
        statFps.textContent = data.fps > 0 ? `${Math.round(data.fps)} FPS` : '--';
        statEta.textContent = data.eta || 'Calculating...';

        if (data.status === 'completed') {
          es.close();
          setTimeout(() => showResult(data.outputUrl), 400);
        } else if (data.status === 'failed') {
          es.close();
          alert('Processing failed: ' + (data.error || 'Unknown error'));
          location.reload();
        }
      }
    } catch (e) {
      console.error('SSE parse error:', e);
    }
  };

  es.onerror = () => {};
}

function showResult(videoUrl) {
  progressSection.style.display = 'none';
  resultSection.style.display = 'block';
  resultVideo.src = videoUrl;
  resultVideo.load();
  downloadBtn.href = `/api/download/${currentJobId}`;
}

// ── Video Batch Queue ─────────────────────────────────────────────────────
function addFilesToBatch(files) {
  files.forEach((file) => {
    const entry = { file, jobId: null, name: file.name, meta: null, status: 'pending', progress: 0, outputUrl: null };
    batchQueue.push(entry);
    renderBatchItem(entry);
  });
  updateBatchCount();
  batchSection.style.display = 'block';
  uploadSection.style.display = 'block';
  configSection.style.display = 'none';
  progressSection.style.display = 'none';
  resultSection.style.display = 'none';
}

function updateBatchCount() {
  batchCountBadge.textContent = `${batchQueue.length} video${batchQueue.length !== 1 ? 's' : ''}`;
}

function renderBatchItem(entry) {
  const el = document.createElement('div');
  el.className = 'batch-item waiting';
  el.innerHTML = `
    <img class="batch-item-thumb" src="" alt="" style="display:none;">
    <div class="batch-item-info">
      <div class="batch-item-name" title="${escHtml(entry.name)}">${escHtml(shortName(entry.name))}</div>
      <div class="batch-item-meta">Queued</div>
    </div>
    <div class="batch-item-bar-wrap">
      <div class="batch-item-bar-bg"><div class="batch-item-bar-fill"></div></div>
      <div class="batch-item-pct">0%</div>
    </div>
    <span class="batch-item-status status-waiting">Queued</span>
    <a class="batch-item-dl" href="#" download>Download</a>
    <button type="button" class="batch-item-remove" title="Remove" aria-label="Remove">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="18" y1="6" x2="6" y2="18"></line>
        <line x1="6" y1="6" x2="18" y2="18"></line>
      </svg>
    </button>
  `;

  el.querySelector('.batch-item-remove').addEventListener('click', () => {
    if (entry.status === 'active') return;
    batchQueue.splice(batchQueue.indexOf(entry), 1);
    el.remove();
    updateBatchCount();
    if (!batchQueue.length) batchSection.style.display = 'none';
  });

  batchList.appendChild(el);
  entry._el = el;

  extractThumb(entry.file).then((url) => {
    const img = el.querySelector('.batch-item-thumb');
    img.src = url;
    img.style.display = '';
  }).catch(() => {});
}

function extractThumb(file) {
  return new Promise((resolve, reject) => {
    const vid = document.createElement('video');
    vid.muted = true;
    vid.preload = 'metadata';
    vid.src = URL.createObjectURL(file);
    vid.addEventListener('loadeddata', () => {
      vid.currentTime = Math.min(1, vid.duration * 0.1);
    });
    vid.addEventListener('seeked', () => {
      const c = document.createElement('canvas');
      c.width = 60;
      c.height = Math.round(60 * vid.videoHeight / vid.videoWidth) || 60;
      c.getContext('2d').drawImage(vid, 0, 0, c.width, c.height);
      URL.revokeObjectURL(vid.src);
      resolve(c.toDataURL('image/jpeg', 0.7));
    });
    vid.addEventListener('error', reject);
  });
}

document.querySelectorAll('[data-bmode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-bmode]').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    batchMode = btn.dataset.bmode;
  });
});

document.querySelectorAll('[data-bsharp]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-bsharp]').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    batchSharpness = btn.dataset.bsharp;
  });
});

clearQueueBtn.addEventListener('click', () => {
  if (batchRunning) {
    alert('Cannot clear while processing. Wait for the current video to finish.');
    return;
  }
  batchQueue.length = 0;
  batchList.innerHTML = '';
  batchSection.style.display = 'none';
  updateBatchCount();
});

startBatchBtn.addEventListener('click', () => {
  if (batchRunning) return;
  const pending = batchQueue.filter((q) => q.status === 'pending');
  if (!pending.length) {
    alert('No pending videos in the queue.');
    return;
  }
  batchRunning = true;
  startBatchBtn.disabled = true;
  startBatchBtn.textContent = 'Running...';
  runNextBatchItem();
});

async function runNextBatchItem() {
  const next = batchQueue.find((q) => q.status === 'pending');
  if (!next) {
    batchRunning = false;
    startBatchBtn.disabled = false;
    startBatchBtn.textContent = 'Start All';
    return;
  }

  next.status = 'active';
  const el = next._el;
  el.classList.remove('waiting');
  el.classList.add('active');
  el.querySelector('.batch-item-status').textContent = 'Uploading';
  el.querySelector('.batch-item-status').className = 'batch-item-status status-active';
  el.querySelector('.batch-item-meta').textContent = 'Uploading...';

  try {
    if (!videoCaps.hasBackend) {
      el.querySelector('.batch-item-status').textContent = 'Cleaning';
      el.querySelector('.batch-item-meta').textContent = `${(next.file.size / 1048576).toFixed(1)} MB · Client-Side WebCodecs`;
      const { outUrl } = await processVideoClientSide(next.file, ({ progress }) => {
        const fill = el.querySelector('.batch-item-bar-fill');
        const pct = el.querySelector('.batch-item-pct');
        const stat = el.querySelector('.batch-item-status');
        if (fill) fill.style.width = `${progress}%`;
        if (pct) pct.textContent = `${progress}%`;
        if (stat) stat.textContent = `${progress}%`;
      });
      next.status = 'done';
      next.outputUrl = outUrl;
      el.classList.remove('active');
      el.classList.add('done');
      el.querySelector('.batch-item-bar-fill').style.width = '100%';
      el.querySelector('.batch-item-pct').textContent = '100%';
      const stat = el.querySelector('.batch-item-status');
      stat.textContent = 'Done';
      stat.className = 'batch-item-status status-done';
      const dlLink = el.querySelector('.batch-item-dl');
      dlLink.href = outUrl;
      dlLink.download = `Clean_${next.name.replace(/\.[^.]+$/, '')}.mp4`;
      dlLink.style.display = 'inline-flex';
      runNextBatchItem();
      return;
    }

    const form = new FormData();
    form.append('video', next.file);
    const upRes = await fetch('/api/upload', { method: 'POST', body: form });
    if (!upRes.ok) throw new Error('Upload failed');
    const upData = await upRes.json();

    next.jobId = upData.jobId;
    next.meta = upData.meta;
    el.querySelector('.batch-item-meta').textContent =
      `${upData.meta.width}x${upData.meta.height} · ${upData.meta.duration.toFixed(1)}s · ${(upData.meta.size / 1048576).toFixed(1)} MB`;
    el.querySelector('.batch-item-status').textContent = 'Processing';

    const prRes = await fetch('/api/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId: upData.jobId,
        mode: batchMode,
        watermark: upData.autoBox,
        isCustom: false,
        upscaleTarget: '4k',
        sharpness: batchSharpness
      })
    });
    if (!prRes.ok) throw new Error('Process start failed');

    trackProgress(upData.jobId, el);
  } catch (err) {
    next.status = 'failed';
    el.classList.remove('active');
    el.classList.add('failed');
    el.querySelector('.batch-item-status').textContent = 'Failed';
    el.querySelector('.batch-item-status').className = 'batch-item-status status-failed';
    el.querySelector('.batch-item-meta').textContent = err.message;
    runNextBatchItem();
  }
}

function escHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function shortName(name, max = 36) {
  return name.length > max ? name.slice(0, max - 3) + '...' : name;
}

resetToUpload();

// ── UI Accordion & Smooth Scroll CTAs ────────────────────────────────────
document.querySelectorAll('.faq-trigger').forEach((btn) => {
  btn.addEventListener('click', () => {
    const row = btn.closest('.faq-row');
    if (!row) return;
    const isOpen = row.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', String(isOpen));
  });
});

document.querySelectorAll('.js-scroll-studio').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = document.getElementById('studioTop');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

document.querySelectorAll('.js-switch-video').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (tabVideoBtn) tabVideoBtn.click();
    const target = document.getElementById('studioTop');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

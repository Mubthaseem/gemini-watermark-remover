// ═══════════════════════════════════════════════════════════════════════════
//  Video Cleaner & 4K Studio — Frontend Controller  (v9 — Batch Queue)
// ═══════════════════════════════════════════════════════════════════════════

// ── Single-video state ────────────────────────────────────────────────────
let currentJobId = null;
let currentMeta  = null;
let autoBox      = null;
let customBox    = null;
let isCustomMode = false;
let currentMode  = 'combined'; // 'combined' | 'delogo' | 'upscale'

// ── Batch queue state ─────────────────────────────────────────────────────
// Each entry: { file, jobId, name, meta, status, progress, outputUrl }
let batchQueue    = [];
let batchRunning  = false;
let batchMode     = 'combined';
let batchSharpness = 'crisp';

// ── DOM refs ──────────────────────────────────────────────────────────────
const dropZone        = document.getElementById('dropZone');
const uploadLoading   = document.getElementById('uploadLoading');
const videoFileInput  = document.getElementById('videoFileInput');
const browseBtn       = document.getElementById('browseBtn');

const uploadSection   = document.getElementById('uploadSection');
const batchSection    = document.getElementById('batchSection');
const configSection   = document.getElementById('configSection');
const progressSection = document.getElementById('progressSection');
const resultSection   = document.getElementById('resultSection');

const configVideoName = document.getElementById('configVideoName');
const badgeRes        = document.getElementById('badgeRes');
const badgeDuration   = document.getElementById('badgeDuration');
const badgeFps        = document.getElementById('badgeFps');
const badgeSize       = document.getElementById('badgeSize');

const sampleFrameImg  = document.getElementById('sampleFrameImg');
const roiCanvas       = document.getElementById('roiCanvas');
const coordsText      = document.getElementById('coordsText');
const modeAutoBtn     = document.getElementById('modeAutoBtn');
const modeCustomBtn   = document.getElementById('modeCustomBtn');

const watermarkSettingsBlock = document.getElementById('watermarkSettingsBlock');
const upscaleSettingsBlock   = document.getElementById('upscaleSettingsBlock');
const startProcessBtn        = document.getElementById('startProcessBtn');

const progressBar        = document.getElementById('progressBar');
const statPercent        = document.getElementById('statPercent');
const statSpeed          = document.getElementById('statSpeed');
const statFps            = document.getElementById('statFps');
const statEta            = document.getElementById('statEta');
const progressStatusText = document.getElementById('progressStatusText');

const resultVideo  = document.getElementById('resultVideo');
const downloadBtn  = document.getElementById('downloadBtn');

const batchCountBadge = document.getElementById('batchCountBadge');
const batchList       = document.getElementById('batchList');
const startBatchBtn   = document.getElementById('startBatchBtn');
const clearQueueBtn   = document.getElementById('clearQueueBtn');
const addMoreInput    = document.getElementById('addMoreInput');

// ═══════════════════════════════════════════════════════════════════════════
//  SINGLE VIDEO SECTION
// ═══════════════════════════════════════════════════════════════════════════

// Mode card selection
document.querySelectorAll('.mode-card').forEach((card) => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.mode-card').forEach((c) => c.classList.remove('selected'));
    card.classList.add('selected');
    currentMode = card.getAttribute('data-mode');
    watermarkSettingsBlock.style.display = currentMode === 'upscale'  ? 'none'  : 'block';
    upscaleSettingsBlock.style.display   = currentMode === 'delogo'   ? 'none'  : 'block';
  });
});

// Sharpness pills
document.querySelectorAll('.option-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.option-pill').forEach((p) => p.classList.remove('selected'));
    pill.classList.add('selected');
  });
});

// ── Upload / Drag-and-Drop ────────────────────────────────────────────────
browseBtn.addEventListener('click', (e) => { e.stopPropagation(); videoFileInput.click(); });
dropZone.addEventListener('click', () => videoFileInput.click());

['dragenter', 'dragover'].forEach((ev) => {
  dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.add('drag-over'); });
});
['dragleave', 'drop'].forEach((ev) => {
  dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.remove('drag-over'); });
});

dropZone.addEventListener('drop', (e) => {
  if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
    handleFilesSelected(Array.from(e.dataTransfer.files));
  }
});

videoFileInput.addEventListener('change', () => {
  if (videoFileInput.files && videoFileInput.files.length > 0) {
    handleFilesSelected(Array.from(videoFileInput.files));
  }
});

// Add More button (batch panel)
addMoreInput.addEventListener('change', () => {
  if (addMoreInput.files && addMoreInput.files.length > 0) {
    addFilesToBatch(Array.from(addMoreInput.files));
    addMoreInput.value = '';
  }
});

// ── File routing: single vs. multi ───────────────────────────────────────
function handleFilesSelected(files) {
  const videoFiles = files.filter(f => f.type.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/i.test(f.name));
  if (!videoFiles.length) return;

  if (videoFiles.length === 1) {
    // Single-file: use the existing configure flow
    handleSingleFileUpload(videoFiles[0]);
  } else {
    // Multi-file: show batch queue directly
    addFilesToBatch(videoFiles);
  }
}

// ── Reset to upload zone ──────────────────────────────────────────────────
function resetToUpload() {
  currentJobId = null; currentMeta = null; autoBox = null; customBox = null; isCustomMode = false;
  if (videoFileInput) videoFileInput.value = '';

  uploadSection.style.display   = 'block';
  batchSection.style.display    = batchQueue.length ? 'block' : 'none';
  configSection.style.display   = 'none';
  progressSection.style.display = 'none';
  resultSection.style.display   = 'none';
  dropZone.style.display        = 'block';
  uploadLoading.style.display   = 'none';
  progressBar.style.width       = '0%';
  statPercent.textContent       = '0%';
  statSpeed.textContent         = '--';
  statFps.textContent           = '--';
  statEta.textContent           = 'Calculating...';
  if (resultVideo) { resultVideo.pause(); resultVideo.removeAttribute('src'); resultVideo.load(); }
}
window.resetToUpload = resetToUpload;

document.getElementById('changeVideoBtn').addEventListener('click', resetToUpload);
document.getElementById('restartBtn').addEventListener('click', resetToUpload);

// ── Single-file upload & configure flow ───────────────────────────────────
function handleSingleFileUpload(file) {
  if (!file) return;
  const formData = new FormData();
  formData.append('video', file);

  dropZone.style.display      = 'none';
  uploadLoading.style.display = 'block';

  fetch('/api/upload', { method: 'POST', body: formData })
    .then((res) => { if (!res.ok) throw new Error('Upload failed'); return res.json(); })
    .then((data) => {
      currentJobId = data.jobId;
      currentMeta  = data.meta;
      autoBox      = data.autoBox;
      customBox    = null;
      isCustomMode  = false;

      configVideoName.textContent  = data.originalName;
      badgeRes.textContent         = `${data.meta.width} x ${data.meta.height}`;
      badgeDuration.textContent    = `${data.meta.duration.toFixed(1)}s`;
      badgeFps.textContent         = `${data.meta.fps} FPS`;
      badgeSize.textContent        = `${(data.meta.size / (1024 * 1024)).toFixed(1)} MB`;

      sampleFrameImg.src = data.frameUrl;
      sampleFrameImg.onload = () => initCanvas();

      uploadLoading.style.display = 'none';
      dropZone.style.display      = 'block';
      uploadSection.style.display = 'none';
      configSection.style.display = 'block';
    })
    .catch((err) => { alert('Error uploading video: ' + err.message); resetToUpload(); });
}

// ── Canvas & watermark selector ───────────────────────────────────────────
const ctx = roiCanvas.getContext('2d');
let isDrawing = false, startX = 0, startY = 0;

function initCanvas() {
  roiCanvas.width  = sampleFrameImg.clientWidth;
  roiCanvas.height = sampleFrameImg.clientHeight;
  drawOverlay();
}

window.addEventListener('resize', () => {
  if (configSection.style.display !== 'none' && sampleFrameImg.clientWidth) {
    roiCanvas.width  = sampleFrameImg.clientWidth;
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
  const scaleX = roiCanvas.width  / currentMeta.width;
  const scaleY = roiCanvas.height / currentMeta.height;
  const box    = isCustomMode && customBox ? customBox : autoBox;
  if (!box) return;

  const rx = box.x * scaleX, ry = box.y * scaleY;
  const rw = box.w * scaleX, rh = box.h * scaleY;

  ctx.fillStyle = isCustomMode ? 'rgba(239,68,68,0.25)' : 'rgba(16,185,129,0.25)';
  ctx.fillRect(rx, ry, rw, rh);
  ctx.lineWidth   = 2.5;
  ctx.strokeStyle = isCustomMode ? '#ef4444' : '#10b981';
  ctx.strokeRect(rx, ry, rw, rh);
  ctx.fillStyle = isCustomMode ? '#ef4444' : '#10b981';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(isCustomMode ? 'Custom Watermark' : 'AI Watermark (Auto)', rx, ry > 15 ? ry - 5 : ry + 15);
  coordsText.textContent = `Target Region: (x: ${Math.round(box.x)}, y: ${Math.round(box.y)}, w: ${Math.round(box.w)}, h: ${Math.round(box.h)})`;
}

roiCanvas.addEventListener('mousedown', (e) => {
  if (!isCustomMode) { isCustomMode = true; modeCustomBtn.classList.add('active'); modeAutoBtn.classList.remove('active'); }
  const rect = roiCanvas.getBoundingClientRect();
  startX = e.clientX - rect.left; startY = e.clientY - rect.top;
  isDrawing = true;
});
roiCanvas.addEventListener('mousemove', (e) => {
  if (!isDrawing) return;
  const rect = roiCanvas.getBoundingClientRect();
  const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
  const x = Math.min(startX, cx), y = Math.min(startY, cy);
  const w = Math.abs(cx - startX),  h = Math.abs(cy - startY);
  ctx.clearRect(0, 0, roiCanvas.width, roiCanvas.height);
  ctx.fillStyle = 'rgba(239,68,68,0.25)'; ctx.fillRect(x, y, w, h);
  ctx.lineWidth = 2; ctx.strokeStyle = '#ef4444'; ctx.strokeRect(x, y, w, h);
});
roiCanvas.addEventListener('mouseup', (e) => {
  if (!isDrawing) return; isDrawing = false;
  const rect = roiCanvas.getBoundingClientRect();
  const ex = e.clientX - rect.left, ey = e.clientY - rect.top;
  const rx = Math.min(startX, ex), ry = Math.min(startY, ey);
  const rw = Math.max(10, Math.abs(ex - startX)), rh = Math.max(10, Math.abs(ey - startY));
  const scaleX = currentMeta.width / roiCanvas.width;
  const scaleY = currentMeta.height / roiCanvas.height;
  customBox = { x: Math.round(rx*scaleX), y: Math.round(ry*scaleY), w: Math.round(rw*scaleX), h: Math.round(rh*scaleY) };
  drawOverlay();
});

// ── Start single-video processing ─────────────────────────────────────────
startProcessBtn.addEventListener('click', () => {
  if (!currentJobId) return;
  configSection.style.display   = 'none';
  progressSection.style.display = 'block';

  const sharpness = document.querySelector('input[name="sharpness"]:checked')?.value || 'crisp';
  const targetBox  = isCustomMode && customBox ? customBox : autoBox;

  fetch('/api/process', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId: currentJobId, mode: currentMode, watermark: targetBox, isCustom: isCustomMode, upscaleTarget: '4k', sharpness })
  })
    .then((res) => res.json())
    .then(() => trackProgress(currentJobId, null))
    .catch((err) => { alert('Failed to start processing: ' + err.message); location.reload(); });
});

// ── SSE progress tracker ───────────────────────────────────────────────────
// If itemEl is provided, updates the batch row; otherwise updates the main dashboard.
function trackProgress(jobId, itemEl) {
  const es = new EventSource(`/api/progress/${jobId}`);

  es.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);

      if (itemEl) {
        // Batch row update
        const fill = itemEl.querySelector('.batch-item-bar-fill');
        const pct  = itemEl.querySelector('.batch-item-pct');
        const stat = itemEl.querySelector('.batch-item-status');
        if (fill) fill.style.width = `${data.progress}%`;
        if (pct)  pct.textContent  = `${data.progress}%`;
        if (stat) {
          stat.textContent  = data.status === 'completed' ? 'Done ✓' :
                              data.status === 'failed'    ? 'Failed ✗' :
                              `${data.progress}%`;
          stat.className = 'batch-item-status ' +
            (data.status === 'completed' ? 'status-done' :
             data.status === 'failed'    ? 'status-failed' : 'status-active');
        }
        if (data.status === 'completed') {
          es.close();
          itemEl.classList.remove('active'); itemEl.classList.add('done');
          const dlLink = itemEl.querySelector('.batch-item-dl');
          if (dlLink && data.outputUrl) {
            dlLink.href    = `/api/download/${jobId}`;
            dlLink.style.display = 'inline';
          }
          // Update the queue entry
          const qi = batchQueue.find(q => q.jobId === jobId);
          if (qi) { qi.status = 'done'; qi.outputUrl = data.outputUrl; }
          runNextBatchItem();
        } else if (data.status === 'failed') {
          es.close();
          itemEl.classList.remove('active'); itemEl.classList.add('failed');
          const qi = batchQueue.find(q => q.jobId === jobId);
          if (qi) qi.status = 'failed';
          runNextBatchItem();
        }
      } else {
        // Single-video dashboard update
        progressBar.style.width  = `${data.progress}%`;
        statPercent.textContent  = `${data.progress}%`;
        statSpeed.textContent    = data.speed || '1x';
        statFps.textContent      = data.fps > 0 ? `${Math.round(data.fps)} FPS` : '--';
        statEta.textContent      = data.eta || 'Calculating...';

        if (data.status === 'completed') {
          es.close();
          setTimeout(() => showResult(data.outputUrl), 600);
        } else if (data.status === 'failed') {
          es.close();
          alert('Processing failed: ' + (data.error || 'Unknown error'));
          location.reload();
        }
      }
    } catch (e) { console.error('SSE parse error:', e); }
  };

  es.onerror = () => { /* SSE closed on completion — expected */ };
}

function showResult(videoUrl) {
  progressSection.style.display = 'none';
  resultSection.style.display   = 'block';
  resultVideo.src = videoUrl;
  resultVideo.load();
  downloadBtn.href = `/api/download/${currentJobId}`;
}

// ═══════════════════════════════════════════════════════════════════════════
//  BATCH QUEUE SYSTEM
// ═══════════════════════════════════════════════════════════════════════════

function addFilesToBatch(files) {
  files.forEach((file) => {
    const entry = { file, jobId: null, name: file.name, meta: null, status: 'pending', progress: 0, outputUrl: null };
    batchQueue.push(entry);
    renderBatchItem(entry);
  });
  updateBatchCount();
  batchSection.style.display   = 'block';
  uploadSection.style.display  = 'block'; // keep drop zone visible for more files
  configSection.style.display  = 'none';
  progressSection.style.display = 'none';
  resultSection.style.display  = 'none';
}

function updateBatchCount() {
  batchCountBadge.textContent = `${batchQueue.length} video${batchQueue.length !== 1 ? 's' : ''}`;
}

function renderBatchItem(entry) {
  const idx = batchQueue.indexOf(entry);
  const el  = document.createElement('div');
  el.className   = 'batch-item waiting';
  el.dataset.idx = idx;

  el.innerHTML = `
    <img class="batch-item-thumb" src="" alt="" style="display:none;">
    <div class="batch-item-info">
      <div class="batch-item-name" title="${escHtml(entry.name)}">${escHtml(shortName(entry.name))}</div>
      <div class="batch-item-meta">Waiting…</div>
    </div>
    <div class="batch-item-bar-wrap">
      <div class="batch-item-bar-bg"><div class="batch-item-bar-fill"></div></div>
      <div class="batch-item-pct">0%</div>
    </div>
    <span class="batch-item-status status-waiting">Queued</span>
    <a class="batch-item-dl" href="#" download>&#11123; Download</a>
    <button class="batch-item-remove" title="Remove">&#x2715;</button>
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

  // Extract thumbnail via hidden video element
  extractThumb(entry.file).then((url) => {
    const img = el.querySelector('.batch-item-thumb');
    img.src = url; img.style.display = '';
  }).catch(() => {});
}

function extractThumb(file) {
  return new Promise((resolve, reject) => {
    const vid = document.createElement('video');
    vid.muted   = true;
    vid.preload = 'metadata';
    vid.src     = URL.createObjectURL(file);
    vid.addEventListener('loadeddata', () => {
      vid.currentTime = Math.min(1, vid.duration * 0.1);
    });
    vid.addEventListener('seeked', () => {
      const c = document.createElement('canvas');
      c.width  = 60; c.height = Math.round(60 * vid.videoHeight / vid.videoWidth);
      c.getContext('2d').drawImage(vid, 0, 0, c.width, c.height);
      URL.revokeObjectURL(vid.src);
      resolve(c.toDataURL('image/jpeg', 0.7));
    });
    vid.addEventListener('error', reject);
  });
}

// ── Batch mode / sharpness pills ─────────────────────────────────────────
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

// ── Clear queue ───────────────────────────────────────────────────────────
clearQueueBtn.addEventListener('click', () => {
  if (batchRunning) { alert('Cannot clear while processing. Wait for the current video to finish.'); return; }
  batchQueue.length = 0;
  batchList.innerHTML = '';
  batchSection.style.display = 'none';
  updateBatchCount();
});

// ── Start All ─────────────────────────────────────────────────────────────
startBatchBtn.addEventListener('click', () => {
  if (batchRunning) return;
  const pending = batchQueue.filter(q => q.status === 'pending');
  if (!pending.length) { alert('No pending videos in the queue.'); return; }
  batchRunning = true;
  startBatchBtn.disabled = true;
  startBatchBtn.textContent = '⏳ Running…';
  runNextBatchItem();
});

async function runNextBatchItem() {
  const next = batchQueue.find(q => q.status === 'pending');
  if (!next) {
    // All done
    batchRunning = false;
    startBatchBtn.disabled    = false;
    startBatchBtn.textContent = '▶ Start All';
    return;
  }

  next.status = 'active';
  const el = next._el;
  el.classList.remove('waiting'); el.classList.add('active');
  el.querySelector('.batch-item-status').textContent = 'Uploading…';
  el.querySelector('.batch-item-status').className   = 'batch-item-status status-active';
  el.querySelector('.batch-item-meta').textContent   = 'Uploading…';

  try {
    // 1. Upload
    const form = new FormData();
    form.append('video', next.file);
    const upRes  = await fetch('/api/upload', { method: 'POST', body: form });
    if (!upRes.ok) throw new Error('Upload failed');
    const upData = await upRes.json();

    next.jobId = upData.jobId;
    next.meta  = upData.meta;
    el.querySelector('.batch-item-meta').textContent =
      `${upData.meta.width}×${upData.meta.height} · ${upData.meta.duration.toFixed(1)}s · ${(upData.meta.size/1048576).toFixed(1)} MB`;
    el.querySelector('.batch-item-status').textContent = 'Processing…';

    // 2. Process
    const prRes = await fetch('/api/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId:        upData.jobId,
        mode:         batchMode,
        watermark:    upData.autoBox,  // always auto-detect for batch
        upscaleTarget:'4k',
        sharpness:    batchSharpness
      })
    });
    if (!prRes.ok) throw new Error('Process start failed');

    // 3. Track via SSE
    trackProgress(upData.jobId, el);

  } catch (err) {
    next.status = 'failed';
    el.classList.remove('active'); el.classList.add('failed');
    el.querySelector('.batch-item-status').textContent = 'Failed ✗';
    el.querySelector('.batch-item-status').className   = 'batch-item-status status-failed';
    el.querySelector('.batch-item-meta').textContent   = err.message;
    runNextBatchItem();
  }
}

// ── Guide modal ───────────────────────────────────────────────────────────
const guideModal       = document.getElementById('guideModal');
const openGuideBtn     = document.getElementById('openGuideBtn');
const closeGuideModalBtn = document.getElementById('closeGuideModalBtn');

openGuideBtn?.addEventListener('click', () => { guideModal.style.display = 'flex'; });
closeGuideModalBtn?.addEventListener('click', () => { guideModal.style.display = 'none'; });
guideModal?.addEventListener('click', (e) => { if (e.target === guideModal) guideModal.style.display = 'none'; });
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && guideModal?.style.display === 'flex') guideModal.style.display = 'none';
});

// ── Helpers ───────────────────────────────────────────────────────────────
function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function shortName(name, max = 36) {
  return name.length > max ? name.slice(0, max - 3) + '…' : name;
}

// Init
resetToUpload();

import express from 'express';
import multer from 'multer';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pLimit from 'p-limit';
import path from 'path';
import fs from 'fs';
import { spawn, execFile, execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { removeVideoWatermarkFromFile } from '@pilio/gemini-watermark-remover/video';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 4000;
const processLimit = pLimit(2); // Max 2 concurrent video jobs to prevent CPU/RAM DoS

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'wasm-unsafe-eval'", "https://pagead2.googlesyndication.com", "https://partner.googleadservices.com", "https://tpc.googlesyndication.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:", "https://pagead2.googlesyndication.com"],
      mediaSrc: ["'self'", "blob:"],
      connectSrc: ["'self'", "blob:", "https://pagead2.googlesyndication.com"],
      frameSrc: ["'self'", "https://googleads.g.doubleclick.net", "https://tpc.googlesyndication.com"]
    }
  },
  crossOriginEmbedderPolicy: { policy: 'credentialless' },
  crossOriginOpenerPolicy: { policy: 'same-origin' }
}));

const allowedOrigin = process.env.ALLOWED_ORIGIN;
app.use(cors(allowedOrigin ? { origin: allowedOrigin } : undefined));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a few minutes and try again.' }
});

// Disable HTTP caching for dynamic HTML/JS updates
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

const UPLOADS_DIR = path.join(__dirname, 'uploads');
const OUTPUTS_DIR = path.join(__dirname, 'outputs');
const FRAMES_DIR = path.join(__dirname, 'public', 'frames');
const GWR_PKG_DIR = path.join(__dirname, 'node_modules', '@pilio', 'gemini-watermark-remover');

[UPLOADS_DIR, OUTPUTS_DIR, FRAMES_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

app.use(express.static(path.join(__dirname, 'public')));
app.use('/outputs', express.static(OUTPUTS_DIR));
app.use('/gwr/src', express.static(path.join(GWR_PKG_DIR, 'src')));
app.use('/gwr/dist', express.static(path.join(GWR_PKG_DIR, 'dist')));

const ALLOWED_EXTENSIONS = new Set(['.mp4', '.mov', '.webm', '.mkv']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return cb(new Error('Unsupported video file extension.'));
    }
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 * 1024 }, // 2GB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTENSIONS.has(ext) && (!file.mimetype || file.mimetype.startsWith('video/') || file.mimetype === 'application/octet-stream')) {
      cb(null, true);
    } else {
      cb(new Error('Only valid video files (.mp4, .mov, .webm, .mkv) are allowed.'));
    }
  }
});

// In-memory active jobs
const jobs = new Map();

function probeVideo(filePath) {
  return new Promise((resolve, reject) => {
    const args = [
      '-v', 'error',
      '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height,duration,r_frame_rate,codec_name',
      '-show_entries', 'format=duration,size',
      '-of', 'json',
      filePath
    ];
    execFile('ffprobe', args, (err, stdout) => {
      if (err) return reject(err);
      try {
        const info = JSON.parse(stdout);
        const stream = info.streams && info.streams[0] ? info.streams[0] : {};
        const format = info.format || {};

        let duration = parseFloat(stream.duration || format.duration || 0);
        let [num, den] = (stream.r_frame_rate || '24/1').split('/').map(Number);
        let fps = den ? Math.round(num / den) : 24;

        resolve({
          width: stream.width || 1920,
          height: stream.height || 1080,
          duration,
          fps,
          codec: stream.codec_name || 'h264',
          size: parseInt(format.size || 0, 10)
        });
      } catch (e) {
        reject(e);
      }
    });
  });
}

function extractFrame(videoPath, outputPath, timestamp = '00:00:02') {
  return new Promise((resolve, reject) => {
    const args = ['-nostdin', '-y', '-ss', String(timestamp), '-i', videoPath, '-vframes', '1', '-update', '1', outputPath];
    execFile('ffmpeg', args, (err) => {
      if (err) return reject(err);
      resolve(outputPath);
    });
  });
}

/**
 * Generates raw YUV444P alpha and edge-ring masks for Reverse Alpha Blending
 * of the Google Veo / Gemini 4-pointed sparkle watermark.
 */
function generateVeoStarMasks(cropW, cropH, relCx, relCy, radius, alphaPath, ringPath, softPath) {
  const c = 0.25; // Quadratic Bezier control point matching Gemini/Veo sparkle
  const pts = [];
  for (let i = 0; i <= 400; i++) {
    const t = i / 400;
    pts.push([
      (2 * t * (1 - t) * c + t * t) * radius,
      ((1 - t) * (1 - t) + 2 * t * (1 - t) * c) * radius
    ]);
  }

  const total = cropW * cropH;
  const alphaY = Buffer.alloc(total);
  const alphaUV = Buffer.alloc(total);
  const ringBin = Buffer.alloc(total);
  const ringSoft = Buffer.alloc(total);

  for (let py = 0; py < cropH; py++) {
    for (let px = 0; px < cropW; px++) {
      const p = py * cropW + px;
      const ax = Math.abs(px - relCx);
      const ay = Math.abs(py - relCy);

      if (ax > radius + 8 || ay > radius + 8) continue;

      let minD2 = 1e9;
      for (let i = 0; i < pts.length; i++) {
        const dx = ax - pts[i][0];
        const dy = ay - pts[i][1];
        const d2 = dx * dx + dy * dy;
        if (d2 < minD2) minD2 = d2;
      }

      let inside = false;
      if (ay <= radius) {
        let bestX = -1, bestDy = 1e9;
        for (let i = 0; i < pts.length; i++) {
          const dy = Math.abs(pts[i][1] - ay);
          if (dy < bestDy) { bestDy = dy; bestX = pts[i][0]; }
        }
        inside = ax <= bestX;
      }

      const d = (inside ? -1 : 1) * Math.sqrt(minD2);

      // Pure monotonic luma alpha (0.335 interior -> 0 outside)
      const tY = Math.max(0, Math.min(1, (0.5 - d) / 1.2));
      alphaY[p] = Math.round(0.335 * 255 * (tY * tY * (3 - 2 * tY)));

      // Chroma alpha: smooth 4:2:0 rolloff
      const tUV = Math.max(0, Math.min(1, (1.0 - d) / 2.0));
      alphaUV[p] = Math.round(0.32 * 255 * (tUV * tUV * (3 - 2 * tUV)));

      // 3.2px binary outline ring for removelogo
      ringBin[p] = (d >= -1.6 && d <= 1.6) ? 255 : 0;

      // Soft feather mask to smooth removelogo seam
      ringSoft[p] = Math.round(Math.exp(-(d * d) / (2 * 1.8 * 1.8)) * 240);
    }
  }

  fs.writeFileSync(alphaPath, Buffer.concat([alphaY, alphaUV, alphaUV]));
  fs.writeFileSync(softPath, Buffer.concat([ringSoft, ringSoft, ringSoft]));
  const ringRgb = Buffer.alloc(total * 3);
  for (let i = 0; i < total; i++) {
    ringRgb[i * 3] = ringRgb[i * 3 + 1] = ringRgb[i * 3 + 2] = ringBin[i];
  }
  const ringRawPath = ringPath + '.rgb';
  fs.writeFileSync(ringRawPath, ringRgb);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${cropW}x${cropH}`, '-i', ringRawPath, ringPath]);
  fs.unlinkSync(ringRawPath);
}

function getAutoWatermarkBox(width, height) {
  if (width === 1080 && height === 1920) {
    // 9:16 Portrait (Google Veo Portrait)
    return { x: 862, y: 1702, w: 76, h: 76, label: 'Veo / AI Watermark (Portrait Bottom-Right)' };
  } else if (width === 1920 && height === 1080) {
    // 16:9 Landscape (Google Veo Landscape)
    return { x: 1700, y: 860, w: 90, h: 90, label: 'Veo / AI Watermark (Landscape Bottom-Right)' };
  } else if (width === 1280 && height === 720) {
    return { x: 1130, y: 570, w: 55, h: 55, label: 'AI Watermark (720p Bottom-Right)' };
  } else if (width === 720 && height === 1280) {
    return { x: 574, y: 1134, w: 52, h: 52, label: 'AI Watermark (720x1280 Bottom-Right)' };
  } else {
    // Dynamic proportion
    const size = Math.round(Math.min(width, height) * 0.075);
    const marginRight = Math.round(width * 0.075);
    const marginBottom = Math.round(height * 0.075);
    return {
      x: width - marginRight - size,
      y: height - marginBottom - size,
      w: size,
      h: size,
      label: 'Auto-Estimated Bottom-Right'
    };
  }
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, engine: 'ffmpeg+gwr' });
});

// 1. Upload Video & Probe
app.post('/api/upload', apiLimiter, upload.single('video'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No video file provided.' });
    }

    const filePath = req.file.path;
    const meta = await probeVideo(filePath);
    const jobId = path.basename(req.file.filename, path.extname(req.file.filename));

    // Extract sample preview frame
    const frameFilename = `frame_${jobId}.jpg`;
    const framePath = path.join(FRAMES_DIR, frameFilename);
    const snapTime = meta.duration > 2 ? '00:00:02' : '00:00:00.5';
    await extractFrame(filePath, framePath, snapTime);

    const autoBox = getAutoWatermarkBox(meta.width, meta.height);

    const job = {
      id: jobId,
      inputPath: filePath,
      originalName: req.file.originalname,
      meta,
      autoBox,
      frameUrl: `/frames/${frameFilename}`,
      status: 'uploaded',
      progress: 0,
      fps: 0,
      speed: '1x',
      eta: 'Calculating...',
      outputPath: null
    };

    jobs.set(jobId, job);

    res.json({
      jobId,
      originalName: req.file.originalname,
      meta,
      autoBox,
      frameUrl: job.frameUrl
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to inspect video: ' + error.message });
  }
});

// 2. Start Processing Job
app.post('/api/process', apiLimiter, async (req, res) => {
  const { jobId, mode = 'combined', watermark, isCustom = false, upscaleTarget = '4k', sharpness = 'normal' } = req.body;

  const job = jobs.get(jobId);
  if (!job) {
    return res.status(404).json({ error: 'Job not found.' });
  }

  if (job.status === 'processing') {
    return res.status(400).json({ error: 'Job is already processing.' });
  }

  job.status = 'processing';
  job.mode = mode;
  job.progress = 0;

  const { width, height, duration } = job.meta;
  const tempFiles = [];

  let extraInputs = [];
  let fcParts = [];
  let curStream = '[0:v]';

  if (mode === 'combined' || mode === 'delogo') {
    const box = watermark || job.autoBox;
    const bx = Math.max(0, Math.min(width - 10, Math.round(Number(box.x) || 0)));
    const by = Math.max(0, Math.min(height - 10, Math.round(Number(box.y) || 0)));
    const bw = Math.max(10, Math.min(width - bx, Math.round(Number(box.w) || 50)));
    const bh = Math.max(10, Math.min(height - by, Math.round(Number(box.h) || 50)));

    if (!isCustom) {
      // Auto-Detect (Google Veo / Gemini): Lossless Reverse Alpha Blending + 1.1px ring polish
      const PAD = 20;
      const cx = Math.max(0, bx - PAD);
      const cy = Math.max(0, by - PAD);
      const cw = Math.min(width - cx, bw + PAD * 2);
      const ch = Math.min(height - cy, bh + PAD * 2);

      const relCx = (bx + bw / 2) - cx;
      const relCy = (by + bh / 2) - cy;
      const radius = Math.min(bw, bh) * 0.47;

      const alphaPath = path.join(FRAMES_DIR, `alpha_${jobId}.yuv`);
      const ringPath = path.join(FRAMES_DIR, `ring_${jobId}.png`);
      const softPath = path.join(FRAMES_DIR, `soft_${jobId}.yuv`);
      generateVeoStarMasks(cw, ch, relCx, relCy, radius, alphaPath, ringPath, softPath);
      tempFiles.push(alphaPath, ringPath, softPath);

      extraInputs = [
        '-f', 'rawvideo', '-pix_fmt', 'yuv444p', '-s', `${cw}x${ch}`, '-i', alphaPath,
        '-f', 'rawvideo', '-pix_fmt', 'yuv444p', '-s', `${cw}x${ch}`, '-i', softPath
      ];

      const exprY = 'clip((x*255-y*228)/(255.001-y),16,235)';
      const exprC = 'clip((x*255-y*128)/(255.001-y),16,240)';
      const ringEsc = ringPath.replace(/\\/g, '/').replace(':', '\\:');

      fcParts.push(`${curStream}split=2[main][wm]`);
      fcParts.push(`[wm]crop=${cw}:${ch}:${cx}:${cy},format=yuv444p[wm_y]`);
      fcParts.push(`[wm_y][1:v]lut2=c0='${exprY}':c1='${exprC}':c2='${exprC}',format=yuv420p,removelogo='${ringEsc}',format=yuv444p,split=2[rl][rl2]`);
      fcParts.push(`[rl2]gblur=sigma=1.6[blr]`);
      fcParts.push(`[rl][blr][2:v]maskedmerge,format=yuv420p[clean_patch]`);
      fcParts.push(`[main][clean_patch]overlay=${cx}:${cy}:format=yuv420[delogoed]`);
      curStream = '[delogoed]';
    } else {
      // Custom Box: Tight delogo + subtle edge feathering
      const PAD = 6;
      const dx = Math.max(0, bx - PAD);
      const dy = Math.max(0, by - PAD);
      const dw = Math.min(width - dx, bw + PAD * 2);
      const dh = Math.min(height - dy, bh + PAD * 2);

      fcParts.push(`${curStream}delogo=x=${dx}:y=${dy}:w=${dw}:h=${dh},split=2[dl_main][dl_copy]`);
      fcParts.push(`[dl_copy]crop=${dw}:${dh}:${dx}:${dy},avgblur=sizeX=3:sizeY=3[dl_patch]`);
      fcParts.push(`[dl_main][dl_patch]overlay=${dx}:${dy}[delogoed]`);
      curStream = '[delogoed]';
    }
  }

  if (mode === 'combined' || mode === 'upscale') {
    const unsharpVal = sharpness === 'crisp' ? '5:5:0.8:5:5:0.0' : '5:5:0.5:5:5:0.0';
    const scaleStr = width >= height
      ? `scale=3840:2160:flags=lanczos,unsharp=${unsharpVal}`
      : `scale=2160:3840:flags=lanczos,unsharp=${unsharpVal}`;

    fcParts.push(`${curStream}${scaleStr}[final]`);
    curStream = '[final]';
  }

  const outputFilename = `clean_${job.id}.mp4`;
  const outputPath = path.join(OUTPUTS_DIR, outputFilename);
  job.outputPath = outputPath;
  job.outputUrl = `/outputs/${outputFilename}`;

  // Respond immediately so SSE progress tracking can connect
  res.json({ message: 'Processing started', jobId });

  const runFfmpegStage = (inputFilePath, ffmpegArgs, progressOffset = 0, progressSpan = 100, extraCleanup = []) => {
    console.log(`[Job ${jobId}] Starting FFmpeg:`, 'ffmpeg', ffmpegArgs.join(' '));
    const ffmpeg = spawn('ffmpeg', ffmpegArgs);
    job.ffmpegProcess = ffmpeg;

    let buffer = '';
    ffmpeg.stdout.on('data', (data) => {
      buffer += data.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop();

      let currentTimeSec = 0;
      let speedStr = '1x';
      let currentFps = 0;

      for (const line of lines) {
        const [key, val] = line.split('=').map((s) => s?.trim());
        if (key === 'out_time_us') {
          currentTimeSec = parseInt(val, 10) / 1000000;
        } else if (key === 'speed') {
          speedStr = val || '1x';
        } else if (key === 'fps') {
          currentFps = parseFloat(val) || 0;
        } else if (key === 'progress' && val === 'end') {
          job.progress = 100;
        }
      }

      if (duration > 0 && currentTimeSec > 0) {
        const rawPct = Math.min(0.99, currentTimeSec / duration);
        const pct = Math.min(99, Math.round(progressOffset + rawPct * progressSpan));
        job.progress = Math.max(job.progress, pct);
        job.fps = currentFps;
        job.speed = speedStr;

        const numSpeed = parseFloat(speedStr.replace('x', '')) || 1;
        const remainingSec = Math.max(0, (duration - currentTimeSec) / numSpeed);
        if (remainingSec > 60) {
          job.eta = `${Math.floor(remainingSec / 60)}m ${Math.round(remainingSec % 60)}s`;
        } else {
          job.eta = `${Math.round(remainingSec)}s`;
        }
      }
    });

    ffmpeg.stderr.on('data', () => {});

    ffmpeg.on('close', (code) => {
      for (const f of [...tempFiles, ...extraCleanup]) {
        fs.unlink(f, () => {});
      }
      if (code === 0) {
        job.status = 'completed';
        job.progress = 100;
        job.eta = 'Complete';
        console.log(`[Job ${jobId}] Finished successfully.`);
      } else {
        job.status = 'failed';
        job.error = `FFmpeg exited with error code ${code}`;
        console.error(`[Job ${jobId}] Failed with exit code ${code}`);
      }
    });
  };

  // Auto-Detect mode uses @pilio/gemini-watermark-remover/video (exact geminiwatermarkremover.io/video engine)
  if (!isCustom && (mode === 'combined' || mode === 'delogo')) {
    const gwrTarget = mode === 'delogo' ? outputPath : path.join(FRAMES_DIR, `gwr_${job.id}.mp4`);
    const stage1Span = mode === 'delogo' ? 99 : 55;
    job.eta = 'AI Denoising...';

    processLimit(() => removeVideoWatermarkFromFile(job.inputPath, {
      outputPath: gwrTarget,
      adaptiveAlpha: true,
      edgeDenoiseStrength: 2.2,
      residualCleanupStrength: 1.5,
      videoBitrate: 25_000_000,
      onProgress: (p) => {
        const norm = Math.max(0, Math.min(1, Number(p?.progress) || 0));
        job.progress = Math.max(job.progress, Math.round(norm * stage1Span));
        if (p?.processedFrames && p?.frameEstimate) {
          job.eta = `Frame ${p.processedFrames}/${p.frameEstimate}`;
        }
      }
    }))
      .then(() => {
        if (mode === 'delogo') {
          for (const f of tempFiles) fs.unlink(f, () => {});
          job.status = 'completed';
          job.progress = 100;
          job.eta = 'Complete';
          console.log(`[Job ${jobId}] Finished successfully with GWR AI Video Engine.`);
          return;
        }
        // Stage 2: 4K Lanczos Upscale from the cleanly de-watermarked video
        const unsharpVal = sharpness === 'crisp' ? '5:5:0.8:5:5:0.0' : '5:5:0.5:5:5:0.0';
        const scaleStr = width >= height
          ? `scale=3840:2160:flags=lanczos,unsharp=${unsharpVal}`
          : `scale=2160:3840:flags=lanczos,unsharp=${unsharpVal}`;

        const upscaleArgs = [
          '-nostdin', '-y', '-i', gwrTarget,
          '-vf', scaleStr,
          '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
          '-c:a', 'copy', '-progress', 'pipe:1',
          outputPath
        ];
        runFfmpegStage(gwrTarget, upscaleArgs, 55, 45, [gwrTarget]);
      })
      .catch((err) => {
        console.warn(`[Job ${jobId}] GWR engine fallback to FFmpeg pipeline:`, err.message);
        const fallbackArgs = [
          '-nostdin', '-y', '-i', job.inputPath, ...extraInputs,
          '-filter_complex', fcParts.join(';'),
          '-map', curStream, '-map', '0:a?',
          '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
          '-c:a', 'copy', '-progress', 'pipe:1',
          outputPath
        ];
        runFfmpegStage(job.inputPath, fallbackArgs, 0, 100, [gwrTarget]);
      });
    return;
  }

  // Custom box or Upscale-only mode
  const ffmpegArgs = [
    '-nostdin',
    '-y',
    '-i', job.inputPath,
    ...extraInputs,
    '-filter_complex', fcParts.join(';'),
    '-map', curStream,
    '-map', '0:a?',
    '-c:v', 'libx264',
    '-preset', 'slow',
    '-crf', '16',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'copy',
    '-progress', 'pipe:1',
    outputPath
  ];
  runFfmpegStage(job.inputPath, ffmpegArgs, 0, 100);
});

// 3. Server-Sent Events (SSE) for Real-Time Progress
app.get('/api/progress/:jobId', (req, res) => {
  const { jobId } = req.params;
  const job = jobs.get(jobId);

  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const interval = setInterval(() => {
    const payload = {
      status: job.status,
      progress: job.progress,
      fps: job.fps,
      speed: job.speed,
      eta: job.eta,
      error: job.error || null,
      outputUrl: job.outputUrl || null
    };

    res.write(`data: ${JSON.stringify(payload)}\n\n`);

    if (job.status === 'completed' || job.status === 'failed') {
      clearInterval(interval);
      res.end();
    }
  }, 500);

  req.on('close', () => {
    clearInterval(interval);
  });
});

// 4. Download Route
app.get('/api/download/:jobId', (req, res) => {
  const { jobId } = req.params;
  const job = jobs.get(jobId);

  if (!job || !job.outputPath || !fs.existsSync(job.outputPath)) {
    return res.status(404).send('Processed video file not found.');
  }

  const safeBaseName = path.parse(job.originalName).name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const downloadName = `Clean_${safeBaseName}_4K.mp4`;
  res.download(job.outputPath, downloadName);
});

// Periodic cleanup of files & job metadata older than 1 hour
const FILE_TTL_MS = 60 * 60 * 1000;
setInterval(() => {
  const cutoff = Date.now() - FILE_TTL_MS;
  for (const dir of [UPLOADS_DIR, OUTPUTS_DIR, FRAMES_DIR]) {
    fs.readdir(dir, (err, files) => {
      if (err) return;
      for (const file of files) {
        const fullPath = path.join(dir, file);
        fs.stat(fullPath, (statErr, stats) => {
          if (!statErr && stats.isFile() && stats.mtimeMs < cutoff) {
            fs.unlink(fullPath, () => {});
          }
        });
      }
    });
  }
  for (const [id, job] of jobs.entries()) {
    if (job.status !== 'processing' && Number(id.split('-')[0]) < cutoff) {
      jobs.delete(id);
    }
  }
}, 15 * 60 * 1000);

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`Video Cleaner & 4K Studio is running!`);
  console.log(`Web Interface: http://localhost:${PORT}`);
  console.log(`=======================================================`);
});

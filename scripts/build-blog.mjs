import fs from 'node:fs';
import path from 'node:path';

const publicDir = path.resolve('public');
const blogDir = path.join(publicDir, 'blog');
fs.mkdirSync(blogDir, { recursive: true });

const ADSENSE_ID = 'ca-pub-7624128993215339';

const posts = [
  {
    slug: 'how-to-remove-gemini-watermark-free',
    title: 'How to Remove Google Gemini Watermarks Free (Without Blurring Pixels)',
    category: 'Tutorial',
    readTime: '4 min read',
    date: '2026-12-01',
    description: 'Step-by-step guide to removing visible Google Gemini corner watermarks losslessly in your browser using Reverse Alpha Blending.',
    sections: [
      ['Why Most Watermark Removers Blur Your Image', 'Most online watermark tools rely on generic AI inpainting. They erase the bottom-right corner and guess what should be underneath, often smearing fine textures, hair, or typography. Because Google Gemini applies its corner sparkle using a deterministic semi-transparent overlay, you do not need to guess at all.'],
      ['How Reverse Alpha Blending Restores Original Pixels', 'Every blended pixel follows C = alpha * L + (1 - alpha) * O, where L is the watermark color and O is the original pixel. By inverting that equation with the known 48x48 or 96x96 alpha mask, the browser recovers the exact original RGB values in milliseconds.'],
      ['3 Steps to Clean Gemini Images Locally', '1. Open https://zarc.site/ and stay on the Image tab. 2. Click Choose an image or drag one or more PNG, JPG, or WebP files into the dropzone. 3. Inspect the Before/After slider and download your lossless PNG with zero server uploads.']
    ]
  },
  {
    slug: 'reverse-alpha-blending-vs-ai-inpainting',
    title: 'Reverse Alpha Blending vs AI Inpainting: Why Math Beats Guessing',
    category: 'Deep Dive',
    readTime: '5 min read',
    date: '2026-12-01',
    description: 'Compare mathematical Reverse Alpha Blending against generative AI inpainting for lossless Gemini watermark removal.',
    sections: [
      ['Generative Guessing vs Exact Inversion', 'AI inpainting models hallucinate replacement pixels from surrounding context. That works for removing objects in photos, but for a known semi-transparent overlay like the Gemini sparkle, generative fill introduces noise and color shifts.'],
      ['Pixel-Exact Mathematical Recovery', 'Reverse Alpha Blending uses pre-calibrated alpha maps matching Google Gemini output dimensions. Pixels outside the sparkle remain 100% untouched, while pixels inside the watermark are mathematically unblended back to their original luminance and chrominance.'],
      ['Zero GPU Queue or Credit Paywalls', 'Because the math is lightweight 2D canvas arithmetic, it runs instantaneously inside Chrome, Safari, Edge, and Firefox without cloud GPU servers or paid credits.']
    ]
  },
  {
    slug: 'remove-veo-video-watermark-in-browser',
    title: 'How to Remove Google Veo Video Watermarks in Your Browser Using WebCodecs',
    category: 'Video Guide',
    readTime: '4 min read',
    date: '2026-12-01',
    description: 'Clean Google Veo and Gemini MP4/MOV video watermarks directly on your device using WebCodecs and AI FDnCNN denoising.',
    sections: [
      ['Client-Side Video Processing with WebCodecs', 'Modern browsers including Chrome, Edge, and Safari 16.4+ expose hardware-accelerated VideoDecoder and VideoEncoder APIs. This lets our Video tab decode MP4, MOV, and WebM frames locally without uploading gigabytes to a remote server.'],
      ['Automatic Device Capability Detection', 'When you switch to the Video tab on zarc.site, the app automatically checks whether your browser supports WebCodecs and WebGPU. Unsupported in-app webviews receive an immediate compatibility notice so you never waste time waiting on a failed upload.'],
      ['Combining Reverse Alpha with FDnCNN', 'Video compression creates subtle ringing around bright overlays. Pairing Reverse Alpha Blending with an FDnCNN edge-denoising pass removes both the sparkle and surrounding compression artifacts.']
    ]
  },
  {
    slug: 'gemini-visible-watermark-vs-synthid',
    title: 'Gemini Visible Sparkle Watermark vs Invisible SynthID: What Gets Removed?',
    category: 'Transparency',
    readTime: '3 min read',
    date: '2026-12-01',
    description: 'Understand the difference between the visible corner Gemini watermark and Google DeepMind invisible SynthID provenance signals.',
    sections: [
      ['Two Different Layers of Provenance', 'Google Gemini embeds two distinct signals in generated media: a visible four-point sparkle in the bottom-right corner and an imperceptible frequency-domain watermark called SynthID.'],
      ['Only the Visible Corner Mark Is Unblended', 'Gemini Watermark Remover only reverses the visible corner alpha mask on media you own and created. It does not target, strip, or alter invisible SynthID provenance signals or embedded metadata.'],
      ['Responsible Use for Creators', 'Removing distracting corner logos is helpful for clean mockups, presentations, and thumbnails you generated yourself, while respecting platform terms and copyright ownership.']
    ]
  },
  {
    slug: '48x48-vs-96x96-gemini-watermark-sizes',
    title: 'Understanding 48x48 vs 96x96 Gemini Watermark Templates and Margins',
    category: 'Technical',
    readTime: '4 min read',
    date: '2026-12-01',
    description: 'How Gemini selects between 48px and 96px corner watermark templates depending on image resolution and aspect ratio.',
    sections: [
      ['Resolution-Based Watermark Scaling', 'Depending on whether your generated image is standard resolution or high-resolution (above 1024px on both axes), Gemini selects either a 48x48 pixel mask with a 32px margin or a 96x96 pixel mask with a 64px margin.'],
      ['Automatic Template Matching', 'Our browser engine inspects image dimensions automatically and selects the matching alpha map. If an image was previously cropped or resized, slight coordinate offsets explain why a fixed corner mask may miss the mark.'],
      ['Handling Resized Exports', 'For best results, always clean original uncropped exports from Gemini before resizing or compressing them for social media.']
    ]
  },
  {
    slug: 'batch-clean-gemini-images-locally',
    title: 'How to Batch Clean Dozens of Gemini Images 100% Locally Without Uploading',
    category: 'Workflow',
    readTime: '3 min read',
    date: '2026-12-01',
    description: 'Select multiple AI-generated images at once and download lossless cleaned PNGs in seconds directly from your browser.',
    sections: [
      ['Multi-File Selection in One Drop', 'Instead of uploading one image at a time and waiting on server queues, you can select or drag 10, 20, or 50 Gemini images into the dropzone simultaneously.'],
      ['Sequential Memory-Safe Processing', 'The Image Cleaner processes each file through OffscreenCanvas or HTMLCanvasElement in sequence, generating clean Blob download links while keeping browser RAM usage low.'],
      ['Zero Bandwidth Limits', 'Because nothing leaves your computer or phone, batch cleaning works just as fast on slow Wi-Fi or mobile data.']
    ]
  },
  {
    slug: 'fix-h264-halos-around-video-watermarks',
    title: 'Why Video Watermarks Leave H.264 Edge Halos (And How FDnCNN Fixes Them)',
    category: 'Video Engineering',
    readTime: '5 min read',
    date: '2026-12-01',
    description: 'Learn why lossy MP4 compression leaves ghost outlines after alpha unblending and how neural residual cleanup solves it.',
    sections: [
      ['Why Video Is Harder Than PNGs', 'Unlike lossless PNG images, MP4 and MOV videos use 4:2:0 chroma subsampling and H.264/H.265 quantization. High-contrast white watermarks create ringing artifacts in nearby macroblocks.'],
      ['Adaptive Alpha + Residual Cleanup', 'Running pure Reverse Alpha Blending on compressed video often leaves a faint dark or bright outline. Adaptive alpha estimation compensates for compression drift, while FDnCNN denoises the local patch smoothly.'],
      ['Crisp Output Bitrates', 'Encoding the cleaned stream at high bitrate (25 Mbps via WebCodecs or CRF 18 locally) preserves fine texture without introducing new macroblocking.']
    ]
  },
  {
    slug: 'remove-watermarks-on-iphone-safari',
    title: 'How to Remove Gemini Watermarks on iPhone Safari (Images & WebCodecs Video)',
    category: 'Mobile Guide',
    readTime: '3 min read',
    date: '2026-12-01',
    description: 'Use Gemini Watermark Remover on iOS Safari to clean images on any iPhone and videos on iOS 16.4+ with WebCodecs.',
    sections: [
      ['Instant Image Cleaning on Any iPhone', 'Open zarc.site in Safari, tap Choose an image, and pick photos straight from your iPhone Photo Library. Cleaned PNGs save directly to Files or Photos with zero app install required.'],
      ['Video Support on iOS 16.4+ Safari', 'iOS 16.4 and newer include WebCodecs hardware acceleration in Safari. Our automatic device checker detects Safari WebCodecs support and runs video cleaning locally on your iPhone.'],
      ['Avoid In-App Browsers for Video', 'If you open links inside Instagram or WhatsApp in-app browsers, WebCodecs may be disabled. Tap Open in Safari for full video support.']
    ]
  },
  {
    slug: 'custom-roi-box-for-cropped-videos',
    title: 'Cleaning Cropped or Resized AI Videos with Custom ROI Box Selection',
    category: 'Studio Tips',
    readTime: '4 min read',
    date: '2026-12-01',
    description: 'When auto-detection misses a moved watermark on a cropped Reel or Short, draw a custom Region of Interest box in seconds.',
    sections: [
      ['Why Cropping Breaks Auto-Detection', 'Auto-detection assumes the watermark sits at its calibrated corner margin. If you cropped a 16:9 Veo clip into a 9:16 vertical Short, the watermark may sit slightly higher or closer to the edge.'],
      ['Using Draw Custom Box', 'In the local Video Studio mode, click Draw Custom Box and drag a tight rectangle over the watermark on the preview frame. You can inspect exact X/Y/Width/Height coordinates before rendering.'],
      ['Best Practices for Tight Boxes', 'Keep the custom box snug around the visible logo with 4–6 pixels of padding so surrounding sharp footage stays untouched.']
    ]
  },
  {
    slug: 'upscale-cleaned-ai-videos-to-4k-uhd',
    title: 'How to Upscale Cleaned AI Videos to 4K UHD with FFmpeg Lanczos',
    category: '4K Upscaling',
    readTime: '4 min read',
    date: '2026-12-01',
    description: 'Combine watermark removal with Lanczos resampling and unsharp masking in the self-hosted Node.js + FFmpeg studio.',
    sections: [
      ['Why Upscale After Cleaning?', 'Most AI video generators output 720p or 1080p clips. Uploading 1080p directly to YouTube Shorts or Instagram Reels triggers aggressive re-compression. Upscaling to 4K UHD (2160x3840 or 3840x2160) unlocks higher platform bitrate tiers.'],
      ['Lanczos + Unsharp Masking', 'In the local Node.js studio, FFmpeg applies high-order Lanczos interpolation paired with a tuned unsharp mask so edges and typography stay crisp without oversharpening artifacts.'],
      ['Running Locally in 2 Commands', 'Clone the GitHub repository, run npm install and npm start, and open localhost:4000 to unlock server-side FFmpeg 4K UHD upscaling.']
    ]
  },
  {
    slug: 'why-client-side-privacy-matters-for-ai-media',
    title: 'Zero Server Uploads: Why Client-Side Processing Matters for AI Media',
    category: 'Privacy',
    readTime: '3 min read',
    date: '2026-12-01',
    description: 'Why running watermark removal inside HTML5 Canvas and WebCodecs protects your unreleased creative assets and client work.',
    sections: [
      ['The Hidden Cost of Cloud Tools', 'Many free online tools upload your images and videos to unknown third-party servers, store them in temporary buckets, or use them to train models.'],
      ['Verifiable Zero-Upload Architecture', 'You can open your browser DevTools Network tab while cleaning an image on zarc.site and confirm zero /api/upload requests are ever sent. Everything stays in browser memory.'],
      ['Built-In Security Headers', 'Static deployment enforces strict Content Security Policy (CSP), Cross-Origin-Opener-Policy, and Cross-Origin-Embedder-Policy headers for safe WASM/WebCodecs isolation.']
    ]
  },
  {
    slug: 'open-source-gemini-watermark-remover-architecture',
    title: 'Inside the Open-Source Gemini Watermark Remover Architecture',
    category: 'Engineering',
    readTime: '5 min read',
    date: '2026-12-01',
    description: 'A technical look at how @pilio/gemini-watermark-remover, WebCodecs, Express security hardening, and Vercel static hosting fit together.',
    sections: [
      ['Dual-Mode Design: Static Edge + Local Studio', 'On static hosting like Vercel, the app detects the absence of a backend and switches automatically to 100% browser-side Canvas and WebCodecs processing. When run locally with Node.js, it unlocks FFmpeg 4K UHD pipelines.'],
      ['Hardened Local Backend', 'The optional Express server uses Helmet, express-rate-limit, p-limit concurrency caps, Multer v2 MIME+extension validation, and automatic 1-hour temporary file purging.'],
      ['Inspect or Fork on GitHub', 'The entire codebase is MIT-licensed at github.com/Mubthaseem/gemini-watermark-remover so developers can audit, self-host, or contribute improvements.']
    ]
  }
];

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function headerHtml(prefix = '') {
  return `<header class="site-header">
    <div class="header-inner">
      <div class="header-left">
        <a href="${prefix}index.html" class="brand">
          <span class="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2l2.1 6.2L20.3 10l-6.2 1.8L12 18l-2.1-6.2L3.7 10l6.2-1.8L12 2z"></path>
            </svg>
          </span>
          <span class="brand-title">GeminiWatermarkRemover</span>
        </a>
        <nav class="nav-links" aria-label="Primary Navigation">
          <a href="${prefix}index.html">Studio</a>
          <a href="${prefix}guide.html">Guide</a>
          <a href="${prefix}blog.html" class="active">Blog</a>
          <a href="${prefix}about.html">About</a>
          <a href="${prefix}privacy.html">Privacy</a>
          <a href="${prefix}contact.html">Contact</a>
        </nav>
      </div>
      <div class="header-actions">
        <a href="https://github.com/Mubthaseem/gemini-watermark-remover" target="_blank" rel="noopener noreferrer" class="btn-github" title="Star on GitHub">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"></path>
          </svg>
          <span>Open Source</span>
          <span class="star-pill">Star</span>
        </a>
        <a href="${prefix}index.html" class="btn-nav-dark" style="text-decoration:none;">Open Tool</a>
      </div>
    </div>
  </header>`;
}

function footerHtml(prefix = '') {
  return `<footer class="site-footer">
    <div class="footer-inner">
      <div class="footer-left">
        <div class="footer-links">
          <a href="${prefix}index.html">Studio</a>
          <a href="${prefix}guide.html">Guide</a>
          <a href="${prefix}blog.html">Blog</a>
          <a href="${prefix}about.html">About</a>
          <a href="${prefix}privacy.html">Privacy Policy</a>
          <a href="${prefix}terms.html">Terms of Service</a>
          <a href="${prefix}contact.html">Contact</a>
        </div>
        <div class="footer-copy">&copy; 2026 Gemini Watermark Remover · zarc.site · Open Source (MIT)</div>
      </div>
    </div>
  </footer>`;
}

// Generate each article page
for (const p of posts) {
  const url = `https://zarc.site/blog/${p.slug}.html`;
  const related = posts.filter((x) => x.slug !== p.slug).slice(0, 3);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(p.title)} — Gemini Watermark Remover</title>
  <meta name="description" content="${esc(p.description)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(p.title)}">
  <meta property="og:description" content="${esc(p.description)}">
  <script type="application/ld+json">
  ${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: p.title,
    description: p.description,
    datePublished: p.date,
    author: { '@type': 'Organization', name: 'Gemini Watermark Remover' },
    publisher: { '@type': 'Organization', name: 'zarc.site' }
  })}
  </script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../style.css?v=13">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_ID}"
       crossorigin="anonymous"></script>
</head>
<body>
  ${headerHtml('../')}
  <main class="main-container">
    <article class="card editorial-page">
      <div class="video-badges" style="margin-bottom: 12px;">
        <span class="step-pill" style="margin-bottom: 0;">${esc(p.category)}</span>
        <span class="badge">${esc(p.readTime)}</span>
        <span class="badge">${esc(p.date)}</span>
      </div>
      <h1>${esc(p.title)}</h1>
      <p style="font-size: 1.02rem; color: #334155;">${esc(p.description)}</p>
      ${p.sections.map(([h, body]) => `<h2>${esc(h)}</h2>\n      <p>${esc(body)}</p>`).join('\n      ')}

      <div style="margin-top: 28px; padding: 20px; border-radius: 14px; background: #f4f6fb; border: 1px solid #e5e7eb; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
        <div>
          <strong style="display:block; font-size: 1rem;">Try Gemini Watermark Remover Free</strong>
          <span style="font-size: 0.86rem; color: #475569;">100% local Reverse Alpha Blending in your browser.</span>
        </div>
        <a href="../index.html" class="btn btn-blue-cta">Remove Watermark Now</a>
      </div>
    </article>

    <section class="card" style="margin-top: 20px;">
      <h2 style="font-size: 1.1rem; margin-bottom: 14px;">Related Articles</h2>
      <div class="steps-grid">
        ${related.map((r) => `<a href="${r.slug}.html" class="mini-card">
          <span class="step-pill">${esc(r.category)}</span>
          <h3>${esc(r.title)}</h3>
          <p>${esc(r.description)}</p>
        </a>`).join('\n        ')}
      </div>
    </section>
  </main>
  ${footerHtml('../')}
</body>
</html>
`;
  fs.writeFileSync(path.join(blogDir, `${p.slug}.html`), html, 'utf8');
}

// Generate blog.html index
const blogIndexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Blog &amp; Guides — Gemini Watermark Remover</title>
  <meta name="description" content="Tutorials, technical deep dives, and guides on lossless Reverse Alpha Blending, WebCodecs video cleaning, and 4K upscaling.">
  <link rel="canonical" href="https://zarc.site/blog.html">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="style.css?v=13">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_ID}"
       crossorigin="anonymous"></script>
</head>
<body>
  ${headerHtml('')}
  <main class="main-container">
    <section style="text-align:center; padding: 18px 0 30px;">
      <h1 style="font-size: clamp(1.8rem, 4vw, 2.5rem); font-weight: 800; letter-spacing: -0.03em; margin-bottom: 10px;">Gemini Watermark Remover Blog</h1>
      <p style="max-width: 600px; margin: 0 auto; color: #475569;">Tutorials, engineering deep dives, and best practices for lossless image &amp; video watermark removal.</p>
    </section>

    <div class="steps-grid">
      ${posts.map((p) => `<a href="blog/${p.slug}.html" class="mini-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span class="step-pill" style="margin-bottom:0;">${esc(p.category)}</span>
          <span style="font-size:0.74rem; color:#64748b;">${esc(p.readTime)}</span>
        </div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.description)}</p>
      </a>`).join('\n      ')}
    </div>
  </main>
  ${footerHtml('')}
</body>
</html>
`;
fs.writeFileSync(path.join(publicDir, 'blog.html'), blogIndexHtml, 'utf8');

// Update sitemap.xml with all pages + blog posts
const staticPages = [
  { loc: 'https://zarc.site/', freq: 'weekly', prio: '1.0' },
  { loc: 'https://zarc.site/blog.html', freq: 'weekly', prio: '0.9' },
  { loc: 'https://zarc.site/guide.html', freq: 'monthly', prio: '0.8' },
  { loc: 'https://zarc.site/about.html', freq: 'monthly', prio: '0.6' },
  { loc: 'https://zarc.site/privacy.html', freq: 'yearly', prio: '0.4' },
  { loc: 'https://zarc.site/terms.html', freq: 'yearly', prio: '0.4' },
  { loc: 'https://zarc.site/contact.html', freq: 'yearly', prio: '0.5' },
  ...posts.map((p) => ({ loc: `https://zarc.site/blog/${p.slug}.html`, freq: 'monthly', prio: '0.7' }))
];

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${staticPages.map((u) => `  <url>\n    <loc>${u.loc}</loc>\n    <changefreq>${u.freq}</changefreq>\n    <priority>${u.prio}</priority>\n  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapXml, 'utf8');
console.log(`Generated blog.html, ${posts.length} blog posts, and updated sitemap.xml (${staticPages.length} URLs).`);

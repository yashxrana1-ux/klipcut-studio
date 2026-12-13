// Real-time Canvas + MediaRecorder Video Exporter & SRT/VTT Subtitle Exporter

export const ASPECT_RATIOS = [
  { id: '9:16', label: '9:16 Reels / Shorts', width: 720, height: 1280 },
  { id: '1:1', label: '1:1 Square', width: 1080, height: 1080 },
  { id: '4:5', label: '4:5 Portrait', width: 864, height: 1080 },
  { id: '16:9', label: '16:9 Landscape', width: 1280, height: 720 },
];

export const COLOR_FILTERS = [
  { id: 'none', name: 'Original', css: 'none' },
  { id: 'cinema', name: 'Cinema Contrast', css: 'contrast(1.16) saturate(1.12) brightness(0.96)' },
  { id: 'warm', name: 'Warm Film', css: 'sepia(0.18) contrast(1.08) saturate(1.18)' },
  { id: 'cobalt', name: 'Cobalt Cool', css: 'contrast(1.1) saturate(0.95) hue-rotate(-8deg)' },
  { id: 'vivid', name: 'Punchy Vivid', css: 'saturate(1.38) contrast(1.12)' },
  { id: 'noir', name: 'Crisp B&W', css: 'grayscale(1) contrast(1.24)' },
];

function formatSrtTime(sec) {
  const s = Math.max(0, sec);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function formatVttTime(sec) {
  return formatSrtTime(sec).replace(',', '.');
}

export function downloadSrt(captions, clipStart, filename = 'klipcut-subtitles.srt') {
  const lines = captions
    .map((cap, idx) => {
      const start = Math.max(0, cap.start - clipStart);
      const end = Math.max(start + 0.1, cap.end - clipStart);
      return `${idx + 1}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${cap.text}\n`;
    })
    .join('\n');

  const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, filename);
}

export function downloadVtt(captions, clipStart, filename = 'klipcut-subtitles.vtt') {
  const body = captions
    .map((cap) => {
      const start = Math.max(0, cap.start - clipStart);
      const end = Math.max(start + 0.1, cap.end - clipStart);
      return `${formatVttTime(start)} --> ${formatVttTime(end)}\n${cap.text}\n`;
    })
    .join('\n');

  const blob = new Blob([`WEBVTT\n\n${body}`], { type: 'text/vtt;charset=utf-8' });
  triggerDownload(blob, filename);
}

export async function convertWebmToMp4(webmBlob) {
  const res = await fetch('/api/export/mp4', {
    method: 'POST',
    headers: { 'Content-Type': 'video/webm' },
    body: webmBlob,
  });
  if (!res.ok) {
    throw new Error(`MP4 conversion failed (${res.status})`);
  }
  return await res.blob();
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// Draw a rounded rectangle on Canvas 2D
function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawSubtitleOnCanvas(ctx, {
  canvasWidth,
  canvasHeight,
  currentTime,
  captions,
  style,
  fontSizeScale = 1,
  posYPercent = 76,
  textCase = 'inherit',
  maxWordsPerLine = 4,
}) {
  const activeCap = captions.find((c) => currentTime >= c.start && currentTime <= c.end);
  if (!activeCap) return;

  const words = activeCap.words?.length
    ? activeCap.words
    : activeCap.text.split(/\s+/).map((t) => ({ text: t, start: activeCap.start, end: activeCap.end }));

  // Chunk words into lines based on maxWordsPerLine
  const lines = [];
  for (let i = 0; i < words.length; i += maxWordsPerLine) {
    lines.push(words.slice(i, i + maxWordsPerLine));
  }

  const baseFontPx = Math.round((canvasWidth / 16) * fontSizeScale);
  const fontFamily = style.fontFamily || "'Plus Jakarta Sans', sans-serif";
  const fontStyle = style.fontStyle === 'italic' ? 'italic ' : '';
  const fontWeight = style.fontWeight || 700;

  ctx.save();
  ctx.font = `${fontStyle}${fontWeight} ${baseFontPx}px ${fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const lineHeight = baseFontPx * 1.32;
  const totalHeight = lines.length * lineHeight;
  const centerY = (canvasHeight * posYPercent) / 100;
  let currentY = centerY - totalHeight / 2 + lineHeight / 2;

  const applyCase = (txt) => {
    const mode = textCase === 'inherit' ? style.textTransform : textCase;
    if (mode === 'uppercase') return txt.toUpperCase();
    if (mode === 'lowercase') return txt.toLowerCase();
    return txt;
  };

  for (const lineWords of lines) {
    const spaceWidth = ctx.measureText(' ').width * 1.15;
    const measured = lineWords.map((w) => {
      const label = applyCase(w.text);
      return { ...w, label, width: ctx.measureText(label).width };
    });

    const totalLineWidth =
      measured.reduce((acc, m) => acc + m.width, 0) + spaceWidth * Math.max(0, measured.length - 1);

    // Optional full-line background pill if bgColor !== transparent
    if (style.bgColor && style.bgColor !== 'transparent') {
      const padX = style.paddingX * 1.5;
      const padY = style.paddingY * 1.3;
      ctx.fillStyle = style.bgColor;
      roundRectPath(
        ctx,
        canvasWidth / 2 - totalLineWidth / 2 - padX,
        currentY - baseFontPx / 2 - padY,
        totalLineWidth + padX * 2,
        baseFontPx + padY * 2,
        style.borderRadius
      );
      ctx.fill();
    }

    let cursorX = canvasWidth / 2 - totalLineWidth / 2;

    for (const w of measured) {
      const isActive = currentTime >= w.start && currentTime <= w.end;

      if (isActive && style.activeBgColor && style.activeBgColor !== 'transparent') {
        const padX = 8;
        const padY = 4;
        ctx.fillStyle = style.activeBgColor;
        roundRectPath(
          ctx,
          cursorX - padX,
          currentY - baseFontPx / 2 - padY,
          w.width + padX * 2,
          baseFontPx + padY * 2,
          Math.min(style.borderRadius || 6, 10)
        );
        ctx.fill();
      }

      // Stroke
      if (style.strokeWidth > 0 && style.strokeColor !== 'transparent') {
        ctx.lineWidth = style.strokeWidth * 1.5;
        ctx.strokeStyle = style.strokeColor;
        ctx.lineJoin = 'round';
        ctx.strokeText(w.label, cursorX, currentY);
      }

      // Fill
      ctx.fillStyle = isActive ? style.activeColor : style.baseColor;
      ctx.fillText(w.label, cursorX, currentY);

      cursorX += w.width + spaceWidth;
    }

    currentY += lineHeight;
  }

  ctx.restore();
}

export async function exportClipToVideo({
  sourceElement, // HTMLVideoElement or HTMLCanvasElement
  isDemoCanvas = false,
  drawDemoFrame,
  clipStart,
  clipEnd,
  aspectRatio,
  zoom = 1,
  panX = 0,
  panY = 0,
  blurBg = true,
  filterCss = 'none',
  captions = [],
  subtitleStyle,
  fontSizeScale = 1,
  posYPercent = 76,
  textCase = 'inherit',
  maxWordsPerLine = 4,
  playbackRate = 1,
  bgmUrl = '',
  bgmVolume = 0.25,
  onProgress,
}) {
  const ratioObj = ASPECT_RATIOS.find((r) => r.id === aspectRatio) || ASPECT_RATIOS[0];
  const outW = ratioObj.width;
  const outH = ratioObj.height;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');

  const stream = canvas.captureStream(30);

  // Attach video audio + optional BGM track via Web Audio mixer
  let audioCtx = null;
  let bgmAudioEl = null;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioCtx();
    const dest = audioCtx.createMediaStreamDestination();
    let hasAudioTrack = false;

    if (!isDemoCanvas && sourceElement && sourceElement.captureStream) {
      try {
        const vidStream = sourceElement.captureStream();
        if (vidStream.getAudioTracks().length > 0) {
          const vidSrc = audioCtx.createMediaStreamSource(vidStream);
          vidSrc.connect(dest);
          hasAudioTrack = true;
        }
      } catch {
        // Ignore if video stream audio is unavailable
      }
    }

    if (bgmUrl) {
      bgmAudioEl = new Audio(bgmUrl);
      bgmAudioEl.loop = true;
      bgmAudioEl.crossOrigin = 'anonymous';
      const bgmSrc = audioCtx.createMediaElementSource(bgmAudioEl);
      const bgmGain = audioCtx.createGain();
      bgmGain.gain.value = bgmVolume;
      bgmSrc.connect(bgmGain);
      bgmGain.connect(dest);
      hasAudioTrack = true;
      bgmAudioEl.play().catch(() => {});
    }

    if (hasAudioTrack) {
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    }
  } catch {
    // Fallback to video-only stream if Web Audio mixing is blocked
  }

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 4_500_000,
  });

  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const totalClipDur = Math.max(1, clipEnd - clipStart);

  return new Promise((resolve, reject) => {
    recorder.onstop = () => {
      if (bgmAudioEl) {
        bgmAudioEl.pause();
        bgmAudioEl.src = '';
      }
      if (audioCtx) audioCtx.close().catch(() => {});
      const blob = new Blob(chunks, { type: 'video/webm' });
      resolve(blob);
    };
    recorder.onerror = (e) => reject(e.error || new Error('Export failed'));

    recorder.start(200);

    if (!isDemoCanvas && sourceElement) {
      sourceElement.currentTime = clipStart;
      sourceElement.playbackRate = playbackRate;
      sourceElement.play().catch(() => {});
    }

    const startWall = performance.now();
    let rafId = null;

    const renderLoop = () => {
      const elapsedSec = ((performance.now() - startWall) / 1000) * playbackRate;
      const currentT = isDemoCanvas
        ? clipStart + elapsedSec
        : sourceElement.currentTime;

      const progress = Math.min(1, Math.max(0, (currentT - clipStart) / totalClipDur));
      onProgress?.(Math.round(progress * 100));

      if (isDemoCanvas && drawDemoFrame) {
        drawDemoFrame(currentT);
      }

      // Draw background
      ctx.save();
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, outW, outH);

      const srcW = isDemoCanvas ? sourceElement.width : sourceElement.videoWidth || 1280;
      const srcH = isDemoCanvas ? sourceElement.height : sourceElement.videoHeight || 720;

      if (blurBg) {
        ctx.save();
        ctx.filter = `blur(28px) brightness(0.45) ${filterCss === 'none' ? '' : filterCss}`;
        const coverScale = Math.max(outW / srcW, outH / srcH) * 1.1;
        const bw = srcW * coverScale;
        const bh = srcH * coverScale;
        ctx.drawImage(sourceElement, (outW - bw) / 2, (outH - bh) / 2, bw, bh);
        ctx.restore();
      }

      // Draw foreground cropped/zoomed video
      ctx.filter = filterCss;
      const baseScale = Math.max(outW / srcW, outH / srcH);
      const fitScale = Math.min(outW / srcW, outH / srcH);
      const activeScale = (blurBg ? fitScale : baseScale) * zoom;
      const dw = srcW * activeScale;
      const dh = srcH * activeScale;
      const dx = (outW - dw) / 2 + (panX / 100) * (outW * 0.4);
      const dy = (outH - dh) / 2 + (panY / 100) * (outH * 0.4);

      ctx.drawImage(sourceElement, dx, dy, dw, dh);
      ctx.restore();

      // Burn-in Subtitle
      drawSubtitleOnCanvas(ctx, {
        canvasWidth: outW,
        canvasHeight: outH,
        currentTime: currentT,
        captions,
        style: subtitleStyle,
        fontSizeScale,
        posYPercent,
        textCase,
        maxWordsPerLine,
      });

      if (currentT >= clipEnd || elapsedSec >= totalClipDur + 0.15) {
        if (!isDemoCanvas && sourceElement) {
          sourceElement.pause();
        }
        cancelAnimationFrame(rafId);
        onProgress?.(100);
        setTimeout(() => recorder.stop(), 120);
        return;
      }

      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);
  });
}

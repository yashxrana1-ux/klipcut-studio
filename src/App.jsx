import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import Lenis from 'lenis';
import {
  Scissors,
  Upload,
  Sparkles,
  KeyRound,
  Type,
  SlidersHorizontal,
  Download,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Plus,
  Film,
  CheckCircle2,
  Loader2,
  FileText,
  Layers,
  RotateCcw,
  Tv,
  HardDrive,
  CalendarClock,
  ShieldCheck,
  LogOut,
  Trash2,
  MonitorDown,
  Music,
  Package,
  RefreshCw,
} from 'lucide-react';
import { SUBTITLE_STYLES } from './data/subtitleStyles';
import {
  loadApiConfig,
  saveApiConfig,
  analyzeVideoForViralClips,
  buildWordTimedCaptions,
} from './utils/aiEngine';
import {
  ASPECT_RATIOS,
  COLOR_FILTERS,
  exportClipToVideo,
  convertWebmToMp4,
  downloadSrt,
  downloadVtt,
  triggerDownload,
} from './utils/videoExporter';
import { loadCloudConfig, saveCloudConfig } from './utils/cloudStorage';
import { demoAudio } from './utils/demoAudio';
import { IntroOverlay } from './components/IntroOverlay';
import { GlassDock, GridBackdrop, MagnetButton, SpotlightCard } from './components/ReactBitsUI';
import { ApiKeysPanel } from './components/ApiKeysPanel';
import { SubtitleOverlay } from './components/SubtitleOverlay';
import { SubtitleGallery } from './components/SubtitleGallery';
import { AuthScreen } from './components/AuthScreen';
import { YouTubeImportModal } from './components/YouTubeImportModal';
import { StoragePanel } from './components/StoragePanel';
import { PublishSchedulePanel } from './components/PublishSchedulePanel';
import { AdminPanel } from './components/AdminPanel';

const DEMO_DURATION = 45;

function formatTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function App() {
  // Auth & PWA Install state
  const [authUser, setAuthUser] = useState(null);
  const [authToken, setAuthToken] = useState(() => localStorage.getItem('klipcut_auth_token') || '');
  const [authChecking, setAuthChecking] = useState(true);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [updateInfo, setUpdateInfo] = useState(null); // { checking, hasUpdate, latestVersion, downloadUrl, progress, message }

  const [showIntro, setShowIntro] = useState(true);
  const [activeTab, setActiveTab] = useState('studio');
  const [ytModalOpen, setYtModalOpen] = useState(false);

  // API & Cloud Keys state
  const [apiConfig, setApiConfig] = useState(() => loadApiConfig());
  const [cloudConfig, setCloudConfig] = useState(() => loadCloudConfig());

  const updateApiConfig = (next) => {
    setApiConfig(next);
    saveApiConfig(next);
  };

  const updateCloudConfig = (next) => {
    setCloudConfig(next);
    saveCloudConfig(next);
  };

  // Check existing session on mount
  useEffect(() => {
    const verifySession = async () => {
      if (!authToken) {
        setAuthChecking(false);
        return;
      }
      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.ok) {
          const data = await res.json();
          setAuthUser(data.user);
        } else {
          localStorage.removeItem('klipcut_auth_token');
          setAuthToken('');
        }
      } catch {
        // Ignore network error during check
      } finally {
        setAuthChecking(false);
      }
    };
    verifySession();
  }, [authToken]);

  // Register PWA Service Worker & track install state
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
      if (authToken) {
        fetch('/api/telemetry/track', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ installed: true }),
        }).catch(() => {});
      }
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [authToken]);

  // Auto-check for desktop app updates on launch
  const handleCheckUpdate = useCallback(async () => {
    setUpdateInfo((prev) => ({ ...(prev || {}), checking: true, message: '' }));
    if (window.klipcutDesktop?.checkForUpdates) {
      const res = await window.klipcutDesktop.checkForUpdates();
      setUpdateInfo({
        checking: false,
        hasUpdate: Boolean(res?.hasUpdate),
        latestVersion: res?.latestVersion || '',
        downloadUrl: res?.downloadUrl || '',
        progress: 0,
        message: res?.hasUpdate
          ? `Update v${res.latestVersion} ready`
          : res?.ok
            ? `Up to date (v${res.currentVersion})`
            : res?.message || 'Unable to check updates',
      });
    } else {
      setUpdateInfo({
        checking: false,
        hasUpdate: false,
        message: 'Running latest web build',
      });
    }
  }, []);

  const handleInstallUpdate = async () => {
    if (!updateInfo?.downloadUrl || !window.klipcutDesktop?.installUpdate) return;
    const unsub = window.klipcutDesktop.onUpdateProgress?.((pct) => {
      setUpdateInfo((prev) => ({ ...(prev || {}), progress: pct, message: `Downloading ${pct}%` }));
    });
    try {
      setUpdateInfo((prev) => ({ ...(prev || {}), downloading: true, progress: 0 }));
      await window.klipcutDesktop.installUpdate(updateInfo.downloadUrl);
    } catch (err) {
      setUpdateInfo((prev) => ({ ...(prev || {}), downloading: false, message: err.message }));
    } finally {
      unsub?.();
    }
  };

  useEffect(() => {
    if (window.klipcutDesktop?.isElectron) {
      handleCheckUpdate();
    }
  }, [handleCheckUpdate]);

  // Video source state
  const [videoFile, setVideoFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [videoDuration, setVideoDuration] = useState(DEMO_DURATION);
  const [videoName, setVideoName] = useState('No video loaded');

  // Playback & Live Audio state
  const videoRef = useRef(null);
  const demoCanvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const bgmInputRef = useRef(null);
  const bgmAudioRef = useRef(null);
  const fontInputRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [bgmUrl, setBgmUrl] = useState('');
  const [bgmName, setBgmName] = useState('');
  const [bgmVolume, setBgmVolume] = useState(0.25);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);

  // Viral clips & AI state
  const [clips, setClips] = useState([]);
  const [selectedClipId, setSelectedClipId] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState('');

  // Inspector & Edit state
  const [inspectorTab, setInspectorTab] = useState('subtitles');
  const [selectedStyleId, setSelectedStyleId] = useState(SUBTITLE_STYLES[0].id);
  const [fontSizeScale, setFontSizeScale] = useState(1);
  const [posYPercent, setPosYPercent] = useState(76);
  const [maxWordsPerLine, setMaxWordsPerLine] = useState(4);
  const [textCase, setTextCase] = useState('inherit');
  const [customActiveColor, setCustomActiveColor] = useState('');
  const [customFonts, setCustomFonts] = useState([]);
  const [customFontOverride, setCustomFontOverride] = useState('');

  const [aspectRatio, setAspectRatio] = useState('9:16');
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [blurBg, setBlurBg] = useState(true);
  const [filterId, setFilterId] = useState('none');

  // Export state
  const [exportFormat, setExportFormat] = useState('mp4'); // 'mp4' | 'webm'
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportMessage, setExportMessage] = useState('');

  // Lenis smooth scroll
  useEffect(() => {
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    let rafId;
    const raf = (time) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) || null,
    [clips, selectedClipId]
  );

  const activeStyle = useMemo(() => {
    const base = SUBTITLE_STYLES.find((s) => s.id === selectedStyleId) || SUBTITLE_STYLES[0];
    return customFontOverride ? { ...base, fontFamily: `"${customFontOverride}", sans-serif` } : base;
  }, [selectedStyleId, customFontOverride]);

  const activeFilter = useMemo(
    () => COLOR_FILTERS.find((f) => f.id === filterId) || COLOR_FILTERS[0],
    [filterId]
  );

  const configuredKeysCount = useMemo(
    () => Object.values(apiConfig.keys).filter((k) => k && k.trim()).length,
    [apiConfig.keys]
  );

  // Sync live audio volume & BGM preview
  useEffect(() => {
    demoAudio.setVolume(volume, isMuted);
    if (videoRef.current) {
      videoRef.current.volume = volume;
      videoRef.current.muted = isMuted;
    }
    if (bgmAudioRef.current) {
      bgmAudioRef.current.volume = isMuted ? 0 : bgmVolume;
    }
  }, [volume, isMuted, bgmVolume]);

  useEffect(() => {
    const bgm = bgmAudioRef.current;
    if (!bgm || !bgmUrl) return;
    if (isPlaying) {
      bgm.volume = isMuted ? 0 : bgmVolume;
      bgm.play().catch(() => {});
    } else {
      bgm.pause();
    }
  }, [isPlaying, bgmUrl]);

  const drawDemoFrame = useCallback((t) => {
    const canvas = demoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    const chapter = t < 15 ? 0 : t < 30 ? 1 : 2;
    const palettes = [
      { bg1: '#090d1a', bg2: '#173FAD', label: 'CHAPTER 01 · THE 3-SECOND HOOK' },
      { bg1: '#14090d', bg2: '#991B1B', label: 'CHAPTER 02 · RETENTION MECHANICS' },
      { bg1: '#071412', bg2: '#0F766E', label: 'CHAPTER 03 · AUDIO-FIRST EDITING' },
    ];
    const pal = palettes[chapter];

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#050507');
    grad.addColorStop(1, pal.bg1);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    const barCount = 36;
    const barW = 14;
    const gap = 10;
    const startX = (w - barCount * (barW + gap)) / 2;
    for (let i = 0; i < barCount; i++) {
      const amp = 0.25 + 0.75 * Math.abs(Math.sin(t * 4.2 + i * 0.45) * Math.cos(t * 1.7 - i * 0.2));
      const bh = 30 + amp * 190;
      ctx.fillStyle = i % 3 === 0 ? pal.bg2 : 'rgba(236, 236, 234, 0.78)';
      ctx.beginPath();
      ctx.roundRect(startX + i * (barW + gap), h * 0.48 - bh / 2, barW, bh, 6);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(48, 44, 420, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#ececea';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(pal.label, 66, 70);

    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(`TC ${t.toFixed(2)}s / ${DEMO_DURATION}.00s`, 48, h - 42);
  }, []);

  useEffect(() => {
    if (!isDemoMode || activeTab !== 'studio') return;
    const id = requestAnimationFrame(() => drawDemoFrame(currentTime));
    return () => cancelAnimationFrame(id);
  }, [isDemoMode, activeTab, currentTime, drawDemoFrame]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code !== 'Space' || activeTab !== 'studio' || !videoFile) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      e.preventDefault();
      setIsPlaying((p) => !p);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, videoFile]);

  // Playback loop (with live audio for both Demo & Real Video)
  useEffect(() => {
    if (!isPlaying) {
      demoAudio.stop();
      return;
    }

    if (isDemoMode) {
      demoAudio.start(() => (currentTime < 15 ? 0 : currentTime < 30 ? 1 : 2));
      let last = performance.now();
      let rafId;
      const tick = (now) => {
        const dt = ((now - last) / 1000) * playbackRate;
        last = now;
        setCurrentTime((prev) => {
          const next = prev + dt;
          const endBound = selectedClip ? selectedClip.end : videoDuration;
          const startBound = selectedClip ? selectedClip.start : 0;
          if (next >= endBound) return startBound;
          return next;
        });
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return () => {
        cancelAnimationFrame(rafId);
        demoAudio.stop();
      };
    }

    const vid = videoRef.current;
    if (!vid) return;
    vid.playbackRate = playbackRate;
    vid.volume = volume;
    vid.muted = isMuted;
    vid.play().catch(() => setIsPlaying(false));

    const onTimeUpdate = () => {
      const t = vid.currentTime;
      setCurrentTime(t);
      if (selectedClip && t >= selectedClip.end) {
        vid.currentTime = selectedClip.start;
      }
    };
    vid.addEventListener('timeupdate', onTimeUpdate);
    return () => {
      vid.removeEventListener('timeupdate', onTimeUpdate);
    };
  }, [isPlaying, isDemoMode, playbackRate, selectedClip, videoDuration]);

  const trackTelemetry = (payload) => {
    if (!authToken) return;
    fetch('/api/telemetry/track', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    }).catch(() => {});
  };

  const handleFileSelected = (file) => {
    if (!file) return;
    if (videoUrl && videoUrl.startsWith('blob:')) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(file);
    setIsDemoMode(false);
    setVideoFile(file);
    setVideoUrl(url);
    setVideoName(file.name);
    setClips([]);
    setSelectedClipId(null);
    setCurrentTime(0);
    setIsPlaying(false);
    setAnalysisStatus('Video loaded. Click "Detect Viral Clips (AI)" to extract viral moments.');
  };

  const handleYouTubeImported = async ({ mediaUrl, title, duration, isLive }) => {
    if (videoUrl && videoUrl.startsWith('blob:')) URL.revokeObjectURL(videoUrl);
    setIsDemoMode(false);
    setVideoUrl(mediaUrl);
    setVideoDuration(duration || 30);
    setVideoName(`${title}${isLive ? ' (Live Capture)' : ' (YouTube)'}`);
    setCurrentTime(0);
    setIsPlaying(false);
    // Fetch blob for AI audio analysis
    try {
      const res = await fetch(mediaUrl);
      const blob = await res.blob();
      setVideoFile(new File([blob], `${title}.mp4`, { type: 'video/mp4' }));
    } catch {
      setVideoFile(new File([new Uint8Array(1024)], `${title}.mp4`, { type: 'video/mp4' }));
    }
    setAnalysisStatus('YouTube video imported. Click "Detect Viral Clips (AI)" to clip viral moments.');
  };

  const handleLoadDemo = async () => {
    if (videoUrl && videoUrl.startsWith('blob:')) URL.revokeObjectURL(videoUrl);
    setVideoUrl('');
    setVideoFile(new File([new Uint8Array(1024)], 'podcast-keynote-demo.mp4', { type: 'video/mp4' }));
    setIsDemoMode(true);
    setVideoDuration(DEMO_DURATION);
    setVideoName('podcast-keynote-demo.mp4 (Demo)');
    setCurrentTime(0);
    setIsPlaying(false);

    setIsAnalyzing(true);
    setAnalysisStatus('Scanning demo timeline for viral hooks...');
    const detected = await analyzeVideoForViralClips({
      file: new File([new Uint8Array(1024)], 'demo.mp4'),
      duration: DEMO_DURATION,
      provider: apiConfig.activeProvider,
      apiKey: apiConfig.keys[apiConfig.activeProvider],
      model: apiConfig.models[apiConfig.activeProvider],
      isDemo: true,
      onProgress: setAnalysisStatus,
    });
    setClips(detected);
    trackTelemetry({ addClips: detected.length });
    if (detected[0]) {
      setSelectedClipId(detected[0].id);
      setCurrentTime(detected[0].start);
    }
    setIsAnalyzing(false);
    setAnalysisStatus(`Found ${detected.length} viral clips ready to edit.`);
  };

  const handleDetectViralClips = async () => {
    if (!videoFile) return;
    setIsAnalyzing(true);
    const activeKey = apiConfig.keys[apiConfig.activeProvider];
    const detected = await analyzeVideoForViralClips({
      file: videoFile,
      duration: videoDuration,
      provider: apiConfig.activeProvider,
      apiKey: activeKey,
      model: apiConfig.models[apiConfig.activeProvider],
      isDemo: isDemoMode,
      onProgress: setAnalysisStatus,
    });
    setClips(detected);
    trackTelemetry({ addClips: detected.length });
    if (detected[0]) {
      setSelectedClipId(detected[0].id);
      setCurrentTime(detected[0].start);
      if (!isDemoMode && videoRef.current) {
        videoRef.current.currentTime = detected[0].start;
      }
    }
    setIsAnalyzing(false);
    setAnalysisStatus(
      activeKey?.trim()
        ? `AI (${apiConfig.activeProvider}) selected ${detected.length} viral moments.`
        : `Local energy scan found ${detected.length} peak clips. Add an API key for full AI transcription.`
    );
  };

  const handleAddManualClip = () => {
    const start = Math.max(0, Number(currentTime.toFixed(1)));
    const end = Math.min(videoDuration, Number((start + 15).toFixed(1)));
    const newClip = {
      id: `clip-custom-${Date.now()}`,
      title: `Custom Clip #${clips.length + 1}`,
      start,
      end: Math.max(start + 2, end),
      viralScore: 85,
      hookReason: 'Manual selection from timeline playhead.',
      source: 'manual',
      captions: buildWordTimedCaptions(
        [{ start, end: Math.min(end, start + 4), text: 'Edit this caption in the panel' }],
        start,
        Math.max(start + 2, end)
      ),
    };
    setClips((prev) => [...prev, newClip]);
    setSelectedClipId(newClip.id);
    trackTelemetry({ addClips: 1 });
  };

  const updateSelectedClip = (patch) => {
    if (!selectedClip) return;
    setClips((prev) => prev.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c)));
  };

  const handleUpdateCaption = (capId, patch) => {
    if (!selectedClip) return;
    const updatedCaps = selectedClip.captions.map((cap) => {
      if (cap.id !== capId) return cap;
      const nextStart = patch.start !== undefined ? Number(patch.start) : cap.start;
      const nextEnd = patch.end !== undefined ? Number(patch.end) : cap.end;
      const nextText = patch.text !== undefined ? patch.text : cap.text;
      const rebuilt = buildWordTimedCaptions(
        [{ start: nextStart, end: Math.max(nextStart + 0.4, nextEnd), text: nextText }],
        nextStart,
        Math.max(nextStart + 0.4, nextEnd)
      );
      return rebuilt[0] ? { ...rebuilt[0], id: cap.id } : { ...cap, ...patch };
    });
    updateSelectedClip({ captions: updatedCaps });
  };

  const handleAddCaptionLine = () => {
    if (!selectedClip) return;
    const start = Number(currentTime.toFixed(1));
    const end = Math.min(selectedClip.end, Number((start + 2.5).toFixed(1)));
    const rebuilt = buildWordTimedCaptions(
      [{ start, end: Math.max(start + 0.8, end), text: 'New subtitle line' }],
      selectedClip.start,
      selectedClip.end
    );
    if (rebuilt[0]) {
      updateSelectedClip({ captions: [...selectedClip.captions, rebuilt[0]] });
    }
  };

  const handleDeleteCaptionLine = (capId) => {
    if (!selectedClip) return;
    updateSelectedClip({
      captions: selectedClip.captions.filter((c) => c.id !== capId),
    });
  };

  const handleSeek = (t) => {
    const clamped = Math.max(0, Math.min(videoDuration, t));
    setCurrentTime(clamped);
    if (!isDemoMode && videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
  };

  const togglePlay = () => {
    if (!videoFile) return;
    if (isPlaying) {
      setIsPlaying(false);
      if (!isDemoMode && videoRef.current) videoRef.current.pause();
    } else {
      if (selectedClip && (currentTime < selectedClip.start || currentTime >= selectedClip.end)) {
        handleSeek(selectedClip.start);
      }
      setIsPlaying(true);
    }
  };

  const renderClipBlob = async (clipToRender, format = exportFormat) => {
    if (!clipToRender || !videoFile) throw new Error('No clip selected');
    setIsPlaying(false);
    if (!isDemoMode && videoRef.current) videoRef.current.pause();

    const sourceEl = isDemoMode ? demoCanvasRef.current : videoRef.current;
    const webmBlob = await exportClipToVideo({
      sourceElement: sourceEl,
      isDemoCanvas: isDemoMode,
      drawDemoFrame,
      clipStart: clipToRender.start,
      clipEnd: clipToRender.end,
      aspectRatio,
      zoom,
      panX,
      panY,
      blurBg,
      filterCss: activeFilter.css,
      captions: clipToRender.captions,
      subtitleStyle: {
        ...activeStyle,
        activeColor: customActiveColor || activeStyle.activeColor,
      },
      fontSizeScale,
      posYPercent,
      textCase,
      maxWordsPerLine,
      playbackRate,
      bgmUrl,
      bgmVolume,
      onProgress: setExportProgress,
    });

    let finalBlob = webmBlob;
    let ext = 'webm';
    if (format === 'mp4') {
      try {
        setExportMessage(`Converting "${clipToRender.title}" to H.264 MP4...`);
        finalBlob = await convertWebmToMp4(webmBlob);
        ext = 'mp4';
      } catch {
        ext = 'webm';
      }
    }

    trackTelemetry({ addExports: 1 });
    const safeTitle = clipToRender.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return { blob: finalBlob, filename: `${safeTitle}-${aspectRatio.replace(':', 'x')}.${ext}` };
  };

  const renderActiveClipBlob = async (format = exportFormat) => {
    return renderClipBlob(selectedClip, format);
  };

  const handleExportAllClips = async () => {
    if (!clips.length || !videoFile) return;
    setIsExporting(true);
    setExportProgress(0);
    try {
      for (let i = 0; i < clips.length; i++) {
        setExportMessage(`Batch exporting clip ${i + 1} of ${clips.length}: "${clips[i].title}"...`);
        const { blob, filename } = await renderClipBlob(clips[i], exportFormat);
        triggerDownload(blob, filename);
      }
      setExportMessage(`Batch export complete: ${clips.length} clips downloaded.`);
    } catch (err) {
      setExportMessage(`Batch export failed: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCustomFontUpload = async (file) => {
    if (!file) return;
    try {
      const fontName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
      const buf = await file.arrayBuffer();
      const face = new FontFace(fontName, buf);
      await face.load();
      document.fonts.add(face);
      setCustomFonts((prev) => (prev.includes(fontName) ? prev : [...prev, fontName]));
      setCustomFontOverride(fontName);
    } catch {
      // Ignore invalid font file
    }
  };

  const handleBgmUpload = (file) => {
    if (!file) return;
    if (bgmUrl) URL.revokeObjectURL(bgmUrl);
    setBgmUrl(URL.createObjectURL(file));
    setBgmName(file.name);
  };

  const handleExportVideo = async () => {
    if (!selectedClip || !videoFile) return;
    setIsExporting(true);
    setExportProgress(0);
    setExportMessage('Rendering cropped frames & burning subtitles...');
    try {
      const { blob, filename } = await renderActiveClipBlob();
      triggerDownload(blob, filename);
      setExportMessage('Export complete. Video downloaded.');
    } catch (err) {
      setExportMessage(`Export failed: ${err.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem('klipcut_auth_token');
    setAuthToken('');
    setAuthUser(null);
  };

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      trackTelemetry({ installed: true });
      setInstallPrompt(null);
    }
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050505] text-[#9a9a96]">
        <Loader2 className="h-6 w-6 animate-spin text-[#4d7cff]" />
      </div>
    );
  }

  if (!authUser) {
    return (
      <AuthScreen
        onAuthenticated={(user, token) => {
          setAuthUser(user);
          setAuthToken(token);
        }}
      />
    );
  }

  const previewAspectClass =
    aspectRatio === '9:16'
      ? 'aspect-[9/16] w-[260px] sm:w-[290px]'
      : aspectRatio === '1:1'
        ? 'aspect-square w-[310px] sm:w-[340px]'
        : aspectRatio === '4:5'
          ? 'aspect-[4/5] w-[280px] sm:w-[310px]'
          : 'aspect-video w-full max-w-[480px]';

  const dockItems = [
    { id: 'studio', label: 'Studio', icon: Scissors },
    { id: 'subtitles', label: 'Subtitles', icon: Type, badge: SUBTITLE_STYLES.length },
    { id: 'storage', label: 'Storage', icon: HardDrive },
    { id: 'schedule', label: 'Schedule', icon: CalendarClock },
    {
      id: 'apikeys',
      label: 'API Keys',
      icon: KeyRound,
      badge: configuredKeysCount > 0 ? `${configuredKeysCount}` : undefined,
    },
    ...(authUser.role === 'admin' ? [{ id: 'admin', label: 'Admin', icon: ShieldCheck }] : []),
  ];

  return (
    <div className="relative min-h-screen bg-[#050505] text-[#ececea]">
      {bgmUrl && <audio ref={bgmAudioRef} src={bgmUrl} loop className="hidden" />}
      {showIntro && <IntroOverlay onComplete={() => setShowIntro(false)} />}
      <GridBackdrop />

      <YouTubeImportModal
        open={ytModalOpen}
        onClose={() => setYtModalOpen(false)}
        onVideoImported={handleYouTubeImported}
      />

      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#050505]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 lg:flex-nowrap lg:px-6">
          <div className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#173FAD] text-white">
              <Scissors className="h-4 w-4 stroke-[1.8]" />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight text-[#ececea]">
                KlipCut Studio
              </span>
              <p className="max-w-[140px] truncate text-[11px] text-[#7e7e7a]">
                {videoName}
              </p>
            </div>
          </div>

          <GlassDock items={dockItems} activeId={activeTab} onSelect={setActiveTab} />

          <div className="flex shrink-0 items-center gap-2">
            {updateInfo?.hasUpdate ? (
              <button
                type="button"
                onClick={handleInstallUpdate}
                disabled={updateInfo.downloading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${updateInfo.downloading ? 'animate-spin' : ''}`} />
                {updateInfo.downloading
                  ? `Updating ${updateInfo.progress || 0}%`
                  : `Update v${updateInfo.latestVersion}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCheckUpdate}
                title={updateInfo?.message || 'Check for app updates'}
                className="hidden items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0b0b0d] px-2.5 py-2 text-xs text-[#b4b4b0] hover:text-white xl:inline-flex"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${updateInfo?.checking ? 'animate-spin text-[#4d7cff]' : ''}`} />
                <span>{updateInfo?.message ? updateInfo.message : 'Updates'}</span>
              </button>
            )}

            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallApp}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#4d7cff]/40 bg-[#173FAD]/20 px-3 py-2 text-xs font-medium text-[#93c5fd] hover:bg-[#173FAD]/35"
              >
                <MonitorDown className="h-3.5 w-3.5" />
                Install App
              </button>
            )}

            <MagnetButton
              onClick={() => {
                setActiveTab('studio');
                setInspectorTab('export');
              }}
              disabled={!selectedClip}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#ececea] px-3.5 py-2 text-xs font-semibold text-[#050505] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </MagnetButton>

            <button
              type="button"
              onClick={handleSignOut}
              title={`Sign out (${authUser.email})`}
              className="rounded-xl border border-white/[0.1] bg-[#0b0b0d] p-2 text-[#9a9a96] hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {activeTab === 'apikeys' && (
          <ApiKeysPanel apiConfig={apiConfig} onUpdateConfig={updateApiConfig} />
        )}

        {activeTab === 'subtitles' && (
          <SubtitleGallery
            selectedStyleId={selectedStyleId}
            onSelectStyle={setSelectedStyleId}
            onGoToEditor={() => {
              setActiveTab('studio');
              setInspectorTab('subtitles');
            }}
          />
        )}

        {activeTab === 'storage' && (
          <StoragePanel
            cloudConfig={cloudConfig}
            onUpdateCloudConfig={updateCloudConfig}
            onRenderActiveClipBlob={renderActiveClipBlob}
            selectedClip={selectedClip}
          />
        )}

        {activeTab === 'schedule' && (
          <PublishSchedulePanel
            authToken={authToken}
            cloudConfig={cloudConfig}
            onUpdateCloudConfig={updateCloudConfig}
            selectedClip={selectedClip}
            onRenderActiveClipBlob={renderActiveClipBlob}
          />
        )}

        {activeTab === 'admin' && authUser.role === 'admin' && (
          <AdminPanel authToken={authToken} />
        )}

        {activeTab === 'studio' && (
          <div className="space-y-5">
            {/* Upload / YouTube Cookie Import / AI Action Bar */}
            <SpotlightCard className="p-4">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  />
                  <MagnetButton
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#173FAD] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1e4fd1]"
                  >
                    <Upload className="h-4 w-4" />
                    Upload Video
                  </MagnetButton>

                  <button
                    type="button"
                    onClick={() => setYtModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-200 transition-colors hover:bg-red-500/20"
                  >
                    <Tv className="h-4 w-4 text-red-400" />
                    YouTube / Live (Cookies)
                  </button>

                  <button
                    type="button"
                    onClick={handleLoadDemo}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#111114] px-3.5 py-2.5 text-xs font-medium text-[#ececea] transition-colors hover:bg-white/[0.08]"
                  >
                    <Film className="h-4 w-4 text-[#4d7cff]" />
                    Load Demo Video
                  </button>

                  {videoFile && (
                    <MagnetButton
                      onClick={handleDetectViralClips}
                      disabled={isAnalyzing}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#4d7cff]/40 bg-[#4d7cff]/15 px-4 py-2.5 text-xs font-semibold text-[#ececea] transition-colors hover:bg-[#4d7cff]/25 disabled:opacity-50"
                    >
                      {isAnalyzing ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#4d7cff]" />
                      ) : (
                        <Sparkles className="h-4 w-4 text-[#4d7cff]" />
                      )}
                      {isAnalyzing ? 'Analyzing...' : 'Detect Viral Clips (AI)'}
                    </MagnetButton>
                  )}
                </div>

                {analysisStatus && (
                  <p className="text-xs text-[#9a9a96]">{analysisStatus}</p>
                )}
              </div>
            </SpotlightCard>

            {/* Main 3-Column Studio Grid */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left Column: AI Viral Moments */}
              <div className="space-y-3 lg:col-span-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9a9a96]">
                    Viral Moments ({clips.length})
                  </h2>
                  {videoFile && (
                    <button
                      type="button"
                      onClick={handleAddManualClip}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/[0.1] bg-[#0b0b0d] px-2 py-1 text-[11px] text-[#b4b4b0] hover:text-white"
                    >
                      <Plus className="h-3 w-3" />
                      Add Clip
                    </button>
                  )}
                </div>

                <div className="max-h-[600px] space-y-2.5 overflow-y-auto pr-1">
                  {clips.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#0b0b0d]/60 p-6 text-center">
                      <p className="text-xs font-medium text-[#b4b4b0]">
                        No clips detected yet
                      </p>
                      <p className="mt-1 text-[11px] text-[#7e7e7a]">
                        Upload a video, import via YouTube Cookies, or load the demo video, then run AI viral detection.
                      </p>
                    </div>
                  ) : (
                    clips.map((clip, idx) => {
                      const active = clip.id === selectedClipId;
                      return (
                        <SpotlightCard
                          key={clip.id}
                          onClick={() => {
                            setSelectedClipId(clip.id);
                            handleSeek(clip.start);
                          }}
                          className={`cursor-pointer p-3.5 transition-all ${
                            active
                              ? 'border-[#4d7cff] bg-[#0f1322]'
                              : 'hover:border-white/[0.18]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-[#ececea]">
                              {idx + 1}. {clip.title}
                            </span>
                            <span className="shrink-0 rounded-md bg-[#173FAD]/30 px-2 py-0.5 font-mono-tech text-[11px] font-semibold text-[#93c5fd]">
                              {clip.viralScore}/100
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] leading-relaxed text-[#9a9a96]">
                            {clip.hookReason}
                          </p>
                          <div className="mt-2.5 flex items-center justify-between font-mono-tech text-[11px] text-[#7e7e7a]">
                            <span>
                              {formatTime(clip.start)} - {formatTime(clip.end)}
                            </span>
                            <span>{(clip.end - clip.start).toFixed(1)}s</span>
                          </div>
                        </SpotlightCard>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Center Column: Preview Stage & Trimmer */}
              <div className="space-y-4 lg:col-span-5">
                <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0b0b0d] p-5">
                  <div
                    className={`relative flex items-center justify-center overflow-hidden rounded-xl border border-white/[0.1] bg-[#050505] transition-all duration-300 ${previewAspectClass}`}
                  >
                    {!videoFile ? (
                      <div className="flex flex-col items-center gap-3 p-6 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.05] text-[#7e7e7a]">
                          <Film className="h-6 w-6" />
                        </div>
                        <p className="text-xs text-[#9a9a96]">
                          Load a video or YouTube stream to preview short-form crop and subtitles
                        </p>
                      </div>
                    ) : (
                      <>
                        {blurBg && !isDemoMode && videoUrl && (
                          <video
                            src={videoUrl}
                            muted
                            playsInline
                            ref={(el) => {
                              if (el && videoRef.current) {
                                if (Math.abs(el.currentTime - currentTime) > 0.35) {
                                  el.currentTime = currentTime;
                                }
                              }
                            }}
                            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-xl"
                          />
                        )}

                        {isDemoMode ? (
                          <canvas
                            ref={demoCanvasRef}
                            width={1280}
                            height={720}
                            className="h-full w-full object-contain transition-transform duration-150"
                            style={{
                              filter: activeFilter.css,
                              transform: `scale(${zoom}) translate(${panX}%, ${panY}%)`,
                            }}
                          />
                        ) : (
                          <video
                            ref={videoRef}
                            src={videoUrl}
                            muted={isMuted}
                            playsInline
                            onLoadedMetadata={(e) => {
                              const d = e.currentTarget.duration || 30;
                              setVideoDuration(d);
                            }}
                            className={`h-full w-full transition-transform duration-150 ${
                              blurBg ? 'object-contain' : 'object-cover'
                            }`}
                            style={{
                              filter: activeFilter.css,
                              transform: `scale(${zoom}) translate(${panX}%, ${panY}%)`,
                            }}
                          />
                        )}

                        {selectedClip && (
                          <SubtitleOverlay
                            currentTime={currentTime}
                            captions={selectedClip.captions}
                            style={activeStyle}
                            fontSizeScale={fontSizeScale}
                            posYPercent={posYPercent}
                            textCase={textCase}
                            maxWordsPerLine={maxWordsPerLine}
                            customActiveColor={customActiveColor}
                          />
                        )}
                      </>
                    )}
                  </div>

                  {/* Transport & Live Audio Controls */}
                  <div className="mt-4 w-full space-y-3 border-t border-white/[0.08] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={togglePlay}
                          disabled={!videoFile}
                          aria-label={isPlaying ? 'Pause' : 'Play'}
                          title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#173FAD] text-white transition-colors hover:bg-[#1e4fd1] disabled:opacity-40"
                        >
                          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsMuted((m) => !m)}
                          disabled={!videoFile}
                          aria-label={isMuted ? 'Unmute' : 'Mute'}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-[#111114] text-[#b4b4b0] hover:text-white disabled:opacity-40"
                        >
                          {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={isMuted ? 0 : volume}
                          disabled={!videoFile}
                          aria-label="Audio volume"
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setVolume(v);
                            if (v > 0 && isMuted) setIsMuted(false);
                          }}
                          className="w-16"
                        />
                        <select
                          value={playbackRate}
                          onChange={(e) => setPlaybackRate(Number(e.target.value))}
                          className="rounded-xl border border-white/[0.1] bg-[#111114] px-2 py-1.5 font-mono-tech text-xs text-[#ececea]"
                        >
                          <option value={0.75}>0.75x</option>
                          <option value={1}>1.0x</option>
                          <option value={1.25}>1.25x</option>
                          <option value={1.5}>1.5x</option>
                        </select>
                      </div>

                      <div className="font-mono-tech text-xs text-[#b4b4b0]">
                        {formatTime(currentTime)} / {formatTime(videoDuration)}
                      </div>
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={videoDuration || 1}
                      step={0.1}
                      value={currentTime}
                      disabled={!videoFile}
                      onChange={(e) => handleSeek(Number(e.target.value))}
                      className="w-full"
                    />

                    {selectedClip && (
                      <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.06] bg-[#050505] p-3">
                        <div>
                          <div className="mb-1 flex justify-between text-[11px] text-[#9a9a96]">
                            <span>Trim Start</span>
                            <span className="font-mono-tech text-[#ececea]">
                              {selectedClip.start.toFixed(1)}s
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={Math.max(0, selectedClip.end - 1)}
                            step={0.1}
                            value={selectedClip.start}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              updateSelectedClip({ start: val });
                              handleSeek(val);
                            }}
                            className="w-full"
                          />
                        </div>
                        <div>
                          <div className="mb-1 flex justify-between text-[11px] text-[#9a9a96]">
                            <span>Trim End</span>
                            <span className="font-mono-tech text-[#ececea]">
                              {selectedClip.end.toFixed(1)}s
                            </span>
                          </div>
                          <input
                            type="range"
                            min={Math.min(videoDuration, selectedClip.start + 1)}
                            max={videoDuration}
                            step={0.1}
                            value={selectedClip.end}
                            onChange={(e) => updateSelectedClip({ end: Number(e.target.value) })}
                            className="w-full"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Inspector (Edit AI Clip / Subtitles / Frame / Export) */}
              <div className="lg:col-span-4">
                <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b0d] p-4">
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#050505] p-1">
                    {[
                      { id: 'subtitles', label: 'Subtitles & Edit', icon: Type },
                      { id: 'frame', label: 'Frame & Look', icon: SlidersHorizontal },
                      { id: 'export', label: 'Export', icon: Download },
                    ].map((t) => {
                      const Icon = t.icon;
                      const active = inspectorTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setInspectorTab(t.id)}
                          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
                            active
                              ? 'bg-[#173FAD] text-white'
                              : 'text-[#9a9a96] hover:text-white'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* TAB 1: SUBTITLES & EDIT AI CLIP */}
                  {inspectorTab === 'subtitles' && (
                    <div className="mt-4 space-y-4">
                      {selectedClip && (
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-[#9a9a96]">
                            Clip Title (Editable)
                          </label>
                          <input
                            type="text"
                            value={selectedClip.title}
                            onChange={(e) => updateSelectedClip({ title: e.target.value })}
                            className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-1.5 text-xs font-medium text-[#ececea] focus:border-[#4d7cff] focus:outline-none"
                          />
                        </div>
                      )}

                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#b4b4b0]">
                          Style Preset ({SUBTITLE_STYLES.length} available)
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('subtitles')}
                          className="text-xs text-[#4d7cff] hover:underline"
                        >
                          Open Style Lab
                        </button>
                      </div>

                      <div className="grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
                        {SUBTITLE_STYLES.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setSelectedStyleId(s.id)}
                            className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                              selectedStyleId === s.id
                                ? 'border-[#4d7cff] bg-[#173FAD]/25 text-white'
                                : 'border-white/[0.07] bg-[#050505] text-[#b4b4b0] hover:border-white/[0.16]'
                            }`}
                          >
                            <span className="truncate">{s.name}</span>
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: s.activeColor }}
                            />
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-3">
                        <div>
                          <div className="mb-1 flex justify-between text-[11px] text-[#9a9a96]">
                            <span>Size</span>
                            <span className="font-mono-tech">{Math.round(fontSizeScale * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0.7}
                            max={1.5}
                            step={0.05}
                            value={fontSizeScale}
                            onChange={(e) => setFontSizeScale(Number(e.target.value))}
                            className="w-full"
                          />
                        </div>
                        <div>
                          <div className="mb-1 flex justify-between text-[11px] text-[#9a9a96]">
                            <span>Position Y</span>
                            <span className="font-mono-tech">{posYPercent}%</span>
                          </div>
                          <input
                            type="range"
                            min={18}
                            max={88}
                            step={1}
                            value={posYPercent}
                            onChange={(e) => setPosYPercent(Number(e.target.value))}
                            className="w-full"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="mb-1 block text-[11px] text-[#9a9a96]">Words/Line</label>
                          <select
                            value={maxWordsPerLine}
                            onChange={(e) => setMaxWordsPerLine(Number(e.target.value))}
                            className="w-full rounded-lg border border-white/[0.1] bg-[#050505] px-2 py-1.5 text-xs text-[#ececea]"
                          >
                            {[1, 2, 3, 4, 5, 6].map((n) => (
                              <option key={n} value={n}>
                                {n === 1 ? '1 word' : `${n} words`}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] text-[#9a9a96]">Case</label>
                          <select
                            value={textCase}
                            onChange={(e) => setTextCase(e.target.value)}
                            className="w-full rounded-lg border border-white/[0.1] bg-[#050505] px-2 py-1.5 text-xs text-[#ececea]"
                          >
                            <option value="inherit">Preset</option>
                            <option value="uppercase">UPPER</option>
                            <option value="lowercase">lower</option>
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] text-[#9a9a96]">Highlight</label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={customActiveColor || activeStyle.activeColor}
                              onChange={(e) => setCustomActiveColor(e.target.value)}
                              className="h-7 w-full cursor-pointer rounded border border-white/25 bg-[#18181c] p-0.5"
                            />
                            {customActiveColor && (
                              <button
                                type="button"
                                title="Reset color"
                                onClick={() => setCustomActiveColor('')}
                                className="text-[#9a9a96] hover:text-white"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Custom Font Upload */}
                      <div className="flex items-center gap-2 border-t border-white/[0.08] pt-3">
                        <input
                          ref={fontInputRef}
                          type="file"
                          accept=".ttf,.otf,.woff,.woff2"
                          className="hidden"
                          onChange={(e) => handleCustomFontUpload(e.target.files?.[0])}
                        />
                        <select
                          value={customFontOverride}
                          onChange={(e) => setCustomFontOverride(e.target.value)}
                          className="flex-1 rounded-lg border border-white/[0.1] bg-[#050505] px-2.5 py-1.5 text-xs text-[#ececea]"
                        >
                          <option value="">Font: Preset Default</option>
                          {customFonts.map((f) => (
                            <option key={f} value={f}>
                              Custom: {f}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => fontInputRef.current?.click()}
                          className="rounded-lg border border-white/[0.12] bg-[#111114] px-2.5 py-1.5 text-xs text-[#ececea] hover:bg-white/[0.08]"
                        >
                          + Upload Font
                        </button>
                      </div>

                      {/* Full Inline AI Caption Editor (Text + Timestamps + Add/Delete) */}
                      {selectedClip && (
                        <div className="border-t border-white/[0.08] pt-3">
                          <div className="mb-2 flex items-center justify-between">
                            <label className="text-xs font-medium text-[#b4b4b0]">
                              Edit AI Captions & Timing
                            </label>
                            <button
                              type="button"
                              onClick={handleAddCaptionLine}
                              className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-[#050505] px-2 py-1 text-[11px] text-[#ececea] hover:bg-white/[0.08]"
                            >
                              <Plus className="h-3 w-3 text-[#4d7cff]" />
                              Add Line
                            </button>
                          </div>
                          <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                            {selectedClip.captions.map((cap) => (
                              <div
                                key={cap.id}
                                className="rounded-xl border border-white/[0.07] bg-[#050505] p-2.5"
                              >
                                <div className="mb-1.5 flex items-center justify-between gap-2 font-mono-tech text-[10px] text-[#7e7e7a]">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleSeek(cap.start)}
                                      className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[#93c5fd] hover:bg-[#173FAD]/40"
                                    >
                                      Seek
                                    </button>
                                    <input
                                      type="number"
                                      step="0.1"
                                      value={cap.start}
                                      onChange={(e) =>
                                        handleUpdateCaption(cap.id, { start: e.target.value })
                                      }
                                      className="w-12 rounded border border-white/[0.08] bg-[#0b0b0d] px-1 py-0.5 text-[#ececea]"
                                    />
                                    <span>to</span>
                                    <input
                                      type="number"
                                      step="0.1"
                                      value={cap.end}
                                      onChange={(e) =>
                                        handleUpdateCaption(cap.id, { end: e.target.value })
                                      }
                                      className="w-12 rounded border border-white/[0.08] bg-[#0b0b0d] px-1 py-0.5 text-[#ececea]"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCaptionLine(cap.id)}
                                    title="Delete caption line"
                                    className="text-[#7e7e7a] hover:text-red-400"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  value={cap.text}
                                  onChange={(e) =>
                                    handleUpdateCaption(cap.id, { text: e.target.value })
                                  }
                                  className="w-full bg-transparent text-xs text-[#ececea] focus:outline-none"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 2: FRAME & LOOK */}
                  {inspectorTab === 'frame' && (
                    <div className="mt-4 space-y-4">
                      <div>
                        <label className="mb-2 block text-xs font-medium text-[#b4b4b0]">
                          Aspect Ratio
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {ASPECT_RATIOS.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => setAspectRatio(r.id)}
                              className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                                aspectRatio === r.id
                                  ? 'border-[#4d7cff] bg-[#173FAD]/25 text-white'
                                  : 'border-white/[0.08] bg-[#050505] text-[#b4b4b0] hover:border-white/[0.16]'
                              }`}
                            >
                              {r.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-3 border-t border-white/[0.08] pt-3">
                        <div>
                          <div className="mb-1 flex justify-between text-xs text-[#9a9a96]">
                            <span>Zoom</span>
                            <span className="font-mono-tech">{zoom.toFixed(2)}x</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={2.4}
                            step={0.05}
                            value={zoom}
                            onChange={(e) => setZoom(Number(e.target.value))}
                            className="w-full"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <div className="mb-1 flex justify-between text-[11px] text-[#9a9a96]">
                              <span>Pan X</span>
                              <span className="font-mono-tech">{panX}%</span>
                            </div>
                            <input
                              type="range"
                              min={-40}
                              max={40}
                              step={1}
                              value={panX}
                              onChange={(e) => setPanX(Number(e.target.value))}
                              className="w-full"
                            />
                          </div>
                          <div>
                            <div className="mb-1 flex justify-between text-[11px] text-[#9a9a96]">
                              <span>Pan Y</span>
                              <span className="font-mono-tech">{panY}%</span>
                            </div>
                            <input
                              type="range"
                              min={-40}
                              max={40}
                              step={1}
                              value={panY}
                              onChange={(e) => setPanY(Number(e.target.value))}
                              className="w-full"
                            />
                          </div>
                        </div>

                        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.08] bg-[#050505] px-3 py-2.5 text-xs">
                          <span className="flex items-center gap-2 text-[#b4b4b0]">
                            <Layers className="h-3.5 w-3.5 text-[#4d7cff]" />
                            Blurred Backdrop Fill
                          </span>
                          <input
                            type="checkbox"
                            checked={blurBg}
                            onChange={(e) => setBlurBg(e.target.checked)}
                            className="h-4 w-4 accent-[#173FAD]"
                          />
                        </label>
                      </div>

                      <div className="border-t border-white/[0.08] pt-3">
                        <label className="mb-2 block text-xs font-medium text-[#b4b4b0]">
                          Color Look
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {COLOR_FILTERS.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setFilterId(f.id)}
                              className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                                filterId === f.id
                                  ? 'border-[#4d7cff] bg-[#173FAD]/25 text-white'
                                  : 'border-white/[0.08] bg-[#050505] text-[#b4b4b0] hover:border-white/[0.16]'
                              }`}
                            >
                              {f.name}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Background Music (BGM) Layer */}
                      <div className="space-y-2.5 border-t border-white/[0.08] pt-3">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b4b4b0]">
                            <Music className="h-3.5 w-3.5 text-[#4d7cff]" />
                            Background Music (BGM)
                          </span>
                          <input
                            ref={bgmInputRef}
                            type="file"
                            accept="audio/*"
                            className="hidden"
                            onChange={(e) => handleBgmUpload(e.target.files?.[0])}
                          />
                          <button
                            type="button"
                            onClick={() => bgmInputRef.current?.click()}
                            className="rounded-lg border border-white/[0.12] bg-[#050505] px-2.5 py-1 text-[11px] text-[#ececea] hover:bg-white/[0.08]"
                          >
                            {bgmName ? 'Change Track' : '+ Add BGM'}
                          </button>
                        </div>
                        {bgmName && (
                          <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#050505] p-2.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="truncate text-[#ececea]">{bgmName}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setBgmUrl('');
                                  setBgmName('');
                                }}
                                className="text-red-400 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-[#9a9a96]">
                              <span>BGM Vol</span>
                              <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.05}
                                value={bgmVolume}
                                onChange={(e) => setBgmVolume(Number(e.target.value))}
                                className="flex-1"
                              />
                              <span className="font-mono-tech">{Math.round(bgmVolume * 100)}%</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 3: EXPORT */}
                  {inspectorTab === 'export' && (
                    <div className="mt-4 space-y-4">
                      <div className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[#050505] p-3.5 text-xs">
                        <div className="flex items-center justify-between text-[#9a9a96]">
                          <span>Format</span>
                          <div className="flex items-center gap-1 rounded-lg bg-[#111114] p-0.5">
                            {['mp4', 'webm'].map((fmt) => (
                              <button
                                key={fmt}
                                type="button"
                                onClick={() => setExportFormat(fmt)}
                                className={`rounded-md px-2 py-0.5 font-mono-tech text-[11px] uppercase transition-colors ${
                                  exportFormat === fmt
                                    ? 'bg-[#173FAD] text-white'
                                    : 'text-[#9a9a96] hover:text-white'
                                }`}
                              >
                                {fmt}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex justify-between text-[#9a9a96]">
                          <span>Aspect Ratio</span>
                          <span className="font-mono-tech text-[#ececea]">{aspectRatio}</span>
                        </div>
                        <div className="flex justify-between text-[#9a9a96]">
                          <span>Subtitle Style</span>
                          <span className="text-[#ececea]">{activeStyle.name}</span>
                        </div>
                        <div className="flex justify-between text-[#9a9a96]">
                          <span>Clip Length</span>
                          <span className="font-mono-tech text-[#ececea]">
                            {selectedClip ? `${(selectedClip.end - selectedClip.start).toFixed(1)}s` : '—'}
                          </span>
                        </div>
                      </div>

                      <MagnetButton
                        onClick={handleExportVideo}
                        disabled={!selectedClip || isExporting}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#173FAD] py-3 text-xs font-semibold text-white transition-colors hover:bg-[#1e4fd1] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {isExporting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                        {isExporting ? `Rendering ${exportProgress}%` : 'Render & Download Active Clip'}
                      </MagnetButton>

                      <button
                        type="button"
                        onClick={handleExportAllClips}
                        disabled={!clips.length || isExporting}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#4d7cff]/40 bg-[#4d7cff]/15 py-2.5 text-xs font-semibold text-[#ececea] transition-colors hover:bg-[#4d7cff]/25 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Package className="h-4 w-4 text-[#4d7cff]" />
                        Batch Export All Clips ({clips.length})
                      </button>

                      {isExporting && (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className="h-full bg-[#4d7cff] transition-all duration-150"
                            style={{ width: `${exportProgress}%` }}
                          />
                        </div>
                      )}

                      {exportMessage && (
                        <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#050505] px-3 py-2 text-xs text-[#b4b4b0]">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{exportMessage}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2 border-t border-white/[0.08] pt-3">
                        <button
                          type="button"
                          disabled={!selectedClip}
                          onClick={() =>
                            selectedClip &&
                            downloadSrt(selectedClip.captions, selectedClip.start)
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#050505] py-2.5 text-xs font-medium text-[#ececea] hover:bg-white/[0.06] disabled:opacity-40"
                        >
                          <FileText className="h-3.5 w-3.5 text-[#4d7cff]" />
                          Download .SRT
                        </button>
                        <button
                          type="button"
                          disabled={!selectedClip}
                          onClick={() =>
                            selectedClip &&
                            downloadVtt(selectedClip.captions, selectedClip.start)
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#050505] py-2.5 text-xs font-medium text-[#ececea] hover:bg-white/[0.06] disabled:opacity-40"
                        >
                          <FileText className="h-3.5 w-3.5 text-[#4d7cff]" />
                          Download .VTT
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;

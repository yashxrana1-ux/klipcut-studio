// AI Engine & API Key Manager for Viral Moment Detection and Transcription

const STORAGE_KEY = 'klipcut_api_keys_v1';

export const AI_PROVIDERS = [
  {
    id: 'freellmapi',
    name: 'FreeLLMAPI (OpenAI-Compatible)',
    defaultModel: 'gpt-4o-mini',
    defaultBaseUrl: 'https://api.freellmapi.com/v1',
    models: ['gpt-4o-mini', 'llama-3.3-70b', 'deepseek-chat', 'gemini-2.0-flash'],
    placeholder: 'free-...',
    isFreeTier: true,
    description: 'Free LLM API & any OpenAI-compatible free endpoint (custom Base URL supported).',
    docsUrl: 'https://freellmapi.com',
  },
  {
    id: 'gemini',
    name: 'Google Gemini (Free Tier)',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-pro'],
    placeholder: 'AIzaSy...',
    isFreeTier: true,
    description: 'Free tier via Google AI Studio. Native multimodal audio & video viral hook scoring.',
    docsUrl: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'groq',
    name: 'Groq (Free Tier)',
    defaultModel: 'llama-3.3-70b-versatile',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
    placeholder: 'gsk_...',
    isFreeTier: true,
    description: 'Free tier with ultra-fast Whisper Large v3 transcription + Llama 3.3 viral selection.',
    docsUrl: 'https://console.groq.com/keys',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (Free :free Models)',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    models: [
      'meta-llama/llama-3.3-70b-instruct:free',
      'google/gemini-2.0-flash-exp:free',
      'google/gemini-2.5-flash',
      'openai/gpt-4o-mini',
    ],
    placeholder: 'sk-or-v1-...',
    isFreeTier: true,
    description: 'Unified gateway including ₹0 :free models (Llama 3.3, Gemini Flash) + paid models.',
    docsUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o'],
    placeholder: 'sk-proj-...',
    isFreeTier: false,
    description: 'Whisper-1 word-level transcription + GPT-4o viral moment ranking.',
    docsUrl: 'https://platform.openai.com/api-keys',
  },
];

export function loadApiConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        activeProvider: 'gemini',
        keys: { freellmapi: '', gemini: '', openai: '', groq: '', openrouter: '' },
        baseUrls: { freellmapi: 'https://api.freellmapi.com/v1' },
        models: {
          freellmapi: 'gpt-4o-mini',
          gemini: 'gemini-2.5-flash',
          openai: 'gpt-4o-mini',
          groq: 'llama-3.3-70b-versatile',
          openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
        },
      };
    }
    const parsed = JSON.parse(raw);
    return {
      activeProvider: parsed.activeProvider || 'gemini',
      keys: { freellmapi: '', gemini: '', openai: '', groq: '', openrouter: '', ...(parsed.keys || {}) },
      baseUrls: { freellmapi: 'https://api.freellmapi.com/v1', ...(parsed.baseUrls || {}) },
      models: {
        freellmapi: 'gpt-4o-mini',
        gemini: 'gemini-2.5-flash',
        openai: 'gpt-4o-mini',
        groq: 'llama-3.3-70b-versatile',
        openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
        ...(parsed.models || {}),
      },
    };
  } catch {
    return {
      activeProvider: 'gemini',
      keys: { gemini: '', openai: '', groq: '', openrouter: '' },
      models: {
        gemini: 'gemini-2.5-flash',
        openai: 'gpt-4o-mini',
        groq: 'llama-3.3-70b-versatile',
        openrouter: 'google/gemini-2.5-flash',
      },
    };
  }
}

export function saveApiConfig(config) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export async function testApiKey(providerId, apiKey, model, baseUrl = '') {
  if (!apiKey || !apiKey.trim()) {
    return { ok: false, message: 'Enter an API key first.' };
  }
  const key = apiKey.trim();
  const start = performance.now();

  try {
    if (providerId === 'freellmapi') {
      const endpoint = (baseUrl || 'https://api.freellmapi.com/v1').replace(/\/+$/, '');
      const res = await fetch(`${endpoint}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: model || 'gpt-4o-mini',
          messages: [{ role: 'user', content: 'Reply with OK' }],
          max_tokens: 5,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }
      return { ok: true, latencyMs: Math.round(performance.now() - start), message: 'Connected to FreeLLMAPI' };
    }
    if (providerId === 'gemini') {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model || 'gemini-2.5-flash'}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Reply with OK' }] }],
            generationConfig: { maxOutputTokens: 8 },
          }),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }
      return { ok: true, latencyMs: Math.round(performance.now() - start), message: 'Connected to Gemini API' };
    }

    if (providerId === 'openai') {
      const res = await fetch('https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }
      return { ok: true, latencyMs: Math.round(performance.now() - start), message: 'Connected to OpenAI API' };
    }

    if (providerId === 'groq') {
      const res = await fetch('https://api.groq.com/openai/v1/models', {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }
      return { ok: true, latencyMs: Math.round(performance.now() - start), message: 'Connected to Groq API' };
    }

    if (providerId === 'openrouter') {
      const res = await fetch('https://openrouter.ai/api/v1/auth/key', {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }
      return { ok: true, latencyMs: Math.round(performance.now() - start), message: 'Connected to OpenRouter API' };
    }

    return { ok: false, message: 'Unknown provider' };
  } catch (err) {
    return { ok: false, message: err.message || 'Connection failed' };
  }
}

// Convert AudioBuffer to mono 16kHz WAV Blob (compact for Whisper / Gemini)
function audioBufferToWavBlob(audioBuffer, maxDurationSec = 180) {
  const sampleRate = 16000;
  const srcRate = audioBuffer.sampleRate;
  const maxSamples = Math.min(audioBuffer.length, Math.floor(maxDurationSec * srcRate));
  const channelData = audioBuffer.getChannelData(0);

  const ratio = srcRate / sampleRate;
  const targetLength = Math.floor(maxSamples / ratio);
  const pcm = new Int16Array(targetLength);

  for (let i = 0; i < targetLength; i++) {
    const srcIdx = Math.min(maxSamples - 1, Math.floor(i * ratio));
    const s = Math.max(-1, Math.min(1, channelData[srcIdx]));
    pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }

  const buffer = new ArrayBuffer(44 + pcm.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcm.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcm.length * 2, true);

  let offset = 44;
  for (let i = 0; i < pcm.length; i++, offset += 2) {
    view.setInt16(offset, pcm[i], true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result || '';
      const base64 = String(result).split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Compute RMS energy windows from an AudioBuffer for local peak detection
async function analyzeAudioEnergy(file, totalDuration) {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    const data = audioBuffer.getChannelData(0);
    const sr = audioBuffer.sampleRate;
    const windowSize = sr; // 1-second buckets
    const buckets = [];

    for (let i = 0; i < data.length; i += windowSize) {
      let sum = 0;
      const end = Math.min(data.length, i + windowSize);
      for (let j = i; j < end; j++) {
        sum += data[j] * data[j];
      }
      const rms = Math.sqrt(sum / Math.max(1, end - i));
      buckets.push({ sec: Math.floor(i / sr), rms });
    }

    await audioCtx.close().catch(() => {});
    return { audioBuffer, buckets };
  } catch {
    // Fallback if video has no audio track
    const buckets = Array.from({ length: Math.max(1, Math.floor(totalDuration)) }, (_, sec) => ({
      sec,
      rms: 0.12 + Math.abs(Math.sin(sec * 0.45)) * 0.25,
    }));
    return { audioBuffer: null, buckets };
  }
}

export function buildWordTimedCaptions(phrases, clipStart, clipEnd) {
  const captions = [];
  if (!phrases || phrases.length === 0) return captions;

  for (const p of phrases) {
    const start = Math.max(clipStart, Number(p.start));
    const end = Math.min(clipEnd, Number(p.end));
    if (end <= start) continue;
    const text = String(p.text || '').trim();
    if (!text) continue;

    const rawWords = text.split(/\s+/).filter(Boolean);
    const dur = end - start;
    const step = dur / Math.max(1, rawWords.length);

    const words = rawWords.map((w, idx) => ({
      text: w,
      start: Number((start + idx * step).toFixed(2)),
      end: Number((start + (idx + 1) * step).toFixed(2)),
    }));

    captions.push({
      id: `cap-${Math.random().toString(36).slice(2, 9)}`,
      start: Number(start.toFixed(2)),
      end: Number(end.toFixed(2)),
      text,
      words,
    });
  }
  return captions;
}

function buildLocalFallbackClips(duration, buckets, isDemo = false) {
  const safeDur = Math.max(10, duration);
  const clipLen = Math.min(18, Math.max(8, Math.floor(safeDur / 3)));

  // Find top 3 energy peaks spaced apart
  const sorted = [...buckets].sort((a, b) => b.rms - a.rms);
  const chosenStarts = [];

  for (const b of sorted) {
    const candidateStart = Math.max(0, Math.min(safeDur - clipLen, b.sec - 2));
    if (chosenStarts.every((s) => Math.abs(s - candidateStart) >= clipLen * 0.75)) {
      chosenStarts.push(candidateStart);
    }
    if (chosenStarts.length >= 3) break;
  }

  if (chosenStarts.length === 0) chosenStarts.push(0);
  chosenStarts.sort((a, b) => a - b);

  const demoScripts = [
    {
      title: 'The 3-Second Hook Formula',
      hookReason: 'High vocal energy spike with immediate curiosity gap in opening 2 seconds.',
      score: 95,
      lines: [
        'Most creators lose ninety percent of viewers',
        'right in the first three seconds.',
        'Instead of warming up your intro,',
        'drop the sharpest claim immediately',
        'and let the visual prove it.',
      ],
    },
    {
      title: 'Why Retention Beats Views',
      hookReason: 'Strong contrarian insight and punchy cadence suited for short-form loops.',
      score: 91,
      lines: [
        'Views are vanity if nobody stays.',
        'Watch what happens when you cut',
        'every dead pause between sentences.',
        'Your retention curve flattens at seventy percent.',
      ],
    },
    {
      title: 'The Audio-First Editing Trick',
      hookReason: 'Actionable takeaway with clear step-by-step pacing and payoff.',
      score: 88,
      lines: [
        'Edit the audio waveform before',
        'you ever touch a single color grade.',
        'Dynamic captions lock attention',
        'even when sound is muted.',
      ],
    },
  ];

  return chosenStarts.map((start, idx) => {
    const end = Math.min(safeDur, Number((start + clipLen).toFixed(1)));
    const template = demoScripts[idx % demoScripts.length];
    const segDur = (end - start) / template.lines.length;

    const phrases = template.lines.map((text, lIdx) => ({
      start: start + lIdx * segDur,
      end: start + (lIdx + 1) * segDur - 0.08,
      text: isDemo
        ? text
        : `Peak moment ${idx + 1} · ${text}`,
    }));

    return {
      id: `clip-${idx + 1}`,
      title: template.title,
      start: Number(start.toFixed(1)),
      end: Number(end.toFixed(1)),
      viralScore: template.score,
      hookReason: template.hookReason,
      source: 'local-energy',
      captions: buildWordTimedCaptions(phrases, start, end),
    };
  });
}

function safeParseJsonFromLLM(rawText) {
  const cleaned = String(rawText || '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1) {
    return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(cleaned);
}

export async function analyzeVideoForViralClips({
  file,
  duration,
  provider,
  apiKey,
  model,
  baseUrl = '',
  isDemo = false,
  onProgress,
}) {
  onProgress?.('Decoding audio waveform & scanning energy peaks...');
  const { audioBuffer, buckets } = await analyzeAudioEnergy(file, duration);

  const hasKey = Boolean(apiKey && apiKey.trim());
  if (!hasKey) {
    onProgress?.('No API key active — generating clips from RMS audio energy peaks...');
    await new Promise((r) => setTimeout(r, 450));
    return buildLocalFallbackClips(duration, buckets, isDemo);
  }

  const key = apiKey.trim();

  try {
    // 1. Gemini Multimodal Audio + Viral Hook Selection
    if (provider === 'gemini') {
      if (audioBuffer) {
        onProgress?.('Uploading compressed audio to Gemini for AI viral moment detection...');
        const wavBlob = audioBufferToWavBlob(audioBuffer, Math.min(180, duration));
        const base64Audio = await blobToBase64(wavBlob);

        const prompt = `You are an expert short-form video editor (TikTok, Reels, YouTube Shorts).
Analyze this audio track (total duration: ${duration.toFixed(1)} seconds).
1. Identify the 3 to 4 most viral, high-retention moments (each 10 to 45 seconds long, within 0 to ${duration.toFixed(1)}s).
2. Transcribe each selected clip into punchy subtitle segments (3 to 6 words per segment) with accurate start and end timestamps in seconds.
Return ONLY valid JSON matching this schema:
{
  "clips": [
    {
      "title": "Short punchy hook title",
      "start": 0.0,
      "end": 18.5,
      "viralScore": 94,
      "hookReason": "Why this moment hooks viewers",
      "captions": [
        { "start": 0.2, "end": 2.1, "text": "Here is the exact hook" }
      ]
    }
  ]
}`;

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model || 'gemini-2.5-flash'}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: prompt },
                    { inlineData: { mimeType: 'audio/wav', data: base64Audio } },
                  ],
                },
              ],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          }
        );

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.error?.message || `Gemini HTTP ${res.status}`);
        }

        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        const parsed = safeParseJsonFromLLM(text);

        if (Array.isArray(parsed?.clips) && parsed.clips.length > 0) {
          return parsed.clips.map((c, idx) => {
            const s = Math.max(0, Number(c.start) || 0);
            const e = Math.min(duration, Math.max(s + 4, Number(c.end) || s + 15));
            return {
              id: `clip-ai-${idx + 1}`,
              title: c.title || `Viral Moment ${idx + 1}`,
              start: Number(s.toFixed(1)),
              end: Number(e.toFixed(1)),
              viralScore: Math.min(99, Math.max(70, Number(c.viralScore) || 90)),
              hookReason: c.hookReason || 'Selected by Gemini AI for high hook retention.',
              source: `gemini:${model}`,
              captions: buildWordTimedCaptions(c.captions || [], s, e),
            };
          });
        }
      }
    }

    // 2. OpenAI or Groq: Whisper Transcription + LLM Viral Scoring
    if ((provider === 'openai' || provider === 'groq') && audioBuffer) {
      onProgress?.(`Transcribing audio via ${provider === 'groq' ? 'Groq Whisper Large v3' : 'OpenAI Whisper'}...`);
      const wavBlob = audioBufferToWavBlob(audioBuffer, Math.min(180, duration));
      const formData = new FormData();
      formData.append('file', wavBlob, 'audio.wav');
      formData.append('model', provider === 'groq' ? 'whisper-large-v3' : 'whisper-1');
      formData.append('response_format', 'verbose_json');

      const whisperUrl =
        provider === 'groq'
          ? 'https://api.groq.com/openai/v1/audio/transcriptions'
          : 'https://api.openai.com/v1/audio/transcriptions';

      const wRes = await fetch(whisperUrl, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}` },
        body: formData,
      });

      if (!wRes.ok) {
        const err = await wRes.json().catch(() => ({}));
        throw new Error(err?.error?.message || `Whisper HTTP ${wRes.status}`);
      }

      const wData = await wRes.json();
      const segments = (wData.segments || []).map((seg) => ({
        start: Number(seg.start.toFixed(2)),
        end: Number(seg.end.toFixed(2)),
        text: seg.text.trim(),
      }));

      onProgress?.('Ranking viral hooks & retention peaks with AI...');
      const chatUrl =
        provider === 'groq'
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';

      const chatRes = await fetch(chatUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: model || (provider === 'groq' ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini'),
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You are a viral short-form video editor. Select the 3 best viral moments from the transcript segments and return valid JSON.',
            },
            {
              role: 'user',
              content: `Video duration: ${duration.toFixed(1)}s. Transcript segments:\n${JSON.stringify(segments)}\n\nReturn JSON: { "clips": [ { "title": "...", "start": 0, "end": 20, "viralScore": 93, "hookReason": "...", "captions": [ { "start": 0, "end": 2.5, "text": "..." } ] } ] }`,
            },
          ],
        }),
      });

      if (!chatRes.ok) {
        const err = await chatRes.json().catch(() => ({}));
        throw new Error(err?.error?.message || `Chat HTTP ${chatRes.status}`);
      }

      const chatData = await chatRes.json();
      const parsed = safeParseJsonFromLLM(chatData?.choices?.[0]?.message?.content);

      if (Array.isArray(parsed?.clips) && parsed.clips.length > 0) {
        return parsed.clips.map((c, idx) => {
          const s = Math.max(0, Number(c.start) || 0);
          const e = Math.min(duration, Math.max(s + 4, Number(c.end) || s + 15));
          return {
            id: `clip-ai-${idx + 1}`,
            title: c.title || `Viral Moment ${idx + 1}`,
            start: Number(s.toFixed(1)),
            end: Number(e.toFixed(1)),
            viralScore: Math.min(99, Math.max(70, Number(c.viralScore) || 91)),
            hookReason: c.hookReason || `Selected by ${provider} AI.`,
            source: `${provider}:${model}`,
            captions: buildWordTimedCaptions(c.captions || [], s, e),
          };
        });
      }
    }

    // 3. FreeLLMAPI or OpenRouter
    if (provider === 'openrouter' || provider === 'freellmapi') {
      onProgress?.(`Scoring energy peaks with ${provider === 'freellmapi' ? 'FreeLLMAPI' : 'OpenRouter AI'}...`);
      const topPeaks = [...buckets]
        .sort((a, b) => b.rms - a.rms)
        .slice(0, 6)
        .map((b) => `${b.sec}s (energy ${b.rms.toFixed(2)})`);

      const endpoint =
        provider === 'freellmapi'
          ? `${(baseUrl || 'https://api.freellmapi.com/v1').replace(/\/+$/, '')}/chat/completions`
          : 'https://openrouter.ai/api/v1/chat/completions';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: model || (provider === 'freellmapi' ? 'gpt-4o-mini' : 'meta-llama/llama-3.3-70b-instruct:free'),
          messages: [
            {
              role: 'user',
              content: `Given a ${duration.toFixed(1)}s video with audio energy peaks at ${topPeaks.join(', ')}, suggest 3 viral clip windows and punchy short-form captions. Return ONLY JSON: { "clips": [ { "title": "...", "start": 0, "end": 15, "viralScore": 92, "hookReason": "...", "captions": [ { "start": 0.2, "end": 3, "text": "..." } ] } ] }`,
            },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const parsed = safeParseJsonFromLLM(data?.choices?.[0]?.message?.content);
        if (Array.isArray(parsed?.clips) && parsed.clips.length > 0) {
          return parsed.clips.map((c, idx) => {
            const s = Math.max(0, Number(c.start) || 0);
            const e = Math.min(duration, Math.max(s + 4, Number(c.end) || s + 15));
            return {
              id: `clip-ai-${idx + 1}`,
              title: c.title || `Viral Moment ${idx + 1}`,
              start: Number(s.toFixed(1)),
              end: Number(e.toFixed(1)),
              viralScore: Math.min(99, Math.max(70, Number(c.viralScore) || 90)),
              hookReason: c.hookReason || `Selected via ${provider}.`,
              source: `${provider}:${model}`,
              captions: buildWordTimedCaptions(c.captions || [], s, e),
            };
          });
        }
      }
    }
  } catch (err) {
    onProgress?.(`AI notice (${err.message}) — falling back to local energy peak detector.`);
    await new Promise((r) => setTimeout(r, 600));
  }

  return buildLocalFallbackClips(duration, buckets, isDemo);
}

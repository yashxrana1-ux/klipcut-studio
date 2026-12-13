import React, { useState, useRef } from 'react';
import { Tv, Cookie, Radio, Loader2, X, CheckCircle2, Upload } from 'lucide-react';
import { MagnetButton } from './ReactBitsUI';

export function YouTubeImportModal({ open, onClose, onVideoImported }) {
  const [url, setUrl] = useState('');
  const [cookiesText, setCookiesText] = useState('');
  const [liveSeconds, setLiveSeconds] = useState(30);
  const [inspecting, setInspecting] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const cookieFileRef = useRef(null);

  if (!open) return null;

  const handleCookieFile = async (file) => {
    if (!file) return;
    const text = await file.text();
    setCookiesText(text);
  };

  const handleInspect = async () => {
    setError('');
    setInspecting(true);
    setInfo(null);
    try {
      const res = await fetch('/api/youtube/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, cookiesText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to inspect YouTube URL');
      setInfo(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setInspecting(false);
    }
  };

  const handleFetch = async () => {
    setError('');
    setFetching(true);
    try {
      const res = await fetch('/api/youtube/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, cookiesText, liveSeconds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch YouTube stream');
      onVideoImported(data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setFetching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-white/[0.1] bg-[#0b0b0d] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600/20 text-red-400">
              <Tv className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#ececea]">
                Import YouTube Video or Live Stream
              </h2>
              <p className="text-xs text-[#9a9a96]">
                Use your YouTube cookies.txt to access private, age-gated, or live streams
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9a9a96] hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#b4b4b0]">
              YouTube Video or Live URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or /live/..."
                className="flex-1 rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 text-xs text-[#ececea] placeholder:text-[#666662] focus:border-[#4d7cff] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleInspect}
                disabled={!url.trim() || inspecting}
                className="rounded-xl border border-white/[0.12] bg-[#111114] px-3.5 py-2 text-xs font-medium text-[#ececea] hover:bg-white/[0.08] disabled:opacity-40"
              >
                {inspecting ? 'Checking...' : 'Inspect'}
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#b4b4b0]">
                <Cookie className="h-3.5 w-3.5 text-[#4d7cff]" />
                YouTube Cookies (Netscape cookies.txt)
              </label>
              <input
                ref={cookieFileRef}
                type="file"
                accept=".txt"
                className="hidden"
                onChange={(e) => handleCookieFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => cookieFileRef.current?.click()}
                className="inline-flex items-center gap-1 text-[11px] text-[#4d7cff] hover:underline"
              >
                <Upload className="h-3 w-3" />
                Load cookies.txt file
              </button>
            </div>
            <textarea
              rows={4}
              value={cookiesText}
              onChange={(e) => setCookiesText(e.target.value)}
              placeholder="# Netscape HTTP Cookie File&#10;.youtube.com	TRUE	/	TRUE	..."
              className="w-full rounded-xl border border-white/[0.1] bg-[#050505] p-3 font-mono-tech text-[11px] text-[#ececea] placeholder:text-[#666662] focus:border-[#4d7cff] focus:outline-none"
            />
          </div>

          {info && (
            <div className="rounded-xl border border-white/[0.08] bg-[#050505] p-3.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#ececea]">{info.title}</p>
                  <p className="mt-0.5 text-[#9a9a96]">{info.channel}</p>
                </div>
                {info.isLive ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-red-500/20 px-2 py-0.5 text-[11px] font-medium text-red-300">
                    <Radio className="h-3 w-3" />
                    Live Stream
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono-tech text-[11px] text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    {Math.round(info.duration)}s
                  </span>
                )}
              </div>

              {info.isLive && (
                <div className="mt-3 flex items-center justify-between border-t border-white/[0.08] pt-3">
                  <span className="text-[#b4b4b0]">Live capture window (seconds)</span>
                  <select
                    value={liveSeconds}
                    onChange={(e) => setLiveSeconds(Number(e.target.value))}
                    className="rounded-lg border border-white/[0.1] bg-[#111114] px-2.5 py-1 text-xs text-[#ececea]"
                  >
                    <option value={15}>15 seconds</option>
                    <option value={30}>30 seconds</option>
                    <option value={60}>60 seconds</option>
                    <option value={90}>90 seconds</option>
                  </select>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/[0.1] bg-[#111114] px-4 py-2 text-xs font-medium text-[#b4b4b0] hover:text-white"
            >
              Cancel
            </button>
            <MagnetButton
              onClick={handleFetch}
              disabled={!url.trim() || fetching}
              className="inline-flex items-center gap-2 rounded-xl bg-[#173FAD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e4fd1] disabled:opacity-40"
            >
              {fetching && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {fetching ? 'Fetching stream...' : 'Fetch & Load into Studio'}
            </MagnetButton>
          </div>
        </div>
      </div>
    </div>
  );
}

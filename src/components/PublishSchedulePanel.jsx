import React, { useState, useEffect } from 'react';
import {
  Tv,
  Camera,
  CalendarClock,
  Send,
  ShieldAlert,
  CheckCircle2,
  Trash2,
  LogOut,
  Loader2,
  BookOpen,
  ChevronDown,
} from 'lucide-react';
import {
  connectYouTubeOAuth,
  connectInstagramOAuth,
  uploadClipToYouTube,
} from '../utils/cloudStorage';
import { SpotlightCard, MagnetButton } from './ReactBitsUI';

export function PublishSchedulePanel({
  authToken,
  cloudConfig,
  onUpdateCloudConfig,
  selectedClip,
  onRenderActiveClipBlob,
}) {
  const [schedules, setSchedules] = useState([]);
  const [platform, setPlatform] = useState('youtube'); // 'youtube' | 'instagram' | 'both'
  const [title, setTitle] = useState(selectedClip?.title || 'Viral Short Clip');
  const [description, setDescription] = useState(selectedClip?.hookReason || '');
  const [hashtags, setHashtags] = useState('#shorts #reels #viral');
  const [visibility, setVisibility] = useState('public');
  const [scheduledAt, setScheduledAt] = useState(() => {
    const d = new Date(Date.now() + 3600 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [busy, setBusy] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [showGuide, setShowGuide] = useState(true);

  useEffect(() => {
    if (selectedClip?.title) setTitle(selectedClip.title);
    if (selectedClip?.hookReason) setDescription(selectedClip.hookReason);
  }, [selectedClip]);

  const loadSchedules = async () => {
    if (!authToken) return;
    const res = await fetch('/api/schedules', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      const data = await res.json();
      setSchedules(data.schedules || []);
    }
  };

  useEffect(() => {
    loadSchedules();
  }, [authToken]);

  const handleConnectYouTube = async () => {
    setBusy('yt');
    setStatusMsg('');
    try {
      const { token, channelName } = await connectYouTubeOAuth(cloudConfig.googleClientId);
      onUpdateCloudConfig({
        ...cloudConfig,
        youtubeToken: token,
        youtubeChannel: channelName,
      });
      setStatusMsg(`YouTube Channel connected with full upload access: ${channelName}`);
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setBusy('');
    }
  };

  const handleConnectInstagram = async () => {
    setBusy('ig');
    setStatusMsg('');
    try {
      const { token, handle } = await connectInstagramOAuth(cloudConfig.metaAppId);
      onUpdateCloudConfig({
        ...cloudConfig,
        instagramToken: token,
        instagramHandle: handle,
      });
      setStatusMsg(`Instagram connected with publish permissions: ${handle}`);
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setBusy('');
    }
  };

  const handleSchedule = async (e) => {
    e.preventDefault();
    setBusy('schedule');
    setStatusMsg('');
    try {
      let mediaPath = '';
      if (selectedClip) {
        try {
          setStatusMsg('Rendering MP4 clip for scheduled upload...');
          const { blob } = await onRenderActiveClipBlob('mp4');
          const upRes = await fetch('/api/media/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'video/mp4' },
            body: blob,
          });
          if (upRes.ok) {
            const upData = await upRes.json();
            mediaPath = upData.mediaPath || '';
          }
        } catch {
          // Allow schedule creation even if no clip rendered
        }
      }

      const res = await fetch('/api/schedules', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          platform,
          clipTitle: selectedClip?.title || title,
          title,
          description,
          hashtags,
          visibility,
          scheduledAt,
          mediaPath,
          oauthToken: platform === 'instagram' ? cloudConfig.instagramToken : cloudConfig.youtubeToken,
          status: 'Scheduled',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to schedule');
      setSchedules((prev) => [data.schedule, ...prev]);
      setStatusMsg(`Scheduled for ${platform.toUpperCase()} at ${new Date(scheduledAt).toLocaleString()}.`);
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setBusy('');
    }
  };

  const handlePublishNow = async () => {
    if (!selectedClip) return setStatusMsg('Select a clip in Studio Editor first.');
    if (platform !== 'instagram' && !cloudConfig.youtubeToken) {
      return setStatusMsg('Connect your YouTube channel with full upload permission first.');
    }
    setBusy('publish');
    setStatusMsg('Rendering clip & uploading...');
    try {
      const { blob } = await onRenderActiveClipBlob();
      if (platform === 'youtube' || platform === 'both') {
        await uploadClipToYouTube({
          token: cloudConfig.youtubeToken,
          blob,
          title,
          description: `${description}\n\n${hashtags}`,
          tags: hashtags.split(/\s+/).map((t) => t.replace('#', '')).filter(Boolean),
          privacyStatus: visibility,
        });
      }
      setStatusMsg('Published directly to your connected channel.');
    } catch (err) {
      setStatusMsg(err.message);
    } finally {
      setBusy('');
    }
  };

  const handleDeleteSchedule = async (id) => {
    await fetch(`/api/schedules/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    setSchedules((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b0d] p-6">
        <h2 className="text-lg font-semibold text-[#ececea]">
          Upload & Schedule to YouTube and Instagram
        </h2>
        <p className="mt-1 text-xs text-[#9a9a96]">
          Connect your YouTube channel and Instagram Business/Creator account via browser OAuth with full upload permissions, then publish or schedule clips.
        </p>
      </div>

      {/* Step-by-Step Instructions for YouTube & Instagram */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b0d] p-5">
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#ececea]">
            <BookOpen className="h-4 w-4 text-[#4d7cff]" />
            How to Connect YouTube Channel & Instagram Account (Full Instructions)
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[#9a9a96] transition-transform ${showGuide ? 'rotate-180' : ''}`}
          />
        </button>

        {showGuide && (
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/[0.06] bg-[#050505] p-4 text-xs text-[#b4b4b0]">
              <h4 className="font-semibold text-[#ececea]">YouTube Channel (PC Desktop App)</h4>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 leading-relaxed">
                <li>Open Google Cloud Console (<span className="font-mono-tech text-[#93c5fd]">console.cloud.google.com</span>) → enable <strong>YouTube Data API v3</strong>.</li>
                <li>In <strong>OAuth consent screen</strong>, add scopes <span className="font-mono-tech text-[#ececea]">youtube.upload</span> and <span className="font-mono-tech text-[#ececea]">youtube.readonly</span> and add your Google account as a Test User.</li>
                <li>Create an OAuth Client ID → choose <strong>Desktop app</strong> (for Electron/Tauri PC builds, which supports <span className="font-mono-tech text-[#ececea]">http://127.0.0.1</span> loopback) or <strong>Web application</strong> with Redirect URI <span className="font-mono-tech text-[#ececea]">{window.location.origin}/</span>.</li>
                <li>Paste the Client ID below, click <strong>Connect YouTube Channel (Full Access)</strong>, and approve the upload permission prompt in your system browser.</li>
              </ol>
            </div>

            <div className="rounded-xl border border-white/[0.06] bg-[#050505] p-4 text-xs text-[#b4b4b0]">
              <h4 className="font-semibold text-[#ececea]">Instagram Account (PC Desktop App)</h4>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 leading-relaxed">
                <li>Switch your Instagram to a <strong>Business</strong> or <strong>Creator</strong> account and link it to a Facebook Page.</li>
                <li>Open Meta for Developers (<span className="font-mono-tech text-[#93c5fd]">developers.facebook.com/apps</span>) → Create a <strong>Business</strong> app.</li>
                <li>Add <strong>Facebook Login for Business</strong> and <strong>Instagram Graph API</strong> to the app.</li>
                <li>Because Meta requires HTTP loopback for desktop apps, add <span className="font-mono-tech text-[#ececea]">{window.location.origin}/</span> (and <span className="font-mono-tech text-[#ececea]">http://localhost:5174/oauth/instagram</span> for the local PC server) to <strong>Valid OAuth Redirect URIs</strong>.</li>
                <li>Paste your <strong>Meta App ID</strong> below, click <strong>Connect Instagram Account (Full Access)</strong>, and grant publish permissions.</li>
              </ol>
            </div>
          </div>
        )}
      </div>

      {/* Channel Connections */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600/20 text-red-400">
                <Tv className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#ececea]">YouTube Channel</h3>
                <p className="text-[11px] text-[#9a9a96]">
                  Requests <span className="font-mono-tech">youtube.upload</span> & <span className="font-mono-tech">youtube.readonly</span>
                </p>
              </div>
            </div>
            {cloudConfig.youtubeToken && (
              <button
                type="button"
                onClick={() =>
                  onUpdateCloudConfig({ ...cloudConfig, youtubeToken: '', youtubeChannel: '' })
                }
                className="rounded-lg p-1.5 text-[#9a9a96] hover:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-4 space-y-3">
            <input
              type="text"
              value={cloudConfig.googleClientId || ''}
              onChange={(e) =>
                onUpdateCloudConfig({ ...cloudConfig, googleClientId: e.target.value })
              }
              placeholder="Google OAuth Client ID"
              className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 font-mono-tech text-[11px] text-[#ececea]"
            />

            <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 p-2.5 text-[11px] text-amber-200/90">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                Connecting asks your browser permission to upload Shorts and read your YouTube channel title.
              </span>
            </div>

            {cloudConfig.youtubeToken ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Connected: {cloudConfig.youtubeChannel}</span>
              </div>
            ) : (
              <MagnetButton
                onClick={handleConnectYouTube}
                disabled={busy === 'yt'}
                className="w-full rounded-xl bg-[#ececea] py-2.5 text-xs font-semibold text-[#050505] hover:bg-white"
              >
                {busy === 'yt' ? 'Requesting permission...' : 'Connect YouTube Channel (Full Access)'}
              </MagnetButton>
            )}
          </div>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-500/15 text-pink-400">
                <Camera className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#ececea]">Instagram Account</h3>
                <p className="text-[11px] text-[#9a9a96]">
                  Requests <span className="font-mono-tech">instagram_content_publish</span>
                </p>
              </div>
            </div>
            {cloudConfig.instagramToken && (
              <button
                type="button"
                onClick={() =>
                  onUpdateCloudConfig({ ...cloudConfig, instagramToken: '', instagramHandle: '' })
                }
                className="rounded-lg p-1.5 text-[#9a9a96] hover:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-4 space-y-3">
            <input
              type="text"
              value={cloudConfig.metaAppId || ''}
              onChange={(e) =>
                onUpdateCloudConfig({ ...cloudConfig, metaAppId: e.target.value })
              }
              placeholder="Meta / Facebook App ID"
              className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 font-mono-tech text-[11px] text-[#ececea]"
            />

            <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 p-2.5 text-[11px] text-amber-200/90">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                Connecting asks Meta Graph permission to publish Reels to your linked Instagram account.
              </span>
            </div>

            {cloudConfig.instagramToken ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Connected: {cloudConfig.instagramHandle}</span>
              </div>
            ) : (
              <MagnetButton
                onClick={handleConnectInstagram}
                disabled={busy === 'ig'}
                className="w-full rounded-xl bg-[#ececea] py-2.5 text-xs font-semibold text-[#050505] hover:bg-white"
              >
                {busy === 'ig' ? 'Requesting permission...' : 'Connect Instagram Account (Full Access)'}
              </MagnetButton>
            )}
          </div>
        </SpotlightCard>
      </div>

      {/* Schedule & Upload Form + Queue */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleSchedule}
          className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0b0b0d] p-5 lg:col-span-6"
        >
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[#4d7cff]" />
            <h3 className="text-sm font-semibold text-[#ececea]">Schedule or Publish Clip</h3>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'youtube', label: 'YouTube Shorts' },
              { id: 'instagram', label: 'Instagram Reels' },
              { id: 'both', label: 'Both Platforms' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlatform(p.id)}
                className={`rounded-xl border py-2 text-xs font-medium transition-colors ${
                  platform === p.id
                    ? 'border-[#4d7cff] bg-[#173FAD]/25 text-white'
                    : 'border-white/[0.08] bg-[#050505] text-[#b4b4b0]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#9a9a96]">Title / Hook</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 text-xs text-[#ececea]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#9a9a96]">Caption / Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-white/[0.1] bg-[#050505] p-3 text-xs text-[#ececea]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-[#9a9a96]">Hashtags</label>
              <input
                type="text"
                value={hashtags}
                onChange={(e) => setHashtags(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 text-xs text-[#ececea]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9a9a96]">Visibility</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 text-xs text-[#ececea]"
              >
                <option value="public">Public</option>
                <option value="unlisted">Unlisted</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#9a9a96]">Schedule Date & Time</label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 font-mono-tech text-xs text-[#ececea]"
            />
          </div>

          {statusMsg && (
            <p className="rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 text-xs text-[#ececea]">
              {statusMsg}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <MagnetButton
              type="submit"
              disabled={busy === 'schedule'}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#173FAD] py-2.5 text-xs font-semibold text-white hover:bg-[#1e4fd1]"
            >
              <CalendarClock className="h-4 w-4" />
              {busy === 'schedule' ? 'Saving...' : 'Schedule Upload'}
            </MagnetButton>

            <button
              type="button"
              onClick={handlePublishNow}
              disabled={busy === 'publish'}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#111114] px-4 py-2.5 text-xs font-semibold text-[#ececea] hover:bg-white/[0.08]"
            >
              {busy === 'publish' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5 text-[#4d7cff]" />
              )}
              Publish Now
            </button>
          </div>
        </form>

        {/* Queue */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b0d] p-5 lg:col-span-6">
          <h3 className="text-sm font-semibold text-[#ececea]">
            Scheduled Queue ({schedules.length})
          </h3>
          <div className="mt-4 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
            {schedules.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/[0.1] p-6 text-center text-xs text-[#7e7e7a]">
                No scheduled uploads yet. Create one on the left.
              </p>
            ) : (
              schedules.map((s) => (
                <div
                  key={s.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#050505] p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#173FAD]/30 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#93c5fd]">
                        {s.platform}
                      </span>
                      <span className="text-xs font-semibold text-[#ececea]">{s.title}</span>
                    </div>
                    <p className="mt-1 font-mono-tech text-[11px] text-[#9a9a96]">
                      {new Date(s.scheduledAt).toLocaleString()} · {s.visibility} · {s.status}
                    </p>
                    {s.statusNote && (
                      <p className="mt-1 text-[11px] text-[#7e7e7a]">{s.statusNote}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSchedule(s.id)}
                    className="rounded-lg p-1.5 text-[#7e7e7a] hover:bg-white/[0.06] hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

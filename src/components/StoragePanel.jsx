import React, { useState } from 'react';
import {
  HardDrive,
  Cloud,
  FolderOpen,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  LogOut,
  FileVideo,
  BookOpen,
  ChevronDown,
} from 'lucide-react';
import {
  pickLocalDirectory,
  saveBlobToDirectory,
  connectGoogleDriveOAuth,
  listGoogleDriveFiles,
  uploadBlobToGoogleDrive,
  connectDropboxOAuth,
  listDropboxFiles,
  uploadBlobToDropbox,
} from '../utils/cloudStorage';
import { SpotlightCard, MagnetButton } from './ReactBitsUI';

export function StoragePanel({
  cloudConfig,
  onUpdateCloudConfig,
  onRenderActiveClipBlob,
  selectedClip,
}) {
  const [dirHandle, setDirHandle] = useState(null);
  const [localStatus, setLocalStatus] = useState('');
  const [driveFiles, setDriveFiles] = useState([]);
  const [dropboxFiles, setDropboxFiles] = useState([]);
  const [busyProvider, setBusyProvider] = useState('');
  const [cloudNotice, setCloudNotice] = useState('');
  const [showGuide, setShowGuide] = useState(true);

  const handlePickFolder = async () => {
    try {
      const handle = await pickLocalDirectory();
      setDirHandle(handle);
      setLocalStatus(`Connected folder: ${handle.name}`);
    } catch (err) {
      setLocalStatus(err.message);
    }
  };

  const handleSaveToLocalFolder = async () => {
    if (!selectedClip) {
      setLocalStatus('Select a clip in Studio Editor first.');
      return;
    }
    setBusyProvider('local');
    try {
      const { blob, filename } = await onRenderActiveClipBlob();
      if (dirHandle) {
        await saveBlobToDirectory(dirHandle, filename, blob);
        setLocalStatus(`Saved "${filename}" directly to folder "${dirHandle.name}".`);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        setLocalStatus(`Saved "${filename}" to device Downloads.`);
      }
    } catch (err) {
      setLocalStatus(err.message);
    } finally {
      setBusyProvider('');
    }
  };

  const handleConnectDrive = async () => {
    setBusyProvider('gdrive-auth');
    setCloudNotice('');
    try {
      const { token, email } = await connectGoogleDriveOAuth(cloudConfig.googleClientId);
      onUpdateCloudConfig({
        ...cloudConfig,
        googleDriveToken: token,
        googleDriveUser: email,
      });
      const files = await listGoogleDriveFiles(token);
      setDriveFiles(files);
      setCloudNotice(`Google Drive connected (${email}).`);
    } catch (err) {
      setCloudNotice(err.message);
    } finally {
      setBusyProvider('');
    }
  };

  const handleUploadDrive = async () => {
    if (!selectedClip) return setCloudNotice('Select a clip in Studio Editor first.');
    setBusyProvider('gdrive-upload');
    try {
      const { blob, filename } = await onRenderActiveClipBlob();
      await uploadBlobToGoogleDrive(cloudConfig.googleDriveToken, filename, blob);
      const files = await listGoogleDriveFiles(cloudConfig.googleDriveToken);
      setDriveFiles(files);
      setCloudNotice(`Uploaded "${filename}" to Google Drive.`);
    } catch (err) {
      setCloudNotice(err.message);
    } finally {
      setBusyProvider('');
    }
  };

  const handleConnectDropbox = async () => {
    setBusyProvider('dropbox-auth');
    setCloudNotice('');
    try {
      const { token, email } = await connectDropboxOAuth(cloudConfig.dropboxAppKey);
      onUpdateCloudConfig({
        ...cloudConfig,
        dropboxToken: token,
        dropboxUser: email,
      });
      const files = await listDropboxFiles(token);
      setDropboxFiles(files);
      setCloudNotice(`Dropbox connected (${email}).`);
    } catch (err) {
      setCloudNotice(err.message);
    } finally {
      setBusyProvider('');
    }
  };

  const handleUploadDropbox = async () => {
    if (!selectedClip) return setCloudNotice('Select a clip in Studio Editor first.');
    setBusyProvider('dropbox-upload');
    try {
      const { blob, filename } = await onRenderActiveClipBlob();
      await uploadBlobToDropbox(cloudConfig.dropboxToken, filename, blob);
      const files = await listDropboxFiles(cloudConfig.dropboxToken);
      setDropboxFiles(files);
      setCloudNotice(`Uploaded "${filename}" to Dropbox.`);
    } catch (err) {
      setCloudNotice(err.message);
    } finally {
      setBusyProvider('');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b0d] p-6">
        <h2 className="text-lg font-semibold text-[#ececea]">
          Storage System (Local PC & Cloud Drive)
        </h2>
        <p className="mt-1 text-xs text-[#9a9a96]">
          Save edited clips directly to a folder on your PC/device or connect Google Drive and Dropbox directly from your browser.
        </p>
        {cloudNotice && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 text-xs text-[#ececea]">
            <AlertCircle className="h-3.5 w-3.5 text-[#4d7cff]" />
            <span>{cloudNotice}</span>
          </div>
        )}
      </div>

      {/* Step-by-Step Instructions for Google Drive & Dropbox */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0b0b0d] p-5">
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#ececea]">
            <BookOpen className="h-4 w-4 text-[#4d7cff]" />
            How to Connect Google Drive & Dropbox (Step-by-Step Guide)
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[#9a9a96] transition-transform ${showGuide ? 'rotate-180' : ''}`}
          />
        </button>

        {showGuide && (
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/[0.06] bg-[#050505] p-4 text-xs text-[#b4b4b0]">
              <h4 className="font-semibold text-[#ececea]">Google Drive Setup (PC Desktop App)</h4>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 leading-relaxed">
                <li>Open Google Cloud Console (<span className="font-mono-tech text-[#93c5fd]">console.cloud.google.com</span>) and create a project.</li>
                <li>Go to <strong>APIs & Services → Library</strong> and enable <strong>Google Drive API</strong>.</li>
                <li>Open <strong>OAuth consent screen</strong> → choose External → add your email under Test Users.</li>
                <li>Go to <strong>Credentials → Create Credentials → OAuth client ID</strong> and choose <strong>Desktop app</strong> (recommended for Electron/Tauri PC builds) or <strong>Web application</strong> for local loopback.</li>
                <li>For loopback OAuth in the PC app, allow <span className="font-mono-tech text-[#ececea]">http://127.0.0.1</span> / <span className="font-mono-tech text-[#ececea]">{window.location.origin}/</span> as the Redirect URI.</li>
                <li>Paste the generated <strong>Client ID</strong> below and click <strong>Connect Google Drive (Browser)</strong>.</li>
                <li>Exported clips will upload straight from your PC to your Drive without leaving the app.</li>
              </ol>
            </div>

            <div className="rounded-xl border border-white/[0.06] bg-[#050505] p-4 text-xs text-[#b4b4b0]">
              <h4 className="font-semibold text-[#ececea]">Dropbox Setup (PC Desktop App)</h4>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 leading-relaxed">
                <li>Open Dropbox App Console (<span className="font-mono-tech text-[#93c5fd]">dropbox.com/developers/apps</span>).</li>
                <li>Click <strong>Create app</strong> → choose <strong>Scoped access</strong> → <strong>Full Dropbox</strong>.</li>
                <li>Open the <strong>Permissions</strong> tab and enable <span className="font-mono-tech text-[#ececea]">files.metadata.read</span>, <span className="font-mono-tech text-[#ececea]">files.content.read</span>, and <span className="font-mono-tech text-[#ececea]">files.content.write</span>.</li>
                <li>In <strong>Settings → OAuth 2 → Redirect URIs</strong>, add the local loopback URI <span className="font-mono-tech text-[#ececea]">{window.location.origin}/</span> (and <span className="font-mono-tech text-[#ececea]">http://127.0.0.1:5173/</span> or <span className="font-mono-tech text-[#ececea]">klipcut://oauth/dropbox</span> for packaged PC builds).</li>
                <li>Copy your <strong>App key</strong>, paste it below, and click <strong>Connect Dropbox (Browser)</strong>.</li>
              </ol>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* 1. Local PC & Device Storage */}
        <SpotlightCard className="p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#173FAD]/20 text-[#4d7cff]">
              <HardDrive className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#ececea]">1. Local PC & Device</h3>
              <p className="text-[11px] text-[#9a9a96]">Direct folder write or browser download</p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <button
              type="button"
              onClick={handlePickFolder}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-[#050505] py-2.5 text-xs font-medium text-[#ececea] hover:bg-white/[0.06]"
            >
              <FolderOpen className="h-4 w-4 text-[#4d7cff]" />
              {dirHandle ? `Folder: ${dirHandle.name}` : 'Choose PC Output Folder'}
            </button>

            <MagnetButton
              onClick={handleSaveToLocalFolder}
              disabled={!selectedClip || busyProvider === 'local'}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#173FAD] py-2.5 text-xs font-semibold text-white hover:bg-[#1e4fd1] disabled:opacity-40"
            >
              <FileVideo className="h-4 w-4" />
              {busyProvider === 'local' ? 'Rendering...' : 'Save Active Clip to PC'}
            </MagnetButton>

            {localStatus && (
              <p className="rounded-xl border border-white/[0.08] bg-[#050505] p-2.5 text-[11px] text-[#b4b4b0]">
                {localStatus}
              </p>
            )}
          </div>
        </SpotlightCard>

        {/* 2. Google Drive Browser OAuth */}
        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Cloud className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#ececea]">2. Google Drive</h3>
                <p className="text-[11px] text-[#9a9a96]">Browser OAuth 2.0 sync</p>
              </div>
            </div>
            {cloudConfig.googleDriveToken && (
              <button
                type="button"
                onClick={() =>
                  onUpdateCloudConfig({ ...cloudConfig, googleDriveToken: '', googleDriveUser: '' })
                }
                title="Disconnect Google Drive"
                className="rounded-lg p-1.5 text-[#9a9a96] hover:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-[11px] text-[#9a9a96]">
                Google OAuth Client ID (Authorized Origin: {window.location.origin})
              </label>
              <input
                type="text"
                value={cloudConfig.googleClientId || ''}
                onChange={(e) =>
                  onUpdateCloudConfig({ ...cloudConfig, googleClientId: e.target.value })
                }
                placeholder="123456-abc.apps.googleusercontent.com"
                className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 font-mono-tech text-[11px] text-[#ececea] focus:border-[#4d7cff] focus:outline-none"
              />
            </div>

            {!cloudConfig.googleDriveToken ? (
              <MagnetButton
                onClick={handleConnectDrive}
                disabled={busyProvider === 'gdrive-auth'}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ececea] py-2.5 text-xs font-semibold text-[#050505] hover:bg-white"
              >
                {busyProvider === 'gdrive-auth' ? 'Connecting...' : 'Connect Google Drive (Browser)'}
              </MagnetButton>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {cloudConfig.googleDriveUser}
                  </span>
                  <button
                    type="button"
                    onClick={async () =>
                      setDriveFiles(await listGoogleDriveFiles(cloudConfig.googleDriveToken))
                    }
                    className="hover:text-white"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>

                <MagnetButton
                  onClick={handleUploadDrive}
                  disabled={!selectedClip || busyProvider === 'gdrive-upload'}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#173FAD] py-2 text-xs font-semibold text-white disabled:opacity-40"
                >
                  <UploadCloud className="h-4 w-4" />
                  {busyProvider === 'gdrive-upload' ? 'Uploading...' : 'Upload Clip to Drive'}
                </MagnetButton>

                {driveFiles.length > 0 && (
                  <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-white/[0.06] bg-[#050505] p-2 text-[11px] text-[#b4b4b0]">
                    {driveFiles.map((f) => (
                      <div key={f.id} className="truncate py-0.5">
                        {f.name}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </SpotlightCard>

        {/* 3. Dropbox Browser OAuth */}
        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4d7cff]/20 text-[#4d7cff]">
                <Cloud className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#ececea]">3. Dropbox</h3>
                <p className="text-[11px] text-[#9a9a96]">Browser OAuth 2.0 sync</p>
              </div>
            </div>
            {cloudConfig.dropboxToken && (
              <button
                type="button"
                onClick={() =>
                  onUpdateCloudConfig({ ...cloudConfig, dropboxToken: '', dropboxUser: '' })
                }
                title="Disconnect Dropbox"
                className="rounded-lg p-1.5 text-[#9a9a96] hover:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-[11px] text-[#9a9a96]">
                Dropbox App Key (Redirect URI: {window.location.origin}/)
              </label>
              <input
                type="text"
                value={cloudConfig.dropboxAppKey || ''}
                onChange={(e) =>
                  onUpdateCloudConfig({ ...cloudConfig, dropboxAppKey: e.target.value })
                }
                placeholder="your_dropbox_app_key"
                className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 font-mono-tech text-[11px] text-[#ececea] focus:border-[#4d7cff] focus:outline-none"
              />
            </div>

            {!cloudConfig.dropboxToken ? (
              <MagnetButton
                onClick={handleConnectDropbox}
                disabled={busyProvider === 'dropbox-auth'}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ececea] py-2.5 text-xs font-semibold text-[#050505] hover:bg-white"
              >
                {busyProvider === 'dropbox-auth' ? 'Connecting...' : 'Connect Dropbox (Browser)'}
              </MagnetButton>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {cloudConfig.dropboxUser}
                  </span>
                  <button
                    type="button"
                    onClick={async () =>
                      setDropboxFiles(await listDropboxFiles(cloudConfig.dropboxToken))
                    }
                    className="hover:text-white"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>

                <MagnetButton
                  onClick={handleUploadDropbox}
                  disabled={!selectedClip || busyProvider === 'dropbox-upload'}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#173FAD] py-2 text-xs font-semibold text-white disabled:opacity-40"
                >
                  <UploadCloud className="h-4 w-4" />
                  {busyProvider === 'dropbox-upload' ? 'Uploading...' : 'Upload Clip to Dropbox'}
                </MagnetButton>

                {dropboxFiles.length > 0 && (
                  <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-white/[0.06] bg-[#050505] p-2 text-[11px] text-[#b4b4b0]">
                    {dropboxFiles.map((f) => (
                      <div key={f.id || f.name} className="truncate py-0.5">
                        {f.name}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}

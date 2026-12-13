// Browser-based Local Device Storage + Google Drive & Dropbox OAuth + YouTube/Instagram OAuth

const CLOUD_STORAGE_KEY = 'klipcut_cloud_tokens_v1';

export const ENV_DEFAULTS = {
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
  dropboxAppKey: import.meta.env.VITE_DROPBOX_APP_KEY || '',
  metaAppId: import.meta.env.VITE_META_APP_ID || '',
};

export function loadCloudConfig() {
  try {
    const raw = localStorage.getItem(CLOUD_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      googleClientId: parsed.googleClientId || ENV_DEFAULTS.googleClientId,
      dropboxAppKey: parsed.dropboxAppKey || ENV_DEFAULTS.dropboxAppKey,
      metaAppId: parsed.metaAppId || ENV_DEFAULTS.metaAppId,
      googleDriveToken: parsed.googleDriveToken || '',
      googleDriveUser: parsed.googleDriveUser || '',
      dropboxToken: parsed.dropboxToken || '',
      dropboxUser: parsed.dropboxUser || '',
      youtubeToken: parsed.youtubeToken || '',
      youtubeChannel: parsed.youtubeChannel || '',
      instagramToken: parsed.instagramToken || '',
      instagramHandle: parsed.instagramHandle || '',
    };
  } catch {
    return {
      googleClientId: ENV_DEFAULTS.googleClientId,
      dropboxAppKey: ENV_DEFAULTS.dropboxAppKey,
      metaAppId: ENV_DEFAULTS.metaAppId,
      googleDriveToken: '',
      googleDriveUser: '',
      dropboxToken: '',
      dropboxUser: '',
      youtubeToken: '',
      youtubeChannel: '',
      instagramToken: '',
      instagramHandle: '',
    };
  }
}

export function saveCloudConfig(cfg) {
  localStorage.setItem(CLOUD_STORAGE_KEY, JSON.stringify(cfg));
}

// 1. Local PC / Device Storage (File System Access API + fallback)
export async function pickLocalDirectory() {
  if (!window.showDirectoryPicker) {
    throw new Error('File System Access API is not supported in this browser. Use Chrome/Edge or standard download.');
  }
  return await window.showDirectoryPicker({ mode: 'readwrite' });
}

export async function saveBlobToDirectory(dirHandle, filename, blob) {
  const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(blob);
  await writable.close();
  return filename;
}

// Generic browser OAuth popup helper for implicit token flow
function openOAuthPopup(authUrl, title = 'Authorize') {
  return new Promise((resolve, reject) => {
    const w = 540;
    const h = 660;
    const left = window.screenX + (window.outerWidth - w) / 2;
    const top = window.screenY + (window.outerHeight - h) / 2;
    const popup = window.open(
      authUrl,
      title,
      `width=${w},height=${h},left=${left},top=${top},menubar=no,toolbar=no`
    );

    if (!popup) {
      return reject(new Error('Popup blocked. Allow popups for this site and try again.'));
    }

    const timer = setInterval(() => {
      try {
        if (popup.closed) {
          clearInterval(timer);
          reject(new Error('Authorization window was closed before completing sign-in.'));
          return;
        }
        const href = popup.location.href;
        if (href && href.startsWith(window.location.origin)) {
          const hash = popup.location.hash.substring(1);
          const params = new URLSearchParams(hash || popup.location.search);
          const token = params.get('access_token');
          const error = params.get('error');
          clearInterval(timer);
          popup.close();
          if (error) reject(new Error(error));
          else if (token) resolve(token);
          else reject(new Error('No access token returned.'));
        }
      } catch {
        // Cross-origin while user is on Google/Dropbox/Meta login page — keep waiting
      }
    }, 350);
  });
}

// 2. Google Drive Browser OAuth & Upload
export async function connectGoogleDriveOAuth(clientId) {
  if (!clientId || !clientId.trim()) {
    throw new Error('Enter your Google OAuth Client ID first.');
  }
  const redirectUri = `${window.location.origin}/`;
  const scope = encodeURIComponent(
    'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email'
  );
  const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
    clientId.trim()
  )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=${scope}&include_granted_scopes=true&prompt=consent`;

  const token = await openOAuthPopup(url, 'Google Drive OAuth');
  const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const userInfo = userRes.ok ? await userRes.json() : {};
  return { token, email: userInfo.email || 'Google Drive Connected' };
}

export async function listGoogleDriveFiles(token) {
  const res = await fetch(
    'https://www.googleapis.com/drive/v3/files?pageSize=10&fields=files(id,name,mimeType,size,modifiedTime)',
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error('Failed to list Google Drive files');
  const data = await res.json();
  return data.files || [];
}

export async function uploadBlobToGoogleDrive(token, filename, blob) {
  const metadata = { name: filename, mimeType: blob.type || 'video/webm' };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Google Drive upload failed (${res.status})`);
  }
  return await res.json();
}

// 3. Dropbox Browser OAuth & Upload
export async function connectDropboxOAuth(appKey) {
  if (!appKey || !appKey.trim()) {
    throw new Error('Enter your Dropbox App Key first.');
  }
  const redirectUri = `${window.location.origin}/`;
  const url = `https://www.dropbox.com/oauth2/authorize?client_id=${encodeURIComponent(
    appKey.trim()
  )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token`;

  const token = await openOAuthPopup(url, 'Dropbox OAuth');
  const accRes = await fetch('https://api.dropboxapi.com/2/users/get_current_account', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const acc = accRes.ok ? await accRes.json() : {};
  return { token, email: acc.email || 'Dropbox Connected' };
}

export async function listDropboxFiles(token) {
  const res = await fetch('https://api.dropboxapi.com/2/files/list_folder', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ path: '', limit: 12 }),
  });
  if (!res.ok) throw new Error('Failed to list Dropbox files');
  const data = await res.json();
  return data.entries || [];
}

export async function uploadBlobToDropbox(token, filename, blob) {
  const res = await fetch('https://content.dropboxapi.com/2/files/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Dropbox-API-Arg': JSON.stringify({
        path: `/${filename}`,
        mode: 'add',
        autorename: true,
        mute: false,
      }),
      'Content-Type': 'application/octet-stream',
    },
    body: blob,
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || `Dropbox upload failed (${res.status})`);
  }
  return await res.json();
}

// 4. YouTube Channel Browser OAuth (Full Upload Permission) & Upload
export async function connectYouTubeOAuth(clientId) {
  if (!clientId || !clientId.trim()) {
    throw new Error('Enter your Google OAuth Client ID first.');
  }
  const redirectUri = `${window.location.origin}/`;
  const scope = encodeURIComponent(
    'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly'
  );
  const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
    clientId.trim()
  )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=${scope}&include_granted_scopes=true&prompt=consent`;

  const token = await openOAuthPopup(url, 'YouTube Channel Authorization');
  const chRes = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const chData = chRes.ok ? await chRes.json() : {};
  const channelName = chData?.items?.[0]?.snippet?.title || 'YouTube Channel Connected';
  return { token, channelName };
}

export async function uploadClipToYouTube({
  token,
  blob,
  title,
  description,
  tags = [],
  privacyStatus = 'private',
}) {
  const metadata = {
    snippet: {
      title: title || 'KlipCut Short',
      description: description || '',
      tags,
      categoryId: '22',
    },
    status: {
      privacyStatus,
    },
  };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob);

  const res = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `YouTube upload failed (${res.status})`);
  }
  return await res.json();
}

// 5. Instagram Account Browser OAuth (Meta Graph API)
export async function connectInstagramOAuth(metaAppId) {
  if (!metaAppId || !metaAppId.trim()) {
    throw new Error('Enter your Meta / Facebook App ID first.');
  }
  const redirectUri = `${window.location.origin}/`;
  const scope = encodeURIComponent(
    'instagram_basic,instagram_content_publish,pages_show_list'
  );
  const url = `https://www.facebook.com/v19.0/dialog/oauth?client_id=${encodeURIComponent(
    metaAppId.trim()
  )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=${scope}`;

  const token = await openOAuthPopup(url, 'Instagram Account Authorization');
  return { token, handle: 'Instagram Connected' };
}

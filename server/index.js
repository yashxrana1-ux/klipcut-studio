import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.KLIPCUT_DATA_DIR || __dirname;
const DIST_DIR = process.env.KLIPCUT_DIST_DIR || path.join(__dirname, '..', 'dist');
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const TMP_DIR = path.join(DATA_DIR, 'tmp');
const SQLITE_PATH = path.join(DATA_DIR, 'klipcut.db');
const LEGACY_DB_PATH = path.join(__dirname, 'db.json');

fs.mkdirSync(MEDIA_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = String(stored).split(':');
  if (!salt || !key) return false;
  const hashBuf = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  return hashBuf.length === keyBuf.length && crypto.timingSafeEqual(hashBuf, keyBuf);
}

// Initialize SQLite Database
const db = new DatabaseSync(SQLITE_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    installed INTEGER NOT NULL DEFAULT 0,
    clips_count INTEGER NOT NULL DEFAULT 0,
    exports_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    last_active TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS schedules (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    user_email TEXT NOT NULL,
    platform TEXT NOT NULL,
    clip_title TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    hashtags TEXT NOT NULL DEFAULT '',
    visibility TEXT NOT NULL DEFAULT 'public',
    scheduled_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Scheduled',
    status_note TEXT NOT NULL DEFAULT '',
    media_path TEXT NOT NULL DEFAULT '',
    oauth_token TEXT NOT NULL DEFAULT '',
    ig_user_id TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
`);

// Seed admin or migrate legacy db.json once
const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
if (userCount === 0) {
  if (fs.existsSync(LEGACY_DB_PATH)) {
    try {
      const legacy = JSON.parse(fs.readFileSync(LEGACY_DB_PATH, 'utf8'));
      const insUser = db.prepare(`
        INSERT OR IGNORE INTO users (id, email, password_hash, role, installed, clips_count, exports_count, created_at, last_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const u of legacy.users || []) {
        insUser.run(
          u.id,
          u.email,
          u.passwordHash,
          u.role || 'user',
          u.installed ? 1 : 0,
          u.clipsCount || 0,
          u.exportsCount || 0,
          u.createdAt || new Date().toISOString(),
          u.lastActive || new Date().toISOString()
        );
      }
      const insSess = db.prepare('INSERT OR IGNORE INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)');
      for (const [tok, uid] of Object.entries(legacy.sessions || {})) {
        insSess.run(tok, uid, new Date().toISOString());
      }
      const insSch = db.prepare(`
        INSERT OR IGNORE INTO schedules (id, user_id, user_email, platform, clip_title, title, description, hashtags, visibility, scheduled_at, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const s of legacy.schedules || []) {
        insSch.run(
          s.id,
          s.userId,
          s.userEmail || '',
          s.platform || 'youtube',
          s.clipTitle || s.title,
          s.title,
          s.description || '',
          s.hashtags || '',
          s.visibility || 'public',
          s.scheduledAt,
          s.status || 'Scheduled',
          s.createdAt || new Date().toISOString()
        );
      }
    } catch {
      // Fall through to seed admin
    }
  }

  const afterMigrate = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (afterMigrate === 0) {
    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, installed, clips_count, exports_count, created_at, last_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'usr-admin-1',
      'admin@klipcut.studio',
      hashPassword('admin123'),
      'admin',
      1,
      3,
      1,
      new Date().toISOString(),
      new Date().toISOString()
    );
  }
}

function mapUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    installed: Boolean(row.installed),
    clipsCount: row.clips_count,
    exportsCount: row.exports_count,
    createdAt: row.created_at,
    lastActive: row.last_active,
  };
}

function mapScheduleRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    userEmail: row.user_email,
    platform: row.platform,
    clipTitle: row.clip_title,
    title: row.title,
    description: row.description,
    hashtags: row.hashtags,
    visibility: row.visibility,
    scheduledAt: row.scheduled_at,
    status: row.status,
    statusNote: row.status_note,
    mediaPath: row.media_path,
    createdAt: row.created_at,
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) reject(new Error('Request body too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function readRawBuffer(req, maxBytes = 250 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Upload exceeds 250MB limit'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  });
  res.end(JSON.stringify(data));
}

function getAuthUser(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const sess = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token);
  if (!sess) return null;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(sess.user_id);
  return user || null;
}

function runCommand(cmd, args, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`${cmd} timed out after ${timeoutMs / 1000}s`));
    }, timeoutMs);

    child.stdout.on('data', (d) => (stdout += d.toString()));
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(stderr.trim() || `${cmd} exited with code ${code}`));
    });
  });
}

// Background Scheduler Worker (runs every 15 seconds)
async function processDueSchedules() {
  const dueRows = db
    .prepare("SELECT * FROM schedules WHERE status = 'Scheduled'")
    .all()
    .filter((row) => new Date(row.scheduled_at).getTime() <= Date.now());

  for (const row of dueRows) {
    try {
      if (!row.oauth_token) {
        db.prepare("UPDATE schedules SET status = 'Ready (Connect OAuth)', status_note = ? WHERE id = ?").run(
          'Schedule time reached. Connect channel OAuth token to auto-publish.',
          row.id
        );
        continue;
      }

      // YouTube Upload if media_path exists
      if ((row.platform === 'youtube' || row.platform === 'both') && row.media_path && fs.existsSync(row.media_path)) {
        const videoBuf = fs.readFileSync(row.media_path);
        const metadata = {
          snippet: {
            title: row.title,
            description: `${row.description}\n\n${row.hashtags}`,
            categoryId: '22',
          },
          status: { privacyStatus: row.visibility || 'public' },
        };
        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        form.append('file', new Blob([videoBuf], { type: 'video/mp4' }), 'short.mp4');

        const ytRes = await fetch(
          'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status',
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${row.oauth_token}` },
            body: form,
          }
        );
        if (!ytRes.ok) {
          const errText = await ytRes.text();
          throw new Error(`YouTube API: ${errText.slice(0, 140)}`);
        }
      }

      db.prepare("UPDATE schedules SET status = 'Published', status_note = ? WHERE id = ?").run(
        `Published at ${new Date().toISOString()}`,
        row.id
      );
    } catch (err) {
      db.prepare("UPDATE schedules SET status = 'Failed', status_note = ? WHERE id = ?").run(
        err.message || 'Auto-publish failed',
        row.id
      );
    }
  }
}

setInterval(() => {
  processDueSchedules().catch(() => {});
}, 15000);

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return sendJson(res, 200, { ok: true });

  const parsedUrl = new URL(req.url || '/', 'http://localhost:5174');
  const pathname = parsedUrl.pathname;

  try {
    // Serve media files with Range support
    if (req.method === 'GET' && pathname.startsWith('/media/')) {
      const safeName = path.basename(pathname);
      const filePath = path.join(MEDIA_DIR, safeName);
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        return res.end('Not found');
      }
      const stat = fs.statSync(filePath);
      const range = req.headers.range;
      if (range) {
        const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
        const start = parseInt(startStr, 10);
        const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': 'video/mp4',
        });
        return fs.createReadStream(filePath, { start, end }).pipe(res);
      }
      res.writeHead(200, { 'Content-Length': stat.size, 'Content-Type': 'video/mp4' });
      return fs.createReadStream(filePath).pipe(res);
    }

    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, db: 'sqlite', time: new Date().toISOString() });
    }

    // AUTH: Sign up
    if (req.method === 'POST' && pathname === '/api/auth/signup') {
      const { email, password } = await readJsonBody(req);
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return sendJson(res, 400, { error: 'Valid email is required.' });
      }
      if (!password || String(password).length < 6) {
        return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
      }
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
      if (existing) {
        return sendJson(res, 409, { error: 'An account with this email already exists.' });
      }

      const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO users (id, email, password_hash, role, installed, clips_count, exports_count, created_at, last_active)
        VALUES (?, ?, ?, 'user', 0, 0, 0, ?, ?)
      `).run(id, cleanEmail, hashPassword(String(password)), now, now);

      const token = crypto.randomBytes(24).toString('hex');
      db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, id, now);

      const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
      return sendJson(res, 201, { token, user: mapUserRow(userRow) });
    }

    // AUTH: Login
    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const { email, password } = await readJsonBody(req);
      const cleanEmail = String(email || '').trim().toLowerCase();
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
      if (!user || !verifyPassword(String(password || ''), user.password_hash)) {
        return sendJson(res, 401, { error: 'Invalid email or password.' });
      }
      const now = new Date().toISOString();
      db.prepare('UPDATE users SET last_active = ? WHERE id = ?').run(now, user.id);

      const token = crypto.randomBytes(24).toString('hex');
      db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, user.id, now);

      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
      return sendJson(res, 200, { token, user: mapUserRow(updated) });
    }

    // AUTH: Current user
    if (req.method === 'GET' && pathname === '/api/auth/me') {
      const user = getAuthUser(req);
      if (!user) return sendJson(res, 401, { error: 'Not authenticated' });
      db.prepare('UPDATE users SET last_active = ? WHERE id = ?').run(new Date().toISOString(), user.id);
      return sendJson(res, 200, { user: mapUserRow(user) });
    }

    // TELEMETRY
    if (req.method === 'POST' && pathname === '/api/telemetry/track') {
      const user = getAuthUser(req);
      if (!user) return sendJson(res, 401, { error: 'Not authenticated' });
      const body = await readJsonBody(req);
      if (typeof body.installed === 'boolean') {
        db.prepare('UPDATE users SET installed = ? WHERE id = ?').run(body.installed ? 1 : 0, user.id);
      }
      if (typeof body.addClips === 'number') {
        db.prepare('UPDATE users SET clips_count = clips_count + ? WHERE id = ?').run(body.addClips, user.id);
      }
      if (typeof body.addExports === 'number') {
        db.prepare('UPDATE users SET exports_count = exports_count + ? WHERE id = ?').run(body.addExports, user.id);
      }
      db.prepare('UPDATE users SET last_active = ? WHERE id = ?').run(new Date().toISOString(), user.id);
      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
      return sendJson(res, 200, { user: mapUserRow(updated) });
    }

    // ADMIN STATS
    if (req.method === 'GET' && pathname === '/api/admin/stats') {
      const user = getAuthUser(req);
      if (!user || user.role !== 'admin') {
        return sendJson(res, 403, { error: 'Admin access required.' });
      }
      const allUsers = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all();
      const schedCount = db.prepare('SELECT COUNT(*) as c FROM schedules').get().c;
      const now = Date.now();
      const active24h = allUsers.filter(
        (u) => now - new Date(u.last_active).getTime() < 24 * 60 * 60 * 1000
      ).length;
      const installedCount = allUsers.filter((u) => Boolean(u.installed)).length;
      const totalClips = allUsers.reduce((acc, u) => acc + (u.clips_count || 0), 0);
      const totalExports = allUsers.reduce((acc, u) => acc + (u.exports_count || 0), 0);

      return sendJson(res, 200, {
        summary: {
          totalUsers: allUsers.length,
          active24h,
          installedCount,
          notInstalledCount: allUsers.length - installedCount,
          totalClips,
          totalExports,
          scheduledUploads: schedCount,
        },
        users: allUsers.map(mapUserRow),
      });
    }

    // MP4 EXPORT CONVERSION via ffmpeg
    if (req.method === 'POST' && pathname === '/api/export/mp4') {
      const buf = await readRawBuffer(req);
      const id = crypto.randomUUID().slice(0, 8);
      const inPath = path.join(TMP_DIR, `in-${id}.webm`);
      const outPath = path.join(TMP_DIR, `out-${id}.mp4`);

      try {
        fs.writeFileSync(inPath, buf);
        await runCommand(
          'ffmpeg',
          [
            '-y',
            '-i',
            inPath,
            '-c:v',
            'libx264',
            '-preset',
            'veryfast',
            '-pix_fmt',
            'yuv420p',
            '-c:a',
            'aac',
            '-movflags',
            '+faststart',
            outPath,
          ],
          120000
        );
        const mp4Buf = fs.readFileSync(outPath);
        res.writeHead(200, {
          'Content-Type': 'video/mp4',
          'Content-Length': mp4Buf.length,
          'Access-Control-Allow-Origin': '*',
        });
        return res.end(mp4Buf);
      } finally {
        if (fs.existsSync(inPath)) fs.unlinkSync(inPath);
        if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
      }
    }

    // SAVE RENDERED CLIP FOR SCHEDULED UPLOAD
    if (req.method === 'POST' && pathname === '/api/media/upload') {
      const buf = await readRawBuffer(req);
      const id = `sched-${crypto.randomUUID().slice(0, 8)}`;
      const filePath = path.join(MEDIA_DIR, `${id}.mp4`);
      fs.writeFileSync(filePath, buf);
      return sendJson(res, 200, { mediaPath: filePath, mediaUrl: `/media/${id}.mp4` });
    }

    // YOUTUBE: Inspect
    if (req.method === 'POST' && pathname === '/api/youtube/info') {
      const { url, cookiesText } = await readJsonBody(req);
      if (!url || !String(url).includes('youtu')) {
        return sendJson(res, 400, { error: 'Enter a valid YouTube video or live stream URL.' });
      }
      let cookieFile = null;
      try {
        const args = ['--dump-json', '--no-playlist', '--no-warnings', '--js-runtimes', `node:${process.execPath}`];
        if (cookiesText && String(cookiesText).trim()) {
          cookieFile = path.join(TMP_DIR, `cookies-${crypto.randomUUID().slice(0, 8)}.txt`);
          fs.writeFileSync(cookieFile, String(cookiesText), 'utf8');
          args.push('--cookies', cookieFile);
        }
        args.push(String(url).trim());
        const { stdout } = await runCommand('yt-dlp', args, 45000);
        const info = JSON.parse(stdout.split('\n')[0]);
        return sendJson(res, 200, {
          title: info.title || 'YouTube Video',
          duration: Number(info.duration || 0),
          isLive: Boolean(info.is_live),
          channel: info.channel || info.uploader || 'YouTube Creator',
          thumbnail: info.thumbnail || '',
        });
      } finally {
        if (cookieFile && fs.existsSync(cookieFile)) fs.unlinkSync(cookieFile);
      }
    }

    // YOUTUBE: Fetch video or live stream segment
    if (req.method === 'POST' && pathname === '/api/youtube/fetch') {
      const { url, cookiesText, liveSeconds = 30, maxMinutes = 10 } = await readJsonBody(req);
      if (!url || !String(url).includes('youtu')) {
        return sendJson(res, 400, { error: 'Enter a valid YouTube video or live stream URL.' });
      }
      const id = `yt-${crypto.randomUUID().slice(0, 8)}`;
      const outPath = path.join(MEDIA_DIR, `${id}.mp4`);
      let cookieFile = null;

      try {
        if (cookiesText && String(cookiesText).trim()) {
          cookieFile = path.join(TMP_DIR, `cookies-${id}.txt`);
          fs.writeFileSync(cookieFile, String(cookiesText), 'utf8');
        }
        const infoArgs = ['--dump-json', '--no-playlist', '--no-warnings', '--js-runtimes', `node:${process.execPath}`];
        if (cookieFile) infoArgs.push('--cookies', cookieFile);
        infoArgs.push(String(url).trim());

        const { stdout } = await runCommand('yt-dlp', infoArgs, 45000);
        const info = JSON.parse(stdout.split('\n')[0]);
        const isLive = Boolean(info.is_live);

        if (isLive) {
          // Get direct stream URL and record `liveSeconds` via ffmpeg
          const urlArgs = ['-g', '-f', 'b/bv*+ba', '--no-warnings', '--js-runtimes', `node:${process.execPath}`];
          if (cookieFile) urlArgs.push('--cookies', cookieFile);
          urlArgs.push(String(url).trim());
          const { stdout: streamUrlOut } = await runCommand('yt-dlp', urlArgs, 30000);
          const streamUrl = streamUrlOut.trim().split('\n')[0];

          const captureSec = Math.min(120, Math.max(10, Number(liveSeconds) || 30));
          await runCommand(
            'ffmpeg',
            ['-y', '-i', streamUrl, '-t', String(captureSec), '-c:v', 'libx264', '-preset', 'veryfast', '-c:a', 'aac', outPath],
            (captureSec + 40) * 1000
          );

          return sendJson(res, 200, {
            mediaUrl: `/media/${id}.mp4`,
            title: info.title || 'YouTube Live Capture',
            duration: captureSec,
            isLive: true,
          });
        } else {
          const dlArgs = [
            '-f',
            'bv*[height<=720]+ba/b[height<=720]/bv*+ba/b',
            '--merge-output-format',
            'mp4',
            '--no-playlist',
            '--no-warnings',
            '--js-runtimes',
            `node:${process.execPath}`,
            '-o',
            outPath,
          ];
          if (cookieFile) dlArgs.push('--cookies', cookieFile);
          if (info.duration && info.duration > maxMinutes * 60) {
            dlArgs.push('--download-sections', `*0-${maxMinutes * 60}`);
          }
          dlArgs.push(String(url).trim());
          await runCommand('yt-dlp', dlArgs, 180000);

          return sendJson(res, 200, {
            mediaUrl: `/media/${id}.mp4`,
            title: info.title || 'YouTube Video',
            duration: Math.min(Number(info.duration || 60), maxMinutes * 60),
            isLive: false,
          });
        }
      } finally {
        if (cookieFile && fs.existsSync(cookieFile)) fs.unlinkSync(cookieFile);
      }
    }

    // SCHEDULES
    if (req.method === 'GET' && pathname === '/api/schedules') {
      const user = getAuthUser(req);
      if (!user) return sendJson(res, 401, { error: 'Not authenticated' });
      const rows = user.role === 'admin'
        ? db.prepare('SELECT * FROM schedules ORDER BY created_at DESC').all()
        : db.prepare('SELECT * FROM schedules WHERE user_id = ? ORDER BY created_at DESC').all(user.id);
      return sendJson(res, 200, { schedules: rows.map(mapScheduleRow) });
    }

    if (req.method === 'POST' && pathname === '/api/schedules') {
      const user = getAuthUser(req);
      if (!user) return sendJson(res, 401, { error: 'Not authenticated' });
      const body = await readJsonBody(req);
      const id = `sch-${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();

      db.prepare(`
        INSERT INTO schedules (id, user_id, user_email, platform, clip_title, title, description, hashtags, visibility, scheduled_at, status, media_path, oauth_token, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        user.id,
        user.email,
        body.platform || 'youtube',
        body.clipTitle || 'Untitled Clip',
        body.title || 'New Short',
        body.description || '',
        body.hashtags || '#shorts #viral',
        body.visibility || 'public',
        body.scheduledAt || now,
        body.status || 'Scheduled',
        body.mediaPath || '',
        body.oauthToken || '',
        now
      );
      const created = db.prepare('SELECT * FROM schedules WHERE id = ?').get(id);
      return sendJson(res, 201, { schedule: mapScheduleRow(created) });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/schedules/')) {
      const user = getAuthUser(req);
      if (!user) return sendJson(res, 401, { error: 'Not authenticated' });
      const id = pathname.split('/').pop();
      if (user.role === 'admin') {
        db.prepare('DELETE FROM schedules WHERE id = ?').run(id);
      } else {
        db.prepare('DELETE FROM schedules WHERE id = ? AND user_id = ?').run(id, user.id);
      }
      return sendJson(res, 200, { ok: true });
    }

    // Serve static frontend from dist/ when packaged in Electron or production
    if (req.method === 'GET' && !pathname.startsWith('/api/') && !pathname.startsWith('/media/') && fs.existsSync(DIST_DIR)) {
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      let target = path.join(DIST_DIR, rel);
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        target = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(target).toLowerCase();
      const mimeMap = {
        '.html': 'text/html; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.webmanifest': 'application/manifest+json',
        '.json': 'application/json',
      };
      const fileBuf = fs.readFileSync(target);
      res.writeHead(200, {
        'Content-Type': mimeMap[ext] || 'application/octet-stream',
        'Content-Length': fileBuf.length,
      });
      return res.end(fileBuf);
    }

    return sendJson(res, 404, { error: 'Endpoint not found' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Server error' });
  }
});

const LISTEN_PORT = process.env.KLIPCUT_PORT !== undefined ? Number(process.env.KLIPCUT_PORT) : 5174;
server.listen(LISTEN_PORT, '127.0.0.1', () => {
  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : LISTEN_PORT;
  console.log(`KLIPCUT_READY:${actualPort}`);
  console.log(`KlipCut Studio backend (SQLite + MP4 + Scheduler) listening on http://127.0.0.1:${actualPort}`);
});

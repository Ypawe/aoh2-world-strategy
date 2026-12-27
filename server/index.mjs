#!/usr/bin/env node
// Unified Production & Multiplayer Server for Age of History II Web
// Serves:
//  1) Built static frontend (dist/) with gzip compression & Google Sites iframe embed headers
//  2) Authoritative WebSocket dynamic rooms (/ws)
//  3) REST endpoints (/api/health, /api/rooms)

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { RoomManager } from './roomManager.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

const IS_CLOUD = Boolean(process.env.PORT);
const PORT = Number(process.env.PORT || process.env.MP_PORT || 3001);
const HOST = process.env.MP_HOST || (IS_CLOUD ? '0.0.0.0' : '127.0.0.1');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg']);

const manager = new RoomManager();

function applyCommonHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  // Omit X-Frame-Options and Content-Security-Policy frame-ancestors so Google Sites
  // "Embed by URL" and "Embed code" validators both allow full-screen iframe embedding.
}

function serveStaticFile(req, res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  res.setHeader('Content-Type', mime);
  res.setHeader(
    'Cache-Control',
    ext === '.html' ? 'no-cache' : 'public, max-age=86400'
  );

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const acceptEnc = String(req.headers['accept-encoding'] || '');
  if (COMPRESSIBLE.has(ext) && acceptEnc.includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    fs.createReadStream(filePath).pipe(zlib.createGzip({ level: 6 })).pipe(res);
  } else {
    fs.createReadStream(filePath).pipe(res);
  }
}

const server = http.createServer((req, res) => {
  applyCommonHeaders(res);

  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/health') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: true, rooms: manager.rooms.size, uptimeSec: Math.round(process.uptime()) }));
    return;
  }

  if (urlPath === '/api/rooms') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ rooms: manager.getRoomList() }));
    return;
  }

  // Serve built frontend from dist/ when available (Cloud / Production mode)
  if (fs.existsSync(DIST_DIR)) {
    const cleanRel = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
    let candidate = path.join(DIST_DIR, cleanRel === '/' ? 'index.html' : cleanRel);
    if (!candidate.startsWith(DIST_DIR)) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      serveStaticFile(req, res, candidate);
      return;
    }
    // SPA fallback to index.html
    const fallbackIndex = path.join(DIST_DIR, 'index.html');
    if (fs.existsSync(fallbackIndex)) {
      serveStaticFile(req, res, fallbackIndex);
      return;
    }
  }

  res.statusCode = 404;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ error: 'Not found' }));
});

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  const ctx = { roomCode: null, token: null };

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      manager.handleMessage(ws, ctx, msg);
    } catch (err) {
      console.error('[ws] Mesaj hatası:', err);
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'error', message: 'Geçersiz sunucu isteği.' }));
      }
    }
  });

  ws.on('close', () => {
    manager.handleDisconnect(ws, ctx, false);
  });
});

// Keep-alive ping so cloud load balancers (Render / Cloudflare / Railway) never drop idle WebSockets
const pingInterval = setInterval(() => {
  for (const client of wss.clients) {
    if (client.readyState === 1) client.ping();
  }
}, 25000);

server.listen(PORT, HOST, () => {
  console.log(`[aoh2-server] Sunucu hazır: http://${HOST}:${PORT} (WebSocket /ws + SQLite aktif)`);
});

const cleanup = () => {
  clearInterval(pingInterval);
  manager.shutdown();
  process.exit(0);
};
process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

/**
 * Self-Hosted Production Server for Sakhi Solo Female Travel Platform
 *
 * Zero extra npm dependencies required (uses built-in node:http & node:fs).
 * Serves:
 *   - /api/chat        (Gemini 3.5 Flash Lite companion chat proxy)
 *   - /api/hotels      (Real hotel & hostel discovery proxy)
 *   - /api/health      (System, AI, and database health check)
 *   - /api/keep-alive  (Database ping endpoint)
 *   - /                (Built Vite React SPA from dist/)
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import chatHandler from '../api/chat.js';
import hotelsHandler from '../api/hotels.js';
import healthHandler from '../api/health.js';
import keepAliveHandler from '../api/keep-alive.js';
import ttsHandler from '../api/tts.js';
import tripAiHandler from '../api/trip-ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 3000);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

const API_ROUTES = {
  '/api/chat': chatHandler,
  '/api/hotels': hotelsHandler,
  '/api/health': healthHandler,
  '/api/keep-alive': keepAliveHandler,
  '/api/tts': ttsHandler,
  '/api/trip-ai': tripAiHandler
};

function enhanceRes(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json');
    }
    res.end(JSON.stringify(payload));
    return res;
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  // API Routes
  const handler = API_ROUTES[pathname];
  if (handler) {
    try {
      await handler(req, enhanceRes(res));
    } catch (err) {
      console.error(`[Sakhi Server] Error in ${pathname}:`, err);
      enhanceRes(res).status(500).json({ ok: false, error: err.message });
    }
    return;
  }

  // Static files from dist/
  const safePath = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.statusCode = 404;
    res.end('Build not found. Run "npm run build" first.');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Sakhi self-hosted server running at http://0.0.0.0:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});

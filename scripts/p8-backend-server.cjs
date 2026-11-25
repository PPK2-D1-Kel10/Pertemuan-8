/**
 * Backend Tepercaya Pertemuan-8 (Khusus Demo Laptop)
 *
 * Menjalankan dua modul terpisah dalam satu port (127.0.0.1:3002):
 * 1. Modul Validasi Presensi Lokasi (POST /api/attendance/check-in)
 * 2. Modul Klasifikasi Gemini AI Alternatif (POST /api/classify)
 * 3. Health Check (GET /health)
 */

const http = require('node:http');
require('./modules/firebaseBackendAuth.cjs');
const { handleLocationAttendanceCheckIn } = require('./modules/attendanceValidator.cjs');
const { verifyGeminiFreeTierModel, handleLeaveClassify } = require('./modules/geminiClassifier.cjs');

const HOST = process.env.P8_BACKEND_HOST || '127.0.0.1';
const PORT = Number(process.env.P8_BACKEND_PORT || process.env.PORT || 3002);

const ALLOWED_ORIGINS = new Set(
  (
    process.env.P8_ALLOWED_ORIGINS ||
    'http://localhost:8082,http://127.0.0.1:8082,http://localhost:8081,http://127.0.0.1:8081'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

const MAX_BODY_BYTES = 4096;
const RATE_LIMIT_WINDOW_MS = 60000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const rateBuckets = new Map();

function isRateLimited(key) {
  const now = Date.now();
  const recent = (rateBuckets.get(key) || []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateBuckets.set(key, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  return false;
}

function sendJson(res, statusCode, payload, allowedOrigin = null) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    headers['Vary'] = 'Origin';
  }
  res.writeHead(statusCode, headers);
  res.end(JSON.stringify(payload));
}

function readRequestBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let oversized = false;
    req.on('data', (chunk) => {
      if (oversized) return;
      total += chunk.length;
      if (total > maxBytes) {
        oversized = true;
        const err = new Error('Payload melebihi batas ukuran maksimum (4KB).');
        err.statusCode = 413;
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!oversized) resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const isOriginAllowed = !origin || ALLOWED_ORIGINS.has(origin);
  const corsOrigin = origin && isOriginAllowed ? origin : null;

  if (origin && !isOriginAllowed) {
    sendJson(res, 403, { error: 'Origin tidak diizinkan oleh kebijakan CORS backend Pertemuan-8.' });
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      ...(corsOrigin ? { 'Access-Control-Allow-Origin': corsOrigin, Vary: 'Origin' } : {}),
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    const state = await verifyGeminiFreeTierModel(false);
    sendJson(
      res,
      200,
      {
        status: 'ok',
        service: 'praktiKu-p8-backend',
        locationValidationReady: true,
        geminiConnected: state.geminiConnected,
        model: state.model,
        mode: state.geminiConnected ? 'gemini_live' : 'unavailable',
        error: state.lastError,
        uptime: process.uptime(),
      },
      corsOrigin
    );
    return;
  }

  if (req.method === 'POST' && req.url === '/api/attendance/check-in') {
    try {
      const rawBody = await readRequestBody(req);
      await handleLocationAttendanceCheckIn(req, res, { rawBody, corsOrigin, sendJson, isRateLimited });
    } catch (err) {
      const code = err.statusCode || 502;
      sendJson(res, code, { error: err.message || 'Gagal memproses presensi berbasis lokasi.' }, corsOrigin);
    }
    return;
  }

  if (req.method === 'POST' && req.url === '/api/classify') {
    try {
      const rawBody = await readRequestBody(req);
      await handleLeaveClassify(req, res, { rawBody, corsOrigin, sendJson, isRateLimited });
    } catch (err) {
      const code = err.statusCode || 502;
      sendJson(res, code, { error: err.message || 'Gagal memproses klasifikasi Gemini.', status: 'failed' }, corsOrigin);
    }
    return;
  }

  sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' }, corsOrigin);
});

if (require.main === module) {
  server.listen(PORT, HOST, async () => {
    const state = await verifyGeminiFreeTierModel(true);
    console.log(`[P8 Backend] Berjalan di http://${HOST}:${PORT}`);
    console.log(`[P8 Backend] Modul Presensi Lokasi : AKTIF (/api/attendance/check-in)`);
    console.log(
      `[P8 Backend] Modul Gemini AI       : ${state.geminiConnected ? `TERHUBUNG (${state.model})` : `BELUM TERHUBUNG (${state.lastError})`}`
    );
  });
}

module.exports = server;

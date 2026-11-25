const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..');

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

loadEnv(path.join(ROOT_DIR, '.env'));

const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FS_EMU = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const PROJECT_ID = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'zerovaapp';
const API_KEY = process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'demo-api-key';
const TEST_PORT = 3012;
const BACKEND_URL = `http://127.0.0.1:${TEST_PORT}`;

async function authPost(endpoint, payload) {
  const resp = await fetch(
    `http://${AUTH_EMU}/identitytoolkit.googleapis.com/v1/${endpoint}?key=${encodeURIComponent(API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  return { status: resp.status, data: await resp.json().catch(() => ({})) };
}

async function ensureAuthAccount(email, password) {
  const signup = await authPost('accounts:signUp', { email, password, returnSecureToken: true });
  if (signup.status === 200) return { uid: signup.data.localId, idToken: signup.data.idToken };
  const signin = await authPost('accounts:signInWithPassword', { email, password, returnSecureToken: true });
  if (signin.status !== 200) {
    throw new Error(`Gagal login/signup emulator untuk ${email}: ${JSON.stringify(signin.data)}`);
  }
  return { uid: signin.data.localId, idToken: signin.data.idToken };
}

async function setFsDoc(docPath, fields) {
  const url = `http://${FS_EMU}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${docPath}`;
  const resp = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields }),
  });
  if (!resp.ok) {
    throw new Error(`Gagal set dokumen emulator ${docPath}: ${resp.status} ${await resp.text()}`);
  }
}

async function getFsCollection(colPath) {
  const url = `http://${FS_EMU}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${colPath}`;
  const resp = await fetch(url, { headers: { Authorization: 'Bearer owner' } });
  const data = await resp.json().catch(() => ({}));
  return data.documents || [];
}

async function waitForHealth() {
  for (let i = 0; i < 30; i += 1) {
    try {
      const resp = await fetch(`${BACKEND_URL}/health`);
      if (resp.ok) return await resp.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Backend server test port 3012 gagal merespons /health');
}

async function checkIn(idToken, body) {
  const resp = await fetch(`${BACKEND_URL}/api/attendance/check-in`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
      Origin: 'http://localhost:8082',
    },
    body: JSON.stringify(body),
  });
  return { status: resp.status, data: await resp.json().catch(() => ({})) };
}

async function run() {
  console.log('=== INTEGRATION TEST BACKEND PERTEMUAN 8 (PORT 3012 + EMULATOR) ===\n');

  const credPath = path.join(ROOT_DIR, '.demo-credentials.local');
  const creds = fs.existsSync(credPath) ? JSON.parse(fs.readFileSync(credPath, 'utf8')) : {};
  const asistenEmail = creds?.asisten?.email || 'asisten.backend.test@praktiku.test';
  const asistenPassword = creds?.asisten?.password || 'TestAsisten123!';

  const asisten = await ensureAuthAccount(asistenEmail, asistenPassword);
  const praktikanOk = await ensureAuthAccount('praktikan.ok@praktiku.test', 'TestPass123!');
  const praktikanConcurrent = await ensureAuthAccount('praktikan.conc@praktiku.test', 'TestPass123!');
  const praktikanLeave = await ensureAuthAccount('praktikan.leave@praktiku.test', 'TestPass123!');
  const praktikanUnenrolled = await ensureAuthAccount('praktikan.noenroll@praktiku.test', 'TestPass123!');

  await setFsDoc(`pertemuan8Data/app/users/${asisten.uid}`, {
    uid: { stringValue: asisten.uid },
    name: { stringValue: 'Asisten Trusted Backend' },
    email: { stringValue: asistenEmail },
    role: { stringValue: 'asisten' },
  });
  for (const [label, userObj] of [
    ['Praktikan Valid', praktikanOk],
    ['Praktikan Concurrency', praktikanConcurrent],
    ['Praktikan Izin Disetujui', praktikanLeave],
    ['Praktikan Tidak Terdaftar', praktikanUnenrolled],
  ]) {
    await setFsDoc(`pertemuan8Data/app/users/${userObj.uid}`, {
      uid: { stringValue: userObj.uid },
      name: { stringValue: label },
      email: { stringValue: `${label.toLowerCase().replace(/\s+/g, '.')}@praktiku.test` },
      role: { stringValue: 'praktikan' },
    });
  }

  const classId = 'cls-backend-1';
  const openSessionId = 'ses-open-1';
  const scheduledSessionId = 'ses-sched-1';
  const closedSessionId = 'ses-closed-1';
  const labLat = -6.200000;
  const labLon = 106.800000;

  await setFsDoc(`pertemuan8Data/app/classes/${classId}`, {
    name: { stringValue: 'Kelas Backend Uji' },
    practicumName: { stringValue: 'Praktikum Backend' },
    assistantUid: { stringValue: asisten.uid },
  });

  const makeSessionFields = (status) => ({
    classId: { stringValue: classId },
    className: { stringValue: 'Kelas Backend Uji' },
    practicumName: { stringValue: 'Praktikum Backend' },
    assistantUid: { stringValue: asisten.uid },
    date: { stringValue: '2026-11-26' },
    startTime: { stringValue: '09:00' },
    endTime: { stringValue: '11:00' },
    status: { stringValue: status },
    labName: { stringValue: 'Lab Uji Server' },
    labLatitude: { doubleValue: labLat },
    labLongitude: { doubleValue: labLon },
    radiusMeters: { doubleValue: 100 },
    maxAccuracyMeters: { doubleValue: 50 },
  });

  await setFsDoc(`pertemuan8Data/app/sessions/${openSessionId}`, makeSessionFields('open'));
  await setFsDoc(`pertemuan8Data/app/sessions/${scheduledSessionId}`, makeSessionFields('scheduled'));
  await setFsDoc(`pertemuan8Data/app/sessions/${closedSessionId}`, makeSessionFields('closed'));

  for (const userObj of [praktikanOk, praktikanConcurrent, praktikanLeave]) {
    await setFsDoc(`pertemuan8Data/app/enrollments/${classId}_${userObj.uid}`, {
      classId: { stringValue: classId },
      studentUid: { stringValue: userObj.uid },
    });
  }

  await setFsDoc(`pertemuan8Data/app/leaveRequests/${openSessionId}_${praktikanLeave.uid}`, {
    sessionId: { stringValue: openSessionId },
    studentUid: { stringValue: praktikanLeave.uid },
    status: { stringValue: 'approved' },
    reason: { stringValue: 'Sakit rawat inap (uji)' },
  });

  const backendProc = spawn(process.execPath, [path.join(ROOT_DIR, 'scripts', 'p8-backend-server.cjs')], {
    env: {
      ...process.env,
      P8_BACKEND_PORT: String(TEST_PORT),
      FIREBASE_TRUSTED_EMAIL: asistenEmail,
      FIREBASE_TRUSTED_PASSWORD: asistenPassword,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let results = [];
  async function runCase(id, name, fn) {
    try {
      await fn();
      results.push({ id, status: 'PASS' });
      console.log(`[PASS] ${id}: ${name}`);
    } catch (err) {
      results.push({ id, status: 'FAIL', error: err.message });
      console.error(`[FAIL] ${id}: ${name} -> ${err.message}`);
    }
  }

  try {
    const health = await waitForHealth();

    await runCase('TC-HEALTH', 'Endpoint /health backend Pertemuan-8 aktif dengan validasi lokasi siap', async () => {
      assert.equal(health.status, 'ok');
      assert.equal(health.locationValidationReady, true);
    });

    await runCase('TC-12', 'Check-in valid dalam radius dengan akurasi tajam berhasil (HTTP 201)', async () => {
      const res = await checkIn(praktikanOk.idToken, {
        sessionId: openSessionId,
        latitude: labLat + 0.0003,
        longitude: labLon,
        accuracyMeters: 12,
        timestampMs: Date.now(),
      });
      assert.equal(res.status, 201, JSON.stringify(res.data));
      assert.equal(res.data.locationValidated, true);
      assert.equal(res.data.status, 'hadir');
      assert.ok(typeof res.data.distanceMeters === 'number' && res.data.distanceMeters < 100);
    });

    await runCase('TC-13', 'Check-in di luar radius ditolak backend (HTTP 422)', async () => {
      const res = await checkIn(praktikanConcurrent.idToken, {
        sessionId: openSessionId,
        latitude: labLat + 0.003,
        longitude: labLon,
        accuracyMeters: 10,
        timestampMs: Date.now(),
      });
      assert.equal(res.status, 422, JSON.stringify(res.data));
      assert.match(res.data.error, /luar radius/i);
    });

    await runCase('TC-14', 'Check-in akurasi buruk (>50m) dan lokasi kedaluwarsa ditolak backend', async () => {
      const poor = await checkIn(praktikanConcurrent.idToken, {
        sessionId: openSessionId,
        latitude: labLat,
        longitude: labLon,
        accuracyMeters: 140,
        timestampMs: Date.now(),
      });
      assert.equal(poor.status, 422, JSON.stringify(poor.data));

      const stale = await checkIn(praktikanConcurrent.idToken, {
        sessionId: openSessionId,
        latitude: labLat,
        longitude: labLon,
        accuracyMeters: 10,
        timestampMs: Date.now() - 240_000,
      });
      assert.equal(stale.status, 400, JSON.stringify(stale.data));
    });

    await runCase('TC-15', 'Check-in pada sesi scheduled atau closed ditolak (HTTP 400)', async () => {
      const schedRes = await checkIn(praktikanOk.idToken, {
        sessionId: scheduledSessionId,
        latitude: labLat,
        longitude: labLon,
        accuracyMeters: 10,
        timestampMs: Date.now(),
      });
      assert.equal(schedRes.status, 400);

      const closedRes = await checkIn(praktikanOk.idToken, {
        sessionId: closedSessionId,
        latitude: labLat,
        longitude: labLon,
        accuracyMeters: 10,
        timestampMs: Date.now(),
      });
      assert.equal(closedRes.status, 400);
    });

    await runCase('TC-16', 'Praktikan tidak terdaftar pada kelas ditolak (HTTP 403)', async () => {
      const res = await checkIn(praktikanUnenrolled.idToken, {
        sessionId: openSessionId,
        latitude: labLat,
        longitude: labLon,
        accuracyMeters: 10,
        timestampMs: Date.now(),
      });
      assert.equal(res.status, 403);
    });

    await runCase('TC-20', 'Backend mengabaikan distanceMeters, isWithinRadius, role, dan uid palsu dari klien', async () => {
      const spoofed = await checkIn(praktikanConcurrent.idToken, {
        sessionId: openSessionId,
        latitude: labLat + 0.005, // ~555m di luar radius!
        longitude: labLon,
        accuracyMeters: 8,
        timestampMs: Date.now(),
        distanceMeters: 1,
        isWithinRadius: true,
        locationValidated: true,
        role: 'asisten',
        studentUid: 'forged_uid',
      });
      assert.equal(spoofed.status, 422);
      assert.ok(spoofed.data.distanceMeters > 400);
    });

    await runCase('TC-21', 'Dua request check-in bersamaan menghasilkan tepat 1 sukses (201) dan 1 ditolak (409)', async () => {
      const payload = {
        sessionId: openSessionId,
        latitude: labLat + 0.0002,
        longitude: labLon,
        accuracyMeters: 10,
        timestampMs: Date.now(),
      };
      const [r1, r2] = await Promise.all([
        checkIn(praktikanConcurrent.idToken, payload),
        checkIn(praktikanConcurrent.idToken, payload),
      ]);
      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [201, 409]);

      const docs = await getFsCollection('pertemuan8Data/app/attendance');
      const matches = docs.filter((d) => d.name.endsWith(`/${openSessionId}_${praktikanConcurrent.uid}`));
      assert.equal(matches.length, 1);
    });

    await runCase('TC-21B', 'Transaksi ACID konsisten saat penutupan sesi berpacu dengan check-in', async () => {
      const raceSessionId = 'ses-race-close-1';
      await setFsDoc(`pertemuan8Data/app/sessions/${raceSessionId}`, makeSessionFields('open'));
      const closeUrl = `http://${FS_EMU}/v1/projects/${PROJECT_ID}/databases/(default)/documents/pertemuan8Data/app/sessions/${raceSessionId}?updateMask.fieldPaths=status`;
      const [checkRes, closeResp] = await Promise.all([
        checkIn(praktikanOk.idToken, {
          sessionId: raceSessionId,
          latitude: labLat,
          longitude: labLon,
          accuracyMeters: 10,
          timestampMs: Date.now(),
        }),
        fetch(closeUrl, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
          body: JSON.stringify({ fields: { status: { stringValue: 'closed' } } }),
        }),
      ]);
      assert.equal(closeResp.ok, true);
      // Harus berupa hasil deterministik: 201 (sebelum tutup), 400 (sesudah tutup), atau 409 (ABORTED konflik transaksi)
      assert.ok([201, 400, 409].includes(checkRes.status), `Unexpected status: ${checkRes.status}`);

      // Check-in setelah sesi pasti tertutup wajib selalu ditolak 400/409
      const afterClose = await checkIn(praktikanConcurrent.idToken, {
        sessionId: raceSessionId,
        latitude: labLat,
        longitude: labLon,
        accuracyMeters: 10,
        timestampMs: Date.now(),
      });
      assert.equal(afterClose.status, 400, JSON.stringify(afterClose.data));
    });

    await runCase('TC-22', 'Praktikan dengan izin approved ditolak check-in (HTTP 409) & CORS tidak dikenal diblokir', async () => {
      const leaveRes = await checkIn(praktikanLeave.idToken, {
        sessionId: openSessionId,
        latitude: labLat,
        longitude: labLon,
        accuracyMeters: 10,
        timestampMs: Date.now(),
      });
      assert.equal(leaveRes.status, 409);

      const badOrigin = await fetch(`${BACKEND_URL}/health`, {
        headers: { Origin: 'https://evil-domain.example' },
      });
      assert.equal(badOrigin.status, 403);
    });

    await runCase('TC-24', 'Endpoint /api/classify Gemini AI kompatibel dengan namespace pertemuan8Data/app', async () => {
      const leaveDocId = `${scheduledSessionId}_${praktikanOk.uid}`;
      await setFsDoc(`pertemuan8Data/app/leaveRequests/${leaveDocId}`, {
        sessionId: { stringValue: scheduledSessionId },
        studentUid: { stringValue: praktikanOk.uid },
        status: { stringValue: 'pending' },
        reason: { stringValue: 'Demam tinggi dan surat dokter istirahat 2 hari (fiktif uji)' },
      });

      const resp = await fetch(`${BACKEND_URL}/api/classify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${praktikanOk.idToken}`,
          Origin: 'http://localhost:8082',
        },
        body: JSON.stringify({
          leaveId: leaveDocId,
          reason: 'Demam tinggi dan surat dokter istirahat 2 hari (fiktif uji)',
        }),
      });
      const body = await resp.json().catch(() => ({}));
      if (health.geminiConnected) {
        assert.equal(resp.status, 200, JSON.stringify(body));
        assert.equal(body.status, 'success', JSON.stringify(body));
        assert.ok(body.category);
      } else {
        assert.equal(resp.status, 503, JSON.stringify(body));
        console.log('  [INFO] Gemini tidak aktif/rate-limit saat tes; fallback 503 terverifikasi aman.');
      }
    });
  } finally {
    backendProc.kill('SIGTERM');
  }

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\nRingkasan Backend P8: ${passed} PASS, ${failed} FAIL (Total ${results.length})`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal test-p8-backend error:', err);
  process.exit(1);
});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { initializeApp, deleteApp } = require('firebase/app');
const { getAuth, signInWithEmailAndPassword } = require('firebase/auth');
const {
  getFirestore,
  doc,
  setDoc,
  updateDoc,
  onSnapshot,
  collection,
  query,
  where,
} = require('firebase/firestore');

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

const credPath = path.join(ROOT_DIR, '.demo-credentials.local');
const creds = JSON.parse(fs.readFileSync(credPath, 'utf8'));

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'zerovaapp',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const BACKEND_URL = 'http://127.0.0.1:3002';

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

async function expectDenied(promise, label) {
  let denied = false;
  try {
    await promise;
  } catch (err) {
    const msg = String(err?.code || err?.message || '');
    if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED')) {
      denied = true;
    } else {
      throw new Error(`${label} gagal bukan karena permission-denied: ${msg}`);
    }
  }
  assert.equal(denied, true, `${label} seharusnya ditolak Firestore Rules`);
}

async function run() {
  console.log('=== PENGUJIAN CLOUD FIRESTORE & BACKEND LIVE (KOORDINAT SINTETIS) ===\n');

  const healthResp = await fetch(`${BACKEND_URL}/health`);
  const health = await healthResp.json();
  assert.equal(healthResp.status, 200);
  assert.equal(health.locationValidationReady, true);
  console.log(`[PASS] CLOUD-HEALTH: Backend 127.0.0.1:3002 aktif (Gemini: ${health.geminiConnected ? health.model : 'offline'})`);

  const asistenApp = initializeApp(firebaseConfig, 'cloud-asisten');
  const praktikanApp = initializeApp(firebaseConfig, 'cloud-praktikan');

  const results = [];
  async function check(id, name, fn) {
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
    const asistenCred = await signInWithEmailAndPassword(
      getAuth(asistenApp),
      creds.asisten.email,
      creds.asisten.password
    );
    const praktikanCred = await signInWithEmailAndPassword(
      getAuth(praktikanApp),
      creds.praktikan.email,
      creds.praktikan.password
    );

    const asistenDb = getFirestore(asistenApp);
    const praktikanDb = getFirestore(praktikanApp);
    const asistenToken = await asistenCred.user.getIdToken();
    const praktikanToken = await praktikanCred.user.getIdToken();

    const runSuffix = Date.now();
    const classId = 'cls-p8-demo';
    const synSession1 = `ses-p8-verify-ok-${runSuffix}`;
    const synSession2 = `ses-p8-verify-race-${runSuffix}`;
    // Koordinat uji sintetis murni (bukan koordinat UNDIP / pribadi)
    const synLat = -6.200000;
    const synLon = 106.800000;

    await check('CLOUD-01', 'Login Cloud berhasil & Asisten membuat sesi dengan konfigurasi lab sintetis', async () => {
      await setDoc(doc(asistenDb, 'pertemuan8Data/app/sessions', synSession1), {
        classId,
        className: 'Kelas A - Pertemuan 8',
        practicumName: '[UJI-CLOUD-SINTETIS] Verifikasi Lokasi',
        assistantUid: asistenCred.user.uid,
        assistantName: asistenCred.user.displayName || 'Asisten Demo',
        date: '2026-11-26',
        startTime: '08:00',
        endTime: '10:00',
        status: 'scheduled',
        labName: 'Lab Uji Sintetis',
        labLatitude: synLat,
        labLongitude: synLon,
        radiusMeters: 100,
        maxAccuracyMeters: 50,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await updateDoc(doc(asistenDb, 'pertemuan8Data/app/sessions', synSession1), {
        status: 'open',
        updatedAt: new Date().toISOString(),
      });
    });

    await check('CLOUD-02', 'Rules mengunci koordinat lab setelah sesi dibuka & memblokir direct write client / role spoofing', async () => {
      await expectDenied(
        updateDoc(doc(asistenDb, 'pertemuan8Data/app/sessions', synSession1), { labLatitude: -6.21 }),
        'Asisten edit lab setelah open'
      );
      await expectDenied(
        updateDoc(doc(praktikanDb, 'pertemuan8Data/app/users', praktikanCred.user.uid), { role: 'asisten' }),
        'Praktikan naikkan role'
      );
      await expectDenied(
        setDoc(doc(praktikanDb, 'pertemuan8Data/app/attendance', `${synSession1}_${praktikanCred.user.uid}`), {
          sessionId: synSession1,
          studentUid: praktikanCred.user.uid,
          status: 'hadir',
          locationValidated: true,
        }),
        'Direct write attendance oleh Praktikan'
      );
    });

    await check('CLOUD-03', 'Backend menolak ID token role Asisten (403), akurasi buruk (422), luar radius (422), dan spoofing payload', async () => {
      const asisTry = await checkIn(asistenToken, {
        sessionId: synSession1,
        latitude: synLat,
        longitude: synLon,
        accuracyMeters: 10,
        timestampMs: Date.now(),
      });
      assert.equal(asisTry.status, 403, JSON.stringify(asisTry.data));

      const poorAcc = await checkIn(praktikanToken, {
        sessionId: synSession1,
        latitude: synLat,
        longitude: synLon,
        accuracyMeters: 120,
        timestampMs: Date.now(),
      });
      assert.equal(poorAcc.status, 422, JSON.stringify(poorAcc.data));

      const spoofOutside = await checkIn(praktikanToken, {
        sessionId: synSession1,
        latitude: synLat + 0.004,
        longitude: synLon,
        accuracyMeters: 10,
        timestampMs: Date.now(),
        distanceMeters: 1,
        isWithinRadius: true,
        role: 'asisten',
        studentUid: 'forged_uid',
      });
      assert.equal(spoofOutside.status, 422, JSON.stringify(spoofOutside.data));
      assert.ok(spoofOutside.data.distanceMeters > 300);
    });

    await check('CLOUD-04', 'Check-in sintetis dalam radius tersimpan ke Cloud Firestore & terbaca real-time di Rekap Asisten', async () => {
      let seenRealtime = false;
      const unsubPromise = new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('Timeout onSnapshot Rekap Asisten Cloud')), 10000);
        const q = query(
          collection(asistenDb, 'pertemuan8Data/app/attendance'),
          where('sessionId', '==', synSession1)
        );
        const unsub = onSnapshot(
          q,
          (snap) => {
            const found = snap.docs.find((d) => d.id === `${synSession1}_${praktikanCred.user.uid}`);
            if (found && found.data().locationValidated === true) {
              seenRealtime = true;
              clearTimeout(t);
              unsub();
              resolve();
            }
          },
          reject
        );
      });

      const okRes = await checkIn(praktikanToken, {
        sessionId: synSession1,
        latitude: synLat + 0.0003,
        longitude: synLon,
        accuracyMeters: 12,
        timestampMs: Date.now(),
      });
      assert.equal(okRes.status, 201, JSON.stringify(okRes.data));
      assert.equal(okRes.data.locationValidated, true);

      await unsubPromise;
      assert.equal(seenRealtime, true);

      // Uji penolakan presensi ganda (409)
      const dupRes = await checkIn(praktikanToken, {
        sessionId: synSession1,
        latitude: synLat + 0.0003,
        longitude: synLon,
        accuracyMeters: 12,
        timestampMs: Date.now(),
      });
      assert.equal(dupRes.status, 409, JSON.stringify(dupRes.data));
    });

    await check('CLOUD-05', 'Transaksi ACID konsisten saat penutupan sesi bersamaan dengan check-in & check-in setelah tutup ditolak', async () => {
      await setDoc(doc(asistenDb, 'pertemuan8Data/app/sessions', synSession2), {
        classId,
        className: 'Kelas A - Pertemuan 8',
        practicumName: '[UJI-CLOUD-SINTETIS] Race Tutup Sesi',
        assistantUid: asistenCred.user.uid,
        assistantName: asistenCred.user.displayName || 'Asisten Demo',
        date: '2026-11-26',
        startTime: '11:00',
        endTime: '12:00',
        status: 'scheduled',
        labName: 'Lab Uji Race',
        labLatitude: synLat,
        labLongitude: synLon,
        radiusMeters: 100,
        maxAccuracyMeters: 50,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      await updateDoc(doc(asistenDb, 'pertemuan8Data/app/sessions', synSession2), {
        status: 'open',
        updatedAt: new Date().toISOString(),
      });

      const [raceCheck, raceClose] = await Promise.all([
        checkIn(praktikanToken, {
          sessionId: synSession2,
          latitude: synLat,
          longitude: synLon,
          accuracyMeters: 10,
          timestampMs: Date.now(),
        }),
        updateDoc(doc(asistenDb, 'pertemuan8Data/app/sessions', synSession2), {
          status: 'closed',
          updatedAt: new Date().toISOString(),
        }),
      ]);
      assert.equal(raceClose, undefined);
      assert.ok([201, 400, 409].includes(raceCheck.status), `Status race tak terduga: ${raceCheck.status}`);

      // Tutup sesi pertama juga & pastikan check-in setelah tutup ditolak
      await updateDoc(doc(asistenDb, 'pertemuan8Data/app/sessions', synSession1), { status: 'closed' });
      const closedTry = await checkIn(praktikanToken, {
        sessionId: synSession1,
        latitude: synLat,
        longitude: synLon,
        accuracyMeters: 10,
        timestampMs: Date.now(),
      });
      assert.equal(closedTry.status, 400, JSON.stringify(closedTry.data));
    });

    await check('CLOUD-06', 'Pengajuan izin & Gemini AI klasifikasi live bekerja pada Cloud pertemuan8Data/app', async () => {
      const leaveId = `${synSession2}_${praktikanCred.user.uid}`;
      const reason = 'Sakit demam dan istirahat sesuai saran dokter (data uji fiktif)';
      await setDoc(doc(praktikanDb, 'pertemuan8Data/app/leaveRequests', leaveId), {
        sessionId: synSession2,
        classId,
        className: 'Kelas A - Pertemuan 8',
        practicumName: '[UJI-CLOUD-SINTETIS] Race Tutup Sesi',
        sessionDate: '2026-11-26',
        studentUid: praktikanCred.user.uid,
        studentName: praktikanCred.user.displayName || 'Praktikan Demo',
        studentEmail: creds.praktikan.email,
        reason,
        status: 'pending',
        aiStatus: 'pending',
        submittedAt: new Date().toISOString(),
      });

      const aiResp = await fetch(`${BACKEND_URL}/api/classify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${praktikanToken}`,
          Origin: 'http://localhost:8082',
        },
        body: JSON.stringify({ leaveId, reason }),
      });
      const aiData = await aiResp.json();
      assert.equal(aiResp.status, 200, JSON.stringify(aiData));
      assert.equal(aiData.status, 'success');
      assert.equal(aiData.persistedByBackend, true);
      assert.ok(aiData.category);
    });
  } finally {
    await Promise.all([deleteApp(asistenApp), deleteApp(praktikanApp)]);
  }

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\nRingkasan Uji Cloud (Sintetis + Rules + Gemini): ${passed} PASS, ${failed} FAIL (Total ${results.length})`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal test-p8-cloud error:', err);
  process.exit(1);
});

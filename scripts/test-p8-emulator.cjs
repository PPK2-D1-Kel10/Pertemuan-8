const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { initializeApp, deleteApp } = require('firebase/app');
const {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} = require('firebase/auth');
const {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  setDoc,
  updateDoc,
  getDoc,
  onSnapshot,
  collection,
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

const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FS_EMU = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const PROJECT_ID = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'zerovaapp';
const API_KEY = process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'demo-api-key';

const [authHost, authPortStr] = AUTH_EMU.split(':');
const [fsHost, fsPortStr] = FS_EMU.split(':');

async function seedEmulatorUserDoc(uid, data) {
  // Gunakan bypass token 'owner' pada Firestore Emulator untuk menyiapkan profil Asisten awal
  const url = `http://${FS_EMU}/v1/projects/${PROJECT_ID}/databases/(default)/documents/pertemuan8Data/app/users?documentId=${encodeURIComponent(uid)}`;
  const fields = {
    uid: { stringValue: uid },
    name: { stringValue: data.name },
    email: { stringValue: data.email },
    role: { stringValue: data.role },
    nim: { stringValue: data.nim || '' },
  };
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer owner',
    },
    body: JSON.stringify({ fields }),
  });
  if (!resp.ok && resp.status !== 409) {
    throw new Error(`Gagal seed user emulator ${uid}: ${resp.status}`);
  }
}

async function seedLegacyDoc(docPath, fields) {
  const parts = docPath.split('/');
  const docId = parts.pop();
  const colPath = parts.join('/');
  const url = `http://${FS_EMU}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${colPath}?documentId=${encodeURIComponent(docId)}`;
  await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer owner',
    },
    body: JSON.stringify({ fields }),
  });
}

async function expectPermissionDenied(promise, label) {
  let denied = false;
  try {
    await promise;
  } catch (err) {
    if (String(err?.code || err?.message).includes('permission-denied') || String(err?.message).includes('PERMISSION_DENIED')) {
      denied = true;
    } else {
      throw new Error(`${label} gagal dengan error tak terduga: ${err?.code || err?.message}`);
    }
  }
  assert.equal(denied, true, `${label} seharusnya ditolak Firestore Security Rules (permission-denied)`);
}

function makeClient(name) {
  const app = initializeApp(
    { apiKey: API_KEY, authDomain: `${PROJECT_ID}.firebaseapp.com`, projectId: PROJECT_ID },
    name
  );
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${authHost}:${Number(authPortStr)}`, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, fsHost, Number(fsPortStr));
  return { app, auth, db };
}

async function ensureAuthUser(auth, email, password) {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    return cred.user;
  } catch {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
  }
}

async function run() {
  console.log('=== EMULATOR SECURITY RULES & REALTIME SYNC TEST (PERTEMUAN 8) ===\n');

  const asistenClient = makeClient('emu-asisten');
  const praktikanClient = makeClient('emu-praktikan');
  const otherClient = makeClient('emu-other');

  const asistenUser = await ensureAuthUser(asistenClient.auth, 'asisten.emu@praktiku.test', 'TestPass123!');
  const praktikanUser = await ensureAuthUser(praktikanClient.auth, 'praktikan.emu@praktiku.test', 'TestPass123!');
  const otherUser = await ensureAuthUser(otherClient.auth, 'other.emu@praktiku.test', 'TestPass123!');

  await seedEmulatorUserDoc(asistenUser.uid, {
    name: 'Asisten Emulator',
    email: 'asisten.emu@praktiku.test',
    role: 'asisten',
  });
  await seedEmulatorUserDoc(praktikanUser.uid, {
    name: 'Praktikan Emulator',
    email: 'praktikan.emu@praktiku.test',
    role: 'praktikan',
    nim: '24060122140001',
  });
  await seedEmulatorUserDoc(otherUser.uid, {
    name: 'Praktikan Lain',
    email: 'other.emu@praktiku.test',
    role: 'praktikan',
    nim: '24060122140002',
  });

  // Seed legacy & sprint2 collections to test non-interference (TC-25)
  await seedLegacyDoc('mahasiswa/mhs-legacy-1', { nama: { stringValue: 'Legacy User' } });
  await seedLegacyDoc('sprint2Data/app/sessions/s2-legacy-1', {
    practicumName: { stringValue: 'Sprint 2 Sesi' },
    status: { stringValue: 'open' },
  });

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

  const classId = 'cls-emu-1';
  const sessionId = 'ses-emu-1';
  const testLat = -6.2;
  const testLon = 106.8;

  await check('TC-17', 'Asisten membuat kelas, sesi scheduled dengan lab config valid, lalu mengunci koordinat saat dibuka', async () => {
    await setDoc(doc(asistenClient.db, 'pertemuan8Data/app/classes', classId), {
      name: 'Kelas P8 Uji',
      practicumName: 'Praktikum PPK',
      assistantUid: asistenUser.uid,
      assistantName: 'Asisten Emulator',
      createdAt: new Date().toISOString(),
    });

    await setDoc(doc(asistenClient.db, 'pertemuan8Data/app/sessions', sessionId), {
      classId,
      className: 'Kelas P8 Uji',
      practicumName: 'Praktikum PPK',
      assistantUid: asistenUser.uid,
      date: '2026-11-26',
      startTime: '08:00',
      endTime: '10:00',
      status: 'scheduled',
      labName: 'Lab Komputer Uji',
      labLatitude: testLat,
      labLongitude: testLon,
      radiusMeters: 100,
      maxAccuracyMeters: 50,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Buka sesi
    await updateDoc(doc(asistenClient.db, 'pertemuan8Data/app/sessions', sessionId), {
      status: 'open',
      updatedAt: new Date().toISOString(),
    });

    // Setelah dibuka, mengubah koordinat lab wajib ditolak rules
    await expectPermissionDenied(
      updateDoc(doc(asistenClient.db, 'pertemuan8Data/app/sessions', sessionId), {
        labLatitude: -6.21,
      }),
      'Update koordinat setelah sesi open'
    );
  });

  await check('TC-18', 'Praktikan tidak dapat mengubah role, kelas, maupun koordinat/radius lab sesi', async () => {
    await expectPermissionDenied(
      updateDoc(doc(praktikanClient.db, 'pertemuan8Data/app/users', praktikanUser.uid), {
        role: 'asisten',
      }),
      'Eskalasi role oleh praktikan'
    );
    await expectPermissionDenied(
      updateDoc(doc(praktikanClient.db, 'pertemuan8Data/app/sessions', sessionId), {
        labLatitude: -6.22,
        radiusMeters: 5000,
      }),
      'Edit koordinat lab oleh praktikan'
    );
    await expectPermissionDenied(
      setDoc(doc(praktikanClient.db, 'pertemuan8Data/app/classes', 'cls-forged'), {
        name: 'Kelas Palsu',
        practicumName: 'Palsu',
        assistantUid: praktikanUser.uid,
      }),
      'Buat kelas oleh praktikan'
    );
  });

  await check('TC-19', 'Praktikan diblokir menulis langsung ke koleksi attendance (wajib via backend)', async () => {
    const attId = `${sessionId}_${praktikanUser.uid}`;
    await expectPermissionDenied(
      setDoc(doc(praktikanClient.db, 'pertemuan8Data/app/attendance', attId), {
        sessionId,
        studentUid: praktikanUser.uid,
        studentName: 'Praktikan Emulator',
        studentEmail: 'praktikan.emu@praktiku.test',
        studentId: '24060122140001',
        attendanceTime: '08:05:00 WIB',
        status: 'hadir',
        locationValidated: true,
        distanceMeters: 0,
      }),
      'Direct write attendance oleh praktikan'
    );
  });

  await check('TC-22B', 'Praktikan tidak dapat membaca dokumen presensi mahasiswa lain', async () => {
    // Asisten (backend) menulis presensi untuk otherUser
    const otherAttId = `${sessionId}_${otherUser.uid}`;
    await setDoc(doc(asistenClient.db, 'pertemuan8Data/app/attendance', otherAttId), {
      sessionId,
      studentUid: otherUser.uid,
      studentName: 'Praktikan Lain',
      studentEmail: 'other.emu@praktiku.test',
      studentId: '24060122140002',
      attendanceTime: '08:06:00 WIB',
      status: 'hadir',
      locationValidated: true,
      distanceMeters: 10,
    });

    // Praktikan A mencoba get dokumen presensi Praktikan B -> ditolak
    await expectPermissionDenied(
      getDoc(doc(praktikanClient.db, 'pertemuan8Data/app/attendance', otherAttId)),
      'Baca presensi mahasiswa lain'
    );
  });

  await check('TC-23', 'Listener onSnapshot real-time menerima perubahan status sesi pada pertemuan8Data/app', async () => {
    let seenClosed = false;
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        unsub();
        reject(new Error('Timeout menunggu update onSnapshot'));
      }, 6000);

      const unsub = onSnapshot(collection(praktikanClient.db, 'pertemuan8Data/app/sessions'), (snap) => {
        for (const d of snap.docs) {
          if (d.id === sessionId && d.data().status === 'closed') {
            seenClosed = true;
            clearTimeout(timeout);
            unsub();
            resolve();
          }
        }
      });

      setTimeout(() => {
        updateDoc(doc(asistenClient.db, 'pertemuan8Data/app/sessions', sessionId), {
          status: 'closed',
        }).catch(reject);
      }, 250);
    });
    assert.equal(seenClosed, true);
  });

  await check('TC-25', 'Koleksi legacy /mahasiswa dan /sprint2Data/app tetap utuh dan dapat dibaca', async () => {
    const legacySnap = await getDoc(doc(praktikanClient.db, 'mahasiswa', 'mhs-legacy-1'));
    assert.equal(legacySnap.exists(), true);
    const s2Snap = await getDoc(doc(praktikanClient.db, 'sprint2Data/app/sessions', 's2-legacy-1'));
    assert.equal(s2Snap.exists(), true);
  });

  await Promise.all([
    deleteApp(asistenClient.app),
    deleteApp(praktikanClient.app),
    deleteApp(otherClient.app),
  ]);

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\nRingkasan Emulator Rules: ${passed} PASS, ${failed} FAIL (Total ${results.length})`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal test-p8-emulator error:', err);
  process.exit(1);
});

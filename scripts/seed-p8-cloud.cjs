const fs = require('node:fs');
const path = require('node:path');
const { initializeApp, deleteApp } = require('firebase/app');
const { getAuth, signInWithEmailAndPassword } = require('firebase/auth');
const { getFirestore, doc, getDoc, setDoc } = require('firebase/firestore');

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
if (!fs.existsSync(credPath)) {
  console.error('File .demo-credentials.local tidak ditemukan.');
  process.exit(1);
}
const creds = JSON.parse(fs.readFileSync(credPath, 'utf8'));

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'zerovaapp',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

async function run() {
  console.log('=== SEED DATA DEMO PERTEMUAN-8 (NAMESPACE pertemuan8Data/app) ===');

  const asistenApp = initializeApp(firebaseConfig, 'seed-asisten');
  const praktikanApp = initializeApp(firebaseConfig, 'seed-praktikan');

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

    const asistenUid = asistenCred.user.uid;
    const praktikanUid = praktikanCred.user.uid;
    const asistenDb = getFirestore(asistenApp);
    const praktikanDb = getFirestore(praktikanApp);

    // 1. Pastikan profil role pada namespace pertemuan8Data/app/users
    const s2AsistenSnap = await getDoc(doc(asistenDb, 'sprint2Data/app/users', asistenUid));
    const asistenName =
      (s2AsistenSnap.exists() && s2AsistenSnap.data()?.name) ||
      asistenCred.user.displayName ||
      'Asisten Demo';

    const s2PraktikanSnap = await getDoc(doc(praktikanDb, 'sprint2Data/app/users', praktikanUid));
    const praktikanName =
      (s2PraktikanSnap.exists() && s2PraktikanSnap.data()?.name) ||
      praktikanCred.user.displayName ||
      'Praktikan Demo';
    const praktikanNim =
      (s2PraktikanSnap.exists() && s2PraktikanSnap.data()?.nim) || '24060122140001';

    await setDoc(
      doc(asistenDb, 'pertemuan8Data/app/users', asistenUid),
      {
        uid: asistenUid,
        name: asistenName,
        email: creds.asisten.email,
        role: 'asisten',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    await setDoc(
      doc(praktikanDb, 'pertemuan8Data/app/users', praktikanUid),
      {
        uid: praktikanUid,
        name: praktikanName,
        email: creds.praktikan.email,
        role: 'praktikan',
        nim: praktikanNim,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    console.log('[OK] Profil pertemuan8Data/app/users siap untuk Asisten & Praktikan.');

    // 2. Kelas demo Pertemuan-8
    const classId = 'cls-p8-demo';
    await setDoc(
      doc(asistenDb, 'pertemuan8Data/app/classes', classId),
      {
        name: 'Kelas A - Pertemuan 8',
        practicumName: 'Praktikum Pemrograman Perangkat Bergerak',
        assistantUid: asistenUid,
        assistantName: asistenName,
        createdAt: new Date().toISOString(),
      },
      { merge: true }
    );

    // 3. Enrollment Praktikan ke kelas demo
    await setDoc(
      doc(asistenDb, 'pertemuan8Data/app/enrollments', `${classId}_${praktikanUid}`),
      {
        classId,
        studentUid: praktikanUid,
        studentName: praktikanName,
        enrolledAt: new Date().toISOString(),
      },
      { merge: true }
    );
    console.log('[OK] Kelas demo dan enrollment Praktikan siap.');

    // 4. Sesi demo (koordinat netral 0,0 berstatus scheduled; Asisten mengisi titik sebenarnya lewat UI "Gunakan Lokasi Saya")
    const demoSessions = [
      {
        id: 'ses-p8-demo-dalam-radius',
        practicumName: 'Demo 1: Uji Presensi Dalam Radius',
        date: '2026-11-26',
        startTime: '08:00',
        endTime: '10:00',
        labName: 'Lab Demo 1 (Edit & Gunakan Lokasi Saya)',
      },
      {
        id: 'ses-p8-demo-luar-radius',
        practicumName: 'Demo 2: Uji Penolakan Luar Radius',
        date: '2026-11-26',
        startTime: '10:30',
        endTime: '12:30',
        labName: 'Lab Demo 2 (Set Koordinat Berbeda)',
      },
      {
        id: 'ses-p8-demo-ganda',
        practicumName: 'Demo 3: Uji Penolakan Presensi Ganda',
        date: '2026-11-27',
        startTime: '08:00',
        endTime: '10:00',
        labName: 'Lab Demo 3 (Edit & Gunakan Lokasi Saya)',
      },
      {
        id: 'ses-p8-demo-izin',
        practicumName: 'Demo 4: Uji Pengajuan Izin & Gemini AI',
        date: '2026-11-27',
        startTime: '13:00',
        endTime: '15:00',
        labName: 'Lab Demo 4 (Izin Praktikum)',
      },
    ];

    for (const s of demoSessions) {
      const ref = doc(asistenDb, 'pertemuan8Data/app/sessions', s.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          classId,
          className: 'Kelas A - Pertemuan 8',
          practicumName: s.practicumName,
          assistantUid: asistenUid,
          assistantName: asistenName,
          date: s.date,
          startTime: s.startTime,
          endTime: s.endTime,
          status: 'scheduled',
          labName: s.labName,
          labLatitude: 0,
          labLongitude: 0,
          radiusMeters: 100,
          maxAccuracyMeters: 50,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        console.log(`[CREATED] ${s.id}`);
      } else {
        console.log(`[EXISTS] ${s.id} (dipertahankan apa adanya)`);
      }
    }

    console.log('Seed Cloud Pertemuan-8 selesai tanpa mengubah data Pertemuan-7.');
  } finally {
    await Promise.all([deleteApp(asistenApp), deleteApp(praktikanApp)]);
  }
}

run().catch((err) => {
  console.error('Seed Cloud gagal:', err.message);
  process.exit(1);
});

# Laporan Pengujian PraktiKu — Pertemuan 8 (SRS-01)

Seluruh hasil di bawah ini dicatat langsung berdasarkan eksekusi aktual di workspace `D:\Semester-5\Prak PPK\Pertemuan-8`.

## Ringkasan Status Eksekusi

| Kategori Uji | Perintah / Sumber | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- |
| **TypeScript Type Check** | `npx tsc --noEmit` | 0 error | **PASS** |
| **ESLint Source Audit** | `npx eslint src` | 0 error, 0 warning | **PASS** |
| **Unit Test Haversine & Validasi Lokasi** | `npm run test:location` (`scripts/test-location-validation.cjs`) | **11 PASS, 0 FAIL** (`TC-06A` s.d. `TC-11C`) | **PASS** |
| **Regresi Sprint 2** | `npm run test:sprint2` (`scripts/test-sprint2.cjs`) | **30 PASS, 0 FAIL** (`TC-01` s.d. `TC-30`) | **PASS** |
| **Demo State Consistency** | `npm run test:demo` (`scripts/test-demo-state.cjs`) | Exited 0 | **PASS** |
| **Firebase Emulator Security Rules & onSnapshot** | `firebase --project zerovaapp emulators:exec --only "auth,firestore" "node scripts/test-p8-emulator.cjs ..."` | **6 PASS, 0 FAIL** (`TC-17`, `TC-18`, `TC-19`, `TC-22B`, `TC-23`, `TC-25`) | **PASS** |
| **Backend ACID (`runTransaction`), Anti-Spoofing, Concurrency, & Gemini AI (Emulator)** | `firebase --project zerovaapp emulators:exec --only "auth,firestore" "... && node scripts/test-p8-backend.cjs"` | **11 PASS, 0 FAIL** (`TC-HEALTH`, `TC-12`–`TC-16`, `TC-20`, `TC-21`, `TC-21B` race tutup sesi, `TC-22`, `TC-24` live Gemini) | **PASS** |
| **Firebase Cloud `zerovaapp` Live Rules, `runTransaction`, & Gemini AI (Koordinat Sintetis)** | `node scripts/test-p8-cloud.cjs` | **6 PASS, 0 FAIL** (`CLOUD-HEALTH`, `CLOUD-01`–`CLOUD-06`: login, lab lock, block direct write/role spoof, check-in `201`, duplikat `409`, race close, real-time `onSnapshot` rekap, Gemini `success`) | **PASS (Sintetis)** |
| **Expo Web Production Export** | `EXPO_NO_TELEMETRY=1 npx expo export --platform web` | 14 static routes exported ke `dist/`, exited 0 | **PASS** |
| **Inspeksi UI/UX Otomatis via Chrome DevTools** | Subagen `browser` ke `http://localhost:8082` | Chrome remote debugging (`DevToolsActivePort`) belum aktif di mesin host (`ENOENT`) | **BLOCKED (Manual Check di Browser)** |
| **Uji GPS Perangkat Android Fisik & EAS APK Build** | — | Tidak dijalankan pada tahap demo laptop ini | **NOT RUN** |

## Catatan Pemisahan Pengujian Lokasi
- **Koordinat Sintetis (Server & Client Math + Cloud Firestore + Rules)**: Teruji dan **PASS** (`test-location-validation.cjs`, `test-p8-backend.cjs`, `test-p8-cloud.cjs`).
- **Geolocation Browser Nyata & GPS HP Fisik**: Browser pada `http://localhost:8082` siap memanggil `navigator.geolocation` saat tombol **"Periksa Lokasi"** atau **"Gunakan Lokasi Saya sebagai Titik Laboratorium"** ditekan oleh pengguna; **GPS HP Android fisik belum diuji (NOT RUN)**.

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
| **Backend Check-in, Anti-Spoofing, Concurrency, CORS, Gemini AI** | `firebase --project zerovaapp emulators:exec --only "auth,firestore" "... && node scripts/test-p8-backend.cjs"` | **10 PASS, 0 FAIL** (`TC-HEALTH`, `TC-12`–`TC-16`, `TC-20`–`TC-22`, `TC-24` live Gemini `success`) | **PASS** |
| **Expo Web Production Export** | `EXPO_NO_TELEMETRY=1 npx expo export --platform web` | 14 static routes exported ke `dist/`, exited 0 | **PASS** |
| **Deploy Rules ke Cloud `zerovaapp` & Seed Cloud P8** | — | Ditahan sesuai aturan agar Cloud tidak berubah tanpa persetujuan eksplisit | **BLOCKED (Menunggu Persetujuan)** |
| **Uji GPS Perangkat Android Fisik & EAS APK Build** | — | Tidak dijalankan pada sesi demo laptop ini | **NOT RUN** |

## Temuan & Perbaikan selama Pengujian
1. **ESLint `react-hooks/set-state-in-effect`**: Terdeteksi pada `AttendanceRecapScreen.tsx`, `HomeScreen.tsx`, dan `LocationAttendanceScreen.tsx` akibat `setState` sinkron di dalam `useEffect`; seluruhnya diubah menjadi state turunan bersih sehingga `eslint src` bersih tanpa warning.
2. **Bug `firestore.rules` pada `resource == null`**: Pengujian `test-p8-backend.cjs` pada Firebase Emulator menangkap `Null value error` (`403`) ketika backend/klien mengecek dokumen `attendance`, `enrollments`, atau `leaveRequests` yang belum ada (`resource == null`). Aturan diperbaiki menjadi `resource == null || ...`, lalu seluruh 16 kasus emulator & backend lulus (`exit 0`).
3. **Assert field status Gemini di test**: `geminiClassifier.cjs` mengembalikan `status: 'success'`, bukan `'classified'`; test diperbarui dan lulus menggunakan respons nyata Gemini Free Tier.

# Pull Request — Pertemuan 8: SRS-01 Presensi Berbasis Lokasi & UI/UX Redesign

> Branch `feature/srs01-location-attendance` berbasis commit Pertemuan-7 (`sprint-2` `8373e15`).  
> Catatan: Repository remote `main` saat ini memiliki histori terpisah dari kolaborator sebelumnya (`origin/main` di `396dd17`), sehingga PR ini dibuat sebagai **Draft Pull Request** tanpa force-push atau auto-merge.

## Ringkasan Perubahan SRS-01 & UI/UX Redesign
1. **Isolasi Namespace & Konfigurasi Proyek**:
   - Seluruh data Pertemuan-8 diarahkan ke `/pertemuan8Data/app` di `src/services/firestorePaths.ts`.
   - `app.json` diperbarui ke `praktiku-pertemuan8` dengan izin lokasi *foreground-only* (`ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`).
   - `package.json` & `scripts/demo-laptop.cjs` menggunakan port `8082` (Expo Web) dan `3002` (Backend P8) agar tidak bentrok dengan Pertemuan-7 (`8081`/`3001`).
2. **Validasi Lokasi & Haversine (`src/utils/locationValidation.ts`, `src/services/locationService.ts`)**:
   - Rumus Haversine ($R = 6.371.000\text{ m}$), validasi konfigurasi lab, batas usia bacaan 120 detik, batas akurasi 50 meter, dan kebijakan batas konservatif (`uncertain_boundary`).
3. **Backend Tepercaya Transaksi ACID (`scripts/p8-backend-server.cjs`, `scripts/modules/*`)**:
   - Endpoint `POST /api/attendance/check-in` memverifikasi Firebase ID Token (`accounts:lookup`), mengabaikan jarak/role/UID yang dikirim klien, dan menjalankan **Firestore `runTransaction`** untuk membaca `users`, `sessions`, `enrollments`, `attendance`, dan `leaveRequests` sekaligus menulis presensi secara atomik (`serverTimestamp()`).
   - Modularisasi klasifikasi izin Gemini AI Free Tier (`gemini-3.5-flash-lite`) pada `POST /api/classify` dengan upstream timeout 20 detik.
4. **Firestore Security Rules & Cloud Deployment (`firestore.rules`, `firestore.indexes.json`)**:
   - Penambahan aturan `/pertemuan8Data/app` (memblokir tulis langsung `attendance` oleh Praktikan, mengunci koordinat lab setelah sesi `open`, guard `resource == null`, dan mempertahankan rules `/mahasiswa`, `/users`, dan `/sprint2Data/app`).
   - Backup rules Cloud sebelum Pertemuan-8 tersimpan di `docs/rules-backup/zerovaapp-pre-p8.rules`.
5. **UI/UX Academic Light Theme & Halaman Baru**:
   - Palet terang minimalis (`src/styles/theme.ts`, `src/styles/dashboard.ts`), komponen terstandar (`src/components/UI.tsx`, `SessionStatusBadge.tsx`, `LocationRadiusView.tsx`), rute `/attendance/[sessionId]` (`LocationAttendanceScreen.tsx`), tombol **"Gunakan Lokasi Saya sebagai Titik Laboratorium"** dengan kotak konfirmasi di `AssistantSessionScreen.tsx`, serta pembaruan 13 layar.

## Checklist Verifikasi Aktual
- [x] `npx tsc --noEmit` (0 error)
- [x] `npx eslint src` (0 error, 0 warning)
- [x] `npm run test:location` (11/11 PASS)
- [x] `npm run test:sprint2` (30/30 PASS)
- [x] `npm run test:demo` (PASS)
- [x] Firebase Emulator Security Rules + ACID Backend (`test-p8-emulator.cjs` 6/6 PASS, `test-p8-backend.cjs` 11/11 PASS)
- [x] Deploy `firestore.rules` & `firestore.indexes.json` ke Cloud `zerovaapp` (`Deploy complete!`)
- [x] Cloud E2E Test koordinat sintetis + Rules + `runTransaction` + Gemini live (`test-p8-cloud.cjs` 6/6 PASS)
- [x] `npx expo export --platform web` (14 static routes, PASS)
- [ ] Inspeksi browser via Chrome DevTools (`BLOCKED` — `DevToolsActivePort` belum aktif di Chrome host; demo URL `http://localhost:8082` aktif untuk pemeriksaan langsung)
- [ ] Uji GPS perangkat Android fisik & EAS APK build (`NOT RUN`)

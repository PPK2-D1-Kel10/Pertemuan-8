# Ringkasan Pull Request (Lokal) — Branch `feature/srs01-location-attendance`

> Catatan: Commit disimpan di branch lokal `feature/srs01-location-attendance` berbasis snapshot Pertemuan-7 (`sprint-2`, commit `8373e15`). Belum di-push ke remote GitHub dan belum di-merge.

## Ringkasan Perubahan SRS-01 & UI/UX Redesign
1. **Isolasi Namespace & Konfigurasi Proyek**:
   - Namespace baru `/pertemuan8Data/app` di `src/services/firestorePaths.ts`.
   - Pembaruan `app.json` (`praktiku-pertemuan8`, izin lokasi foreground-only `ACCESS_COARSE_LOCATION` & `ACCESS_FINE_LOCATION`) dan `package.json` (`demo:laptop` port `8082`/`3002`).
2. **Validasi Lokasi & Haversine (`src/utils/locationValidation.ts`, `src/services/locationService.ts`)**:
   - Perhitungan jarak Haversine, validasi konfigurasi lab, batas usia lokasi 120 detik, batas akurasi 50 meter, dan kebijakan batas konservatif.
3. **Backend Tepercaya Pertemuan-8 (`scripts/p8-backend-server.cjs` & `scripts/modules/*`)**:
   - Endpoint `POST /api/attendance/check-in` dengan verifikasi Firebase ID Token, anti-spoofing, cek enrollment & konflik izin, recompute Haversine, dan commit atomik `exists: false`.
   - Modularisasi endpoint Gemini AI `/api/classify` ke `scripts/modules/geminiClassifier.cjs`.
4. **Firestore Security Rules (`firestore.rules`)**:
   - Penambahan aturan `/pertemuan8Data/app`, pemblokiran write langsung koleksi `attendance` oleh Praktikan, penguncian koordinat lab setelah `open`, serta guard `resource == null`.
5. **UI/UX Academic Light Theme & Halaman Baru**:
   - Tema terang minimalis (`src/styles/theme.ts`, `src/styles/dashboard.ts`), komponen reusable (`src/components/UI.tsx`, `SessionStatusBadge.tsx`, `LocationRadiusView.tsx`), rute `/attendance/[sessionId]`, serta pembaruan 13 layar agar konsisten, kontras tinggi, dan responsif.

## Checklist Verifikasi
- [x] `npx tsc --noEmit` (PASS)
- [x] `npx eslint src` (PASS)
- [x] `npm run test:location` (11/11 PASS)
- [x] `npm run test:sprint2` (30/30 PASS)
- [x] `npm run test:demo` (PASS)
- [x] Firebase Emulator Security Rules + Backend (`test-p8-emulator.cjs` 6/6 PASS, `test-p8-backend.cjs` 10/10 PASS)
- [x] `npx expo export --platform web` (PASS)
- [ ] Deploy `firestore.rules` ke Firebase Cloud `zerovaapp` (Menunggu persetujuan user)
- [ ] Uji GPS HP Android fisik & build APK EAS (Belum dijalankan)

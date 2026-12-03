# Panduan Setup Tim — PraktiKu Pertemuan-8 (Snapshot Sprint 3)

Repository resmi Snapshot Sprint 3:
`https://github.com/PPK2-D1-Kel10/Pertemuan-8`

> **Catatan Pembagian Repository:**
> - **Pertemuan-8** dipertahankan sebagai **snapshot resmi Sprint 3** (QR attendance, class enrollment, geolocation SRS-01, validasi radius server-side, izin + Gemini AI proxy, dan visualisasi radius).
> - Pengembangan aktif **Sprint 4 dan seterusnya** (3 role Aslab/Asprak/Praktikan, 3 Bulk CSV, Room Booking, Peta Standar & Satelit, GPS 20s, Denda, Midtrans Sandbox, Real FCM, Shared Web) berada di repository resmi **`https://github.com/PPK2-D1-Kel10/Pertemuan-9`**.

---

## 1. Clone & Install

```bash
git clone https://github.com/PPK2-D1-Kel10/Pertemuan-8.git
cd Pertemuan-8
npm install
cp .env.example .env
```

> **KEAMANAN:** Jangan pernah memasukkan private key, password demo, atau `GEMINI_API_KEY` ke `.env` (frontend) maupun ke Git.

## 2. Menjalankan Aplikasi & Pengujian

```bash
npm run web               # Jalankan Expo Web
npm run ai:proxy          # Proxy klasifikasi alasan izin Gemini AI lokal
npm run backend:p8        # Backend validasi lokasi server-side (opsional non-Blaze)
npx tsc --noEmit          # TypeScript check
npm run lint              # ESLint
npm run test:demo         # Unit test state & validasi presensi
npm run test:location     # Unit test Haversine & batas konservatif SRS-01 (11 kasus)
npm run test:merge        # Unit test functions policy & AI proxy
```

## 3. Kontribusi Anggota yang Dipertahankan pada Pertemuan-8
- **novelyac**: Alur class enrollment (`ClassesScreen`, `JoinClass`, `classService`), QR attendance (`AttendanceQr`, `QrScanner`), `functions/attendance.cjs`, `scripts/ai-proxy-server.cjs`, dan Gemini `aiService.ts`.
- **Izayunus13 (Zandhika13)**: Halaman presensi berbasis lokasi (`/attendance`, `StudentAttendanceScreen`), deteksi mock GPS, `validateLabRadius`, GeoPoint Firestore Rules, dan pengujian integrasi.
- **berelax-1 (Fazl)**: Visualisasi radius laboratorium (`LocationRadiusView`), modul validasi Haversine & batas konservatif (`locationValidation.ts`, `test-location-validation.cjs`), backend server-side (`p8-backend-server.cjs`, `attendanceValidator.cjs`), serta dokumentasi teknis SRS-01.

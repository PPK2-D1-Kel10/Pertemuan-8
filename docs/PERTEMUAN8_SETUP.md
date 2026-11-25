# Panduan Setup PraktiKu Pertemuan 8

Dokumen ini menjelaskan struktur environment lokal dan langkah menjalankan Pertemuan-8 tanpa mengganggu Pertemuan-6, Pertemuan-7, atau Firebase Cloud production sebelum disetujui.

## 1. Prasyarat
- Node.js & npm
- Firebase CLI (`firebase-tools`) & Java JDK (untuk menjalankan Firebase Emulator)
- File lokal rahasia (diabaikan oleh `.gitignore`):
  - `.env` (konfigurasi `EXPO_PUBLIC_FIREBASE_*` proyek `zerovaapp`)
  - `.env.backend.local` (berisi `GEMINI_API_KEY` dan opsional `EXPO_PUBLIC_BACKEND_URL`)
  - `.demo-credentials.local` (berisi email & password akun demo asisten untuk backend tepercaya lokal)

## 2. Alokasi Port (Terpisah dari Pertemuan 7)
| Layanan | Pertemuan 7 | Pertemuan 8 |
| :--- | :--- | :--- |
| Expo Web Metro Bundler | `http://localhost:8081` | `http://localhost:8082` |
| Backend Lokal | `http://127.0.0.1:3001` | `http://127.0.0.1:3002` |

## 3. Perintah Utama
- Instalasi dependensi: `npm install`
- Jalankan demo laptop (Expo Web `:8082` + Backend `:3002`): `npm run demo:laptop`
- Jalankan hanya backend Pertemuan-8: `npm run backend:p8`
- Jalankan static check & unit test lokasi:
  - `npx tsc --noEmit`
  - `npx eslint src`
  - `npm run test:location`
  - `npm run test:sprint2`
  - `npm run test:demo`
- Jalankan uji Security Rules & Backend dengan Firebase Emulator:
  - `firebase --project zerovaapp emulators:exec --only "auth,firestore" "node scripts/test-p8-emulator.cjs && node scripts/test-p8-backend.cjs"`
- Export Web produksi:
  - `npx expo export --platform web`

## 4. Catatan Keamanan Firebase Rules
- File lokal `firestore.rules` sudah mencakup rules untuk `/pertemuan8Data/app` sekaligus mempertahankan `/mahasiswa`, `/users`, dan `/sprint2Data/app`.
- Backup rules Cloud sebelum Pertemuan-8 tersimpan di `docs/rules-backup/zerovaapp-pre-p8.rules`.
- **Jangan deploy `firestore.rules` ke Firebase Cloud** tanpa persetujuan eksplisit pemilik proyek, karena selama rules Cloud belum diperbarui, penulisan ke `pertemuan8Data/app` di Cloud akan ditolak sesuai kebijakan default-deny.

# Panduan Demo Laptop PraktiKu — Pertemuan 8 (SRS-01)

## 1. URL Layanan Demo Laptop
- **Aplikasi Expo Web**: `http://localhost:8082`
- **Backend Tepercaya (Lokasi & Gemini AI)**: `http://127.0.0.1:3002` (cek status di `http://127.0.0.1:3002/health`)

## 2. Status Firebase Cloud (`zerovaapp`)
- `firestore.rules` dan `firestore.indexes.json` Pertemuan-8 **sudah di-deploy** ke Cloud `zerovaapp` (Rules Pertemuan-7 `/sprint2Data/app` dan legacy `/mahasiswa`, `/users` tetap dipertahankan).
- Data demo `pertemuan8Data/app` sudah disiapkan oleh `scripts/seed-p8-cloud.cjs`:
  - Kelas: `Kelas A - Pertemuan 8` (`cls-p8-demo`)
  - Sesi awal berstatus `scheduled` (koordinat netral `0, 0` agar tidak ada koordinat UNDIP yang dikarang):
    1. `ses-p8-demo-dalam-radius` (`Demo 1: Uji Presensi Dalam Radius`)
    2. `ses-p8-demo-luar-radius` (`Demo 2: Uji Penolakan Luar Radius`)
    3. `ses-p8-demo-ganda` (`Demo 3: Uji Penolakan Presensi Ganda`)
    4. `ses-p8-demo-izin` (`Demo 4: Uji Pengajuan Izin & Gemini AI`)

## 3. Alur Demo Dua Jendela Browser Berdampingan
Buka dua sesi browser terpisah (misal Chrome Normal & Chrome Incognito) berdampingan di `http://localhost:8082`:

### Jendela Kiri — Asisten
1. Masuk menggunakan akun Asisten Cloud (email bisa diisi cepat melalui tombol **Asisten Cloud**; masukkan password dari pengelola kredensial lokal).
2. Buka menu **Kelola Sesi & Lokasi** (`/schedule`).
3. Pada **Demo 1: Uji Presensi Dalam Radius**, tekan **Edit Sesi**:
   - Tekan **"Gunakan Lokasi Saya sebagai Titik Laboratorium"** (izinkan geolocation browser) -> periksa kotak konfirmasi koordinat & akurasi -> klik **Terapkan ke Form**.
   - Pastikan radius `100` m dan batas akurasi `50` m -> klik **Simpan Sesi**.
   - Klik **Buka Sesi** (`scheduled` -> `open` / `Berlangsung`); koordinat lab otomatis **terkunci**.
4. Untuk **Demo 2: Uji Penolakan Luar Radius**, edit sesi lalu ubah koordinat lab menjauh dari posisi laptop saat ini sebelum menekan **Buka Sesi**.
5. Untuk **Demo 3** & **Demo 4**, buka sesuai urutan skenario presentasi.

### Jendela Kanan — Praktikan
1. Masuk menggunakan akun Praktikan Cloud di jendela browser terpisah.
2. Pada Dashboard atau **Jadwal Praktikum**, pilih sesi **Demo 1** (`Berlangsung`) -> tekan **Buka Halaman Presensi** (`/attendance/ses-p8-demo-dalam-radius`).
3. Tekan **Periksa Lokasi** -> izinkan geolocation browser -> lihat jarak Haversine, akurasi GPS, dan **Diagram Ilustratif Radius Laboratorium**.
4. Tekan **Konfirmasi Kehadiran** -> cek rekap Asisten langsung muncul **`Hadir`** + **`Lokasi Terverifikasi`** secara real-time.
5. Ulangi pada **Demo 2** (harus ditolak *di luar radius*), **Demo 3** (check-in kedua ditolak sebagai presensi ganda), dan **Demo 4** di menu **Izin Praktikum** untuk klasifikasi **Gemini AI Terhubung (`gemini-3.5-flash-lite`)**.

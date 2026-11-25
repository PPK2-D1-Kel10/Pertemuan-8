# Panduan Demo Laptop PraktiKu — Pertemuan 8 (SRS-01)

## 1. URL Layanan Demo Laptop
- **Aplikasi Expo Web**: `http://localhost:8082`
- **Backend Tepercaya (Lokasi & Gemini AI)**: `http://127.0.0.1:3002` (cek status di `http://127.0.0.1:3002/health`)

## 2. Persiapan Sebelum Demo Cloud (Catatan Penting)
1. Saat ini `firestore.rules` Pertemuan-8 baru teruji di **Firebase Emulator** dan **belum di-deploy** ke Firebase Cloud `zerovaapp`.
2. Sebelum mendemokan tulis/baca ke namespace `pertemuan8Data/app` di Cloud, lakukan deploy `firestore.rules` setelah Anda menyetujuinya, lalu buat/siapkan sesi demo melalui dashboard Asisten.
3. Jalankan `npm run demo:laptop` dari folder `D:\Semester-5\Prak PPK\Pertemuan-8` (tidak bentrok dengan Pertemuan-7 di port `8081`/`3001`).

## 3. Alur Demo Dua Jendela Browser Berdampingan
Buka dua sesi browser terpisah (misal Chrome Normal & Chrome Incognito) di `http://localhost:8082`:

### Jendela Kiri — Asisten
1. Masuk menggunakan akun Asisten Cloud (masukkan password dari pengelola kredensial lokal; jangan membagikan password di repo).
2. Buka menu **Kelola Kelas** -> buat/pilih kelas praktikum.
3. Buka menu **Kelola Sesi & Lokasi** -> klik **+ Buat Sesi & Lokasi**:
   - Isi Nama Laboratorium, misalnya `Lab Rekayasa Perangkat Lunak`.
   - Tekan **"Gunakan Lokasi Saya sebagai Titik Laboratorium"** (atau isi koordinat manual) -> periksa kotak konfirmasi koordinat & akurasi -> klik **Terapkan ke Form**.
   - Atur radius (`100` m) & batas akurasi (`50` m) -> klik **Simpan Sesi**.
4. Klik **Buka Sesi** -> status berubah `scheduled` -> `open` (`Berlangsung`) dan koordinat lab otomatis **terkunci**.

### Jendela Kanan — Praktikan
1. Masuk menggunakan akun Praktikan Cloud di browser terpisah.
2. Pada Dashboard atau **Jadwal Praktikum**, pilih sesi yang berstatus **Berlangsung** -> tekan **Buka Halaman Presensi** (`/attendance/[sessionId]`).
3. Tekan **Periksa Lokasi** -> izinkan Geolocation browser (bekerja langsung di `localhost`).
4. Amati jarak Haversine aktual, akurasi GPS, dan **Diagram Ilustratif Radius Laboratorium**.
5. Jika berada dalam radius (`<= 100 m`), tekan **Konfirmasi Kehadiran**.
6. Kembali ke jendela Asisten -> buka **Rekap Kehadiran** (`AttendanceRecapScreen`) dan tunjukkan status **`Hadir`** + lencana **`Lokasi Terverifikasi`** beserta jarak meter & akurasi yang langsung tersinkron secara real-time.
7. Opsional: uji fitur **Izin Praktikum** (alasan fiktif) untuk menampilkan badge **`Gemini AI Terhubung`** pada port `3002`.

# Arsitektur & Panduan Presentasi PraktiKu — Pertemuan 8 (SRS-01 Presensi Berbasis Lokasi & UI/UX Redesign)

Dokumen ini disusun langsung dari source code aktual **Pertemuan-8** (`D:\Semester-5\Prak PPK\Pertemuan-8`) sebagai pegangan demonstrasi laptop dan tanya-jawab coding.

---

## 1. Gambaran Umum Aplikasi Pertemuan 8

**PraktiKu Pertemuan 8** memperluas aplikasi manajemen praktikum Sprint 2 (**Pertemuan-7**) dengan fitur utama **SRS-01: Presensi Berbasis Lokasi (Geolocation + Validasi Radius Haversine + Backend Tepercaya)** serta **redesign menyeluruh UI/UX** ke tema **Modern Minimalist Academic Light Mode** (`#2563EB` primary, `#F8FAFC` background, `#FFFFFF` surface, `#0F172A` teks utama).

### Perbandingan Sprint 2 (Pertemuan-7) vs Pertemuan-8

| Aspek | Pertemuan-7 (Sprint 2) | Pertemuan-8 (SRS-01) |
| :--- | :--- | :--- |
| **Root Firestore Namespace** | `sprint2Data/app/...` | `pertemuan8Data/app/...` (`src/services/firestorePaths.ts`) |
| **Mekanisme Presensi** | Tulis langsung dari klien ke Firestore | **Wajib melalui backend tepercaya** `POST /api/attendance/check-in` (`127.0.0.1:3002`); tulis langsung oleh Praktikan diblokir di `firestore.rules` |
| **Konfigurasi Lokasi Lab** | Tidak ada | Wajib saat buat/buka sesi (`labName`, `labLatitude`, `labLongitude`, `radiusMeters`, `maxAccuracyMeters`), terkunci setelah sesi `open` |
| **Validasi Jarak & Akurasi** | Tidak ada | Rumus **Haversine** + batas akurasi (`50 m` default) + batas usia lokasi (`120 dtk`) + kebijakan batas konservatif |
| **Halaman Presensi** | Dialog konfirmasi di `DetailScreen` | Rute khusus `/attendance/[sessionId]` (`LocationAttendanceScreen.tsx`) + visualisasi `LocationRadiusView` |
| **Desain UI/UX** | Dark glassmorphism gradient | **Academic Minimalist Light Theme** dengan komponen terstandar (`AppModal`, `Input`, `AlertBanner`, `SessionStatusBadge`, `ds.wrap`) |
| **Port Demo Laptop** | Expo `8081` + AI Proxy `3001` | Expo `8082` + Backend P8 `3002` (tidak bentrok dengan P7) |
| **Gemini AI Izin** | Tetap aktif (`ai-proxy-server.cjs`) | Dimodularisasi ke `scripts/modules/geminiClassifier.cjs` di backend `:3002` |

### Diagram Arsitektur Sistem

```mermaid
flowchart TD
    subgraph Client["Frontend Expo / React Native (Web :8082 & Android)"]
        UI["Screens & UI Components<br/>(Academic Light Theme)"]
        LocSvc["locationService.ts<br/>(navigator.geolocation / expo-location)"]
        LocVal["locationValidation.ts<br/>(Haversine & Pre-check UI)"]
        AttSvc["attendanceService.ts<br/>(HTTP POST + onSnapshot)"]
        SesSvc["sessionService.ts & leaveService.ts<br/>(Firestore Client SDK)"]
    end

    subgraph Backend["Backend Tepercaya Lokal (127.0.0.1:3002 - p8-backend-server.cjs)"]
        Guard["CORS Strict + 4KB Body Limit + Rate Limiter"]
        AuthMod["firebaseBackendAuth.cjs<br/>(Verify ID Token + Trusted Token)"]
        AttMod["attendanceValidator.cjs<br/>(Recompute Haversine + Enrollment + Leave Check + Atomic Commit)"]
        AiMod["geminiClassifier.cjs<br/>(Klasifikasi Alasan Izin Free Tier)"]
    end

    subgraph Cloud["Firebase & External APIs (zerovaapp)"]
        Auth["Firebase Authentication"]
        FS["Cloud Firestore (/pertemuan8Data/app/...)"]
        Rules["firestore.rules<br/>(Block Direct Attendance Write & Lock Lab Coords)"]
        Gemini["Google Gemini API<br/>(gemini-3.5-flash-lite)"]
    end

    UI --> LocSvc --> LocVal --> AttSvc
    UI --> SesSvc
    AttSvc -- "HTTPS/HTTP + Bearer ID Token" --> Guard
    Guard --> AuthMod
    AuthMod -- "accounts:lookup" --> Auth
    Guard --> AttMod
    AttMod -- "Commit exists:false + REQUEST_TIME" --> FS
    Guard --> AiMod
    AiMod -- "Alasan fiktif tanpa PII" --> Gemini
    AiMod -- "PATCH aiCategory/aiStatus" --> FS
    SesSvc <-->|"onSnapshot real-time"| Rules <--> FS
```

---

## 2. Struktur Folder dan File Penting

```text
Pertemuan-8/
├── app.json                                 # Identitas praktiku-pertemuan8 & izin lokasi foreground
├── package.json                             # Script demo:laptop (:8082/:3002), test:location, test:emulator, test:p8
├── firestore.rules                          # Aturan keamanan gabungan: legacy, sprint2Data/app, & pertemuan8Data/app
├── firebase.json                            # Konfigurasi emulator Auth (:9099) & Firestore (:8080)
├── arsitektur.md                            # Dokumen presentasi & tanya-jawab ini
├── src/
│   ├── app/
│   │   ├── _layout.tsx                      # Root Stack Expo Router (mendaftarkan attendance/[sessionId])
│   │   ├── attendance/[sessionId].tsx       # Route halaman presensi berbasis lokasi
│   │   ├── index.tsx, home.tsx, schedule.tsx, detail.tsx, classes.tsx, history.tsx, leave.tsx, profile.tsx, register.tsx
│   ├── components/
│   │   ├── UI.tsx                           # Button, Input, AlertBanner, LoadingState, ErrorState, AppModal, Header, Sidebar, Card, StatusBadge, SessionCard
│   │   ├── SessionStatusBadge.tsx           # Badge status sesi terpusat (Belum Dibuka / Berlangsung / Selesai)
│   │   └── LocationRadiusView.tsx           # Diagram ilustratif posisi perangkat vs radius lab
│   ├── screens/
│   │   ├── LocationAttendanceScreen.tsx     # Alur presensi berbasis lokasi (AC-01 s.d. AC-08)
│   │   ├── AssistantSessionScreen.tsx       # Kelola sesi, input titik lab, & ambil lokasi asisten dengan konfirmasi
│   │   ├── DetailScreen.tsx                 # Detail sesi + navigasi ke /attendance/[sessionId]
│   │   ├── AttendanceRecapScreen.tsx        # Rekap jarak, akurasi, & lencana Lokasi Terverifikasi
│   │   ├── HomeScreen.tsx, ScheduleScreen.tsx, AttendanceHistoryScreen.tsx, ClassesScreen.tsx, LeaveScreen.tsx, LoginScreen.tsx, RegisterScreen.tsx, ProfileScreen.tsx
│   ├── services/
│   │   ├── firestorePaths.ts                # Isolasi root /pertemuan8Data/app/{subCollection}
│   │   ├── locationService.ts               # Pengambilan GPS foreground (web geolocation & expo-location)
│   │   ├── attendanceService.ts             # recordAttendanceWithLocation() -> backend + onSnapshot listeners
│   │   ├── sessionService.ts                # Validasi lab saat create/update/open + kunci setelah open
│   │   ├── aiService.ts                     # Deteksi URL backend localhost:3002 & /api/classify
│   │   └── authService.ts, classService.ts, leaveService.ts
│   ├── styles/
│   │   ├── theme.ts                         # Palet academicTheme (#2563EB, #F8FAFC, #0F172A, dll.)
│   │   └── dashboard.ts                     # Stylesheet terstandar modern minimalist light theme
│   ├── types/index.ts                       # Type PracticumSession (lab*) & AttendanceRecord (distanceMeters, dll.)
│   └── utils/locationValidation.ts          # Haversine, validasi konfigurasi lab, & kebijakan batas konservatif
├── scripts/
│   ├── p8-backend-server.cjs                # Server HTTP 127.0.0.1:3002 (/health, /api/attendance/check-in, /api/classify)
│   ├── demo-laptop.cjs                      # Menjalankan backend :3002 & Expo Web :8082 sekaligus
│   ├── modules/firebaseBackendAuth.cjs      # Verifikasi Firebase ID Token & getTrustedFirestoreClient
│   ├── modules/attendanceValidator.cjs      # Validasi lokasi sisi server + Firestore runTransaction ACID
│   ├── modules/geminiClassifier.cjs         # Integrasi Gemini Free Tier + tulis hasil AI ke Firestore
│   ├── seed-p8-cloud.cjs                    # Seed kelas, enrollment, & 4 sesi demo di Cloud pertemuan8Data/app
│   ├── test-location-validation.cjs         # Unit test Haversine & validasi lokasi (11 kasus)
│   ├── test-p8-emulator.cjs                 # Uji Security Rules & onSnapshot di Firebase Emulator (6 kasus)
│   ├── test-p8-backend.cjs                  # Uji backend ACID, anti-spoofing, concurrency, & Gemini (11 kasus)
│   └── test-p8-cloud.cjs                    # Uji end-to-end Cloud zerovaapp (6 kasus koordinat sintetis)
└── docs/
    ├── rules-backup/zerovaapp-pre-p8.rules  # Backup rules Cloud sebelum Pertemuan-8
    ├── PERTEMUAN8_SETUP.md, PERTEMUAN8_TESTING.md, PERTEMUAN8_DEMO.md, PR_PERTEMUAN8.md
```

---

## 3. Peta Lokasi Coding Berdasarkan Fitur (Dengan Nomor Baris Aktual)

| Fitur / Alur | File | Simbol / Fungsi Utama | Baris Aktual | Penjelasan Singkat |
| :--- | :--- | :--- | :--- | :--- |
| **Isolasi Namespace Firestore** | `src/services/firestorePaths.ts` | `getP8Collection`, `getP8Doc` | L10–L48 | Mengarahkan seluruh koleksi P8 ke `/pertemuan8Data/app/{subCollection}` tanpa mengganggu `sprint2Data/app`. |
| **Rumus Haversine** | `src/utils/locationValidation.ts` | `calculateHaversineDistanceMeters` | L82–L106 | Menghitung jarak permukaan bumi (meter) dengan $R = 6.371.000\text{ m}$; koordinat identik langsung `0`. |
| **Validasi Konfigurasi Lab** | `src/utils/locationValidation.ts` | `validateLabConfiguration` | L111–L153 | Memastikan `labName` terisi, `lat` `-90..90`, `lon` `-180..180`, radius `10..5000` m, akurasi `5..500` m. |
| **Validasi Lokasi Presensi** | `src/utils/locationValidation.ts` | `validateLocationForAttendance` | L159–L264 | Cek konfigurasi lab, koordinat, usia lokasi (`<= 120s`), akurasi (`<= 50m`), radius, dan *conservative boundary*. |
| **GPS / Geolocation Foreground** | `src/services/locationService.ts` | `requestAndGetCurrentLocation` | L32–L150 | Menggunakan `navigator.geolocation` (Web) dan `expo-location` foreground-only (Android/iOS), timeout `12000ms`. |
| **Route Halaman Presensi** | `src/app/attendance/[sessionId].tsx` & `_layout.tsx` | Route Expo Router | L1–L5 (`[sessionId]`) | Membungkus `LocationAttendanceScreen` dengan parameter dinamis `sessionId`. |
| **UI Presensi Lokasi** | `src/screens/LocationAttendanceScreen.tsx` | `LocationAttendanceScreen` | L28–L335 | Tombol **Periksa/Perbarui Lokasi**, **Konfirmasi Kehadiran**, indikator izin/jarak/akurasi, & `LocationRadiusView`. |
| **Diagram Ilustratif Radius** | `src/components/LocationRadiusView.tsx` | `LocationRadiusView` | L16–L95 | Menampilkan titik lab & posisi perangkat proporsional jarak Haversine tanpa peta berbayar. |
| **Kelola Sesi & Titik Lab** | `src/screens/AssistantSessionScreen.tsx` | `handleFetchAssistantLocation`, `handleSaveSession` | L103–L187 | Input lab manual/otomatis dgn kotak konfirmasi; form lab terkunci (`labEditable`) begitu sesi dibuka. |
| **Kunci Lab di Service** | `src/services/sessionService.ts` | `createSession`, `updateSession`, `openSession` | L45–L190 | Menolak `openSession` jika lab belum valid dan menolak edit lokasi lab jika `status !== 'scheduled'`. |
| **Client -> Backend Check-in** | `src/services/attendanceService.ts` | `recordAttendanceWithLocation` | L31–L88 | Mengirim `Authorization: Bearer <idToken>` dan koordinat mentah ke `/api/attendance/check-in`. |
| **Server HTTP & Guardrail** | `scripts/p8-backend-server.cjs` | `ALLOWED_ORIGINS`, `isRateLimited`, `server` | L18–L158 | CORS ketat port `8082`/`8081`, limit body `4KB` (`413`), rate limit `30/mnt` (`429`). |
| **Validasi Server & Transaksi ACID** | `scripts/modules/attendanceValidator.cjs` & `firebaseBackendAuth.cjs` | `handleLocationAttendanceCheckIn`, `runTransaction`, `getTrustedFirestoreClient` | L64–L300 / L249–L310 | Verifikasi token, baca `users`, `sessions`, `enrollments`, `attendance`, `leaveRequests` dalam satu `runTransaction`, hitung ulang Haversine, tulis `serverTimestamp()`. |
| **Klasifikasi Gemini AI** | `scripts/modules/geminiClassifier.cjs` | `verifyGeminiFreeTierModel`, `handleLeaveClassify` | L39–L327 | Cek model Flash Free Tier, kirim hanya teks alasan (tanpa PII/koordinat) ke Gemini (timeout 20s), simpan ke Firestore. |
| **Firestore Security Rules P8** | `firestore.rules` | `match /pertemuan8Data/app` | L132–L227 | Blokir direct `attendance` write oleh Praktikan, kunci lab setelah `open`, bootstrap asisten terotorisasi, cegah error `resource == null`. |

---

## 4. Penjelasan Teknis Mendalam (Untuk Presentasi Dosen)

### 4.1 Rumus Haversine dan Kebijakan Akurasi
Pada `src/utils/locationValidation.ts` (L82–L106) dan `scripts/modules/attendanceValidator.cjs` (L33–L46), jarak permukaan bumi dihitung identik di frontend (pratinjau UI) dan backend (keputusan resmi):

$$a = \sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right)$$
$$d = 2R \cdot \operatorname{atan2}(\sqrt{a}, \sqrt{1-a}), \quad R = 6.371.000\text{ meter}$$

Selain jarak $d \le \text{radiusMeters}$ (`100 m` default), sistem menerapkan tiga pengaman tambahan:
1. **Usia lokasi maksimal 120 detik** (`MAX_LOCATION_AGE_MS = 120000`): mencegah data GPS lama/cached dipakai ulang.
2. **Batas akurasi GPS** (`DEFAULT_MAX_ACCURACY_METERS = 50 m`): menolak bacaan GPS yang terlalu meleset (misal akurasi `120 m`).
3. **Kebijakan batas konservatif** (*uncertain boundary*, L247 `locationValidation.ts`): jika posisi sudah berada di tepi ($\ge 90\%$ radius), `distanceMeters + accuracyMeters > radiusMeters`, dan `accuracyMeters > 15 m`, sistem meminta Praktikan mendekat dan memperbarui lokasi karena rentang error GPS melewati batas radius.

### 4.2 Mengapa Validasi Dilakukan di Backend & Diblokir di Client Rules?
Jika perhitungan jarak hanya dilakukan di React Native (klien), pengguna nakal dapat memodifikasi payload HTTP/SDK dan langsung menulis `{ status: 'hadir', distanceMeters: 1, locationValidated: true }` ke Firestore.
Di Pertemuan-8:
1. `firestore.rules` (L198–L202) menetapkan `allow create: if isP8Assistant() && request.resource.data.locationValidated == true ...` pada `/pertemuan8Data/app/attendance/{attendanceId}`. Praktikan **tidak memiliki hak `create`** sama sekali ke koleksi `attendance`.
2. `attendanceValidator.cjs` memverifikasi Firebase ID Token melalui `accounts:lookup` dan mengambil `callerUid` resmi dari token — **mengabaikan** `distanceMeters`, `isWithinRadius`, `role`, maupun `studentUid` jika ada pada body request klien.
3. Backend menjalankan **`runTransaction` Firestore SDK** (`attendanceValidator.cjs` L130–L266) yang membaca seluruh dokumen kunci (`users`, `sessions`, `enrollments`, `attendance`, `leaveRequests`) di dalam satu transaksi ACID, memvalidasi status sesi masih `open`, menghitung ulang Haversine, lalu menulis dokumen presensi dengan `serverTimestamp()`. Jika sesi ditutup atau request ganda terjadi bersamaan, Firestore ACID mendeteksi konflik transaksi secara konsisten tanpa race condition.

### 4.3 Keamanan Rules Tambahan (`resource == null` & Penguncian Lab)
- **Penguncian lokasi lab**: Pada `firestore.rules` L170–L180, saat sesi masih `scheduled`, Asisten dapat mengedit lokasi lab (asalkan valid melalui `isValidP8LabConfig`). Begitu sesi dibuka (`status != 'scheduled'`), rule melarang perubahan `labName`, `labLatitude`, `labLongitude`, `radiusMeters`, maupun `maxAccuracyMeters`.
- **Penanganan `resource == null`**: Saat mengecek dokumen `attendance/{sessionId}_{uid}`, `leaveRequests/{id}`, atau `enrollments/{id}` yang belum ada via `getDoc` / REST `GET`, Firestore mengevaluasi `allow read` dengan `resource == null`. Menambahkan `resource == null || ...` mencegah `Null value error` (`403`) saat dokumen memang belum terbuat.

---

## 5. Tanya Jawab Dosen (26 Pertanyaan & Jawaban Siap Presentasi)

1. **Q: Apa fitur baru utama yang ditambahkan di Pertemuan 8?**
   **A:** SRS-01 Presensi Berbasis Lokasi: penentuan titik koordinat & radius lab oleh Asisten, pengambilan lokasi foreground perangkat Praktikan, perhitungan jarak Haversine + validasi akurasi & usia lokasi, otorisasi check-in tepercaya di backend, diagram ilustratif radius, dan redesign UI/UX ke Academic Light Theme.
2. **Q: Bagaimana agar data Pertemuan 8 tidak merusak data Sprint 2 (Pertemuan 7) di project Firebase `zerovaapp` yang sama?**
   **A:** Seluruh service P8 memakai helper `getP8Collection` / `getP8Doc` di `src/services/firestorePaths.ts` yang menunjuk `/pertemuan8Data/app/...`, terpisah total dari `/sprint2Data/app/...` maupun `/users` dan `/mahasiswa`.
3. **Q: Apakah APK Pertemuan 7 dan data akun lama berubah?**
   **A:** Tidak. Pertemuan 7 tidak diubah dan aturan `/sprint2Data/app/...` di `firestore.rules` tetap dipertahankan.
4. **Q: Di mana rumus Haversine diimplementasikan?**
   **A:** Di `src/utils/locationValidation.ts` (`calculateHaversineDistanceMeters`, L82–L106) untuk pratinjau UI, dan dihitung ulang secara independen di `scripts/modules/attendanceValidator.cjs` (L26–L39) untuk keputusan resmi.
5. **Q: Mengapa jarak dihitung dua kali (frontend dan backend)?**
   **A:** Perhitungan di frontend memberi umpan balik cepat kepada mahasiswa sebelum menekan konfirmasi, sedangkan perhitungan ulang di backend memastikan pengguna tidak bisa memalsukan hasil jarak dari sisi klien.
6. **Q: Apa nilai default radius dan batas akurasi lokasi?**
   **A:** `DEFAULT_RADIUS_METERS = 100` meter (rentang valid `10–5000` m) dan `DEFAULT_MAX_ACCURACY_METERS = 50` meter (rentang valid `5–500` m), dengan usia bacaan maksimal `120` detik (`MAX_LOCATION_AGE_MS`).
7. **Q: Bagaimana sistem menangani akurasi GPS yang buruk (misal ±120m)?**
   **A:** `validateLocationForAttendance` dan backend menolak dengan kode `poor_accuracy` (HTTP `422`) dan pesan agar mahasiswa memeriksa lokasi kembali.
8. **Q: Bagaimana sistem menangani posisi di tepi batas radius dengan GPS kurang stabil?**
   **A:** Kebijakan batas konservatif (`locationValidation.ts` L247 & `attendanceValidator.cjs` L217–L227): jika `distance >= 0.9 * radius`, `distance + accuracy > radius`, dan `accuracy > 15 m`, check-in ditolak dengan status `uncertain_boundary`.
9. **Q: Bagaimana cara Asisten menentukan titik lokasi laboratorium?**
   **A:** Pada `AssistantSessionScreen.tsx`, Asisten mengisi nama lab, latitude, longitude, radius, dan batas akurasi secara manual atau menekan **"Gunakan Lokasi Saya sebagai Titik Laboratorium"** yang menampilkan kotak konfirmasi koordinat + akurasi sebelum diterapkan ke form.
10. **Q: Apakah koordinat UNDIP di-hardcode di aplikasi?**
    **A:** Tidak. Tidak ada koordinat UNDIP yang dikarang/di-hardcode; Asisten bebas memasukkan atau mengambil koordinat aktual saat membuat/mengedit sesi.
11. **Q: Apakah koordinat lab bisa diubah setelah sesi dibuka oleh Asisten?**
    **A:** Tidak. Diblokir di tiga tempat: UI (`labEditable`), `sessionService.ts` (`updateSession` L129), dan `firestore.rules` (L173–L180).
12. **Q: Mengapa Praktikan dilarang menulis langsung ke koleksi `attendance` di Firestore?**
    **A:** Agar Praktikan tidak bisa melewati validasi lokasi dengan memanggil SDK `setDoc` langsung. `firestore.rules` L198 hanya mengizinkan `create` dari otoritas backend dengan `locationValidated == true`.
13. **Q: Bagaimana jika Praktikan memalsukan `distanceMeters: 1` atau `role: 'asisten'` di request JSON ke backend?**
    **A:** Backend hanya membaca `sessionId`, `latitude`, `longitude`, `accuracyMeters`, dan `timestampMs`. UID dan email diambil dari verifikasi Firebase ID Token (`accounts:lookup`), role dibaca dari Firestore `users/{uid}`, dan jarak dihitung ulang dari koordinat lab di Firestore sesi.
14. **Q: Bagaimana mencegah presensi ganda dan inkonsistensi saat sesi ditutup bersamaan?**
    **A:** Dokumen memakai ID deterministik `${sessionId}_${callerUid}` dan backend mengeksekusi seluruh pengecekan (`users`, `sessions`, `enrollments`, `attendance`, `leaveRequests`) serta `tx.set` dalam satu **Firestore `runTransaction` ACID**. Pada uji konkurensi (`TC-21`, `TC-21B`, `CLOUD-04`, `CLOUD-05`), hanya 1 presensi yang bisa berhasil (`201`), request ganda mendapat `409`, dan presensi tidak pernah lolos sesudah sesi `closed`.
15. **Q: Apa yang terjadi jika Praktikan memiliki izin yang sudah disetujui (`approved`) lalu mencoba presensi?**
    **A:** `attendanceValidator.cjs` (L195–L200) memeriksa `leaveRequests/{sessionId}_{uid}` di dalam `runTransaction`; jika `status === 'approved'`, presensi ditolak dengan HTTP `409`.
16. **Q: Mengapa tidak menggunakan Google Maps SDK berbayar untuk tampilan radius?**
    **A:** Untuk menghindari ketergantungan API key Maps berbayar, digunakan komponen `LocationRadiusView.tsx` yang menampilkan diagram ilustratif proporsional jarak Haversine dengan label jelas bahwa diagram bersifat ilustratif.
17. **Q: Bagaimana pengambilan lokasi bekerja di browser (Web) vs Android?**
    **A:** `locationService.ts` memakai `navigator.geolocation.getCurrentPosition` dengan `enableHighAccuracy: true` di Web (berfungsi di `localhost` atau HTTPS), dan `expo-location` (`requestForegroundPermissionsAsync` + `getCurrentPositionAsync`) di Android/iOS.
18. **Q: Apakah aplikasi meminta izin lokasi background (`ACCESS_BACKGROUND_LOCATION`)?**
    **A:** Tidak. `app.json` hanya mendaftarkan `ACCESS_COARSE_LOCATION` dan `ACCESS_FINE_LOCATION` (foreground-only, diambil saat user menekan tombol).
19. **Q: Apakah backend P8 memerlukan Service Account Key yang disimpan di repositori?**
    **A:** Tidak ada file key privat yang di-commit. Backend memverifikasi token lewat Firebase Auth REST (`accounts:lookup`) dan menulis via kredensial lokal asisten dari `.demo-credentials.local` yang di-gitignore (atau emulator REST pada pengujian).
20. **Q: Bagaimana pembatasan keamanan HTTP pada `p8-backend-server.cjs`?**
    **A:** Server hanya mendengarkan `127.0.0.1:3002`, memvalidasi daftar `ALLOWED_ORIGINS` (`localhost:8082`, `8081`), membatasi body maksimal `4KB` (`413`), dan menerapkan rate limit `30` request per menit (`429`).
21. **Q: Apakah integrasi Gemini AI dari Pertemuan 7 tetap jalan di Pertemuan 8?**
    **A:** Ya, dipindahkan ke `scripts/modules/geminiClassifier.cjs` di server `:3002` dan sudah teruji di `TC-24` menggunakan model Free Tier (`gemini-3.5-flash-lite`) tanpa mengirim PII maupun koordinat ke Gemini.
22. **Q: Bagaimana peran `ScheduleScreen` dan `DetailScreen` setelah ada `/attendance/[sessionId]`?**
    **A:** `ScheduleScreen` menampilkan daftar sesi beserta nama lab & radius; `DetailScreen` menampilkan info sesi & ringkasan lokasi lalu menyediakan tombol **"Buka Halaman Presensi"** menuju `/attendance/[sessionId]`.
23. **Q: Apa saja perubahan UI/UX utama pada redesain Pertemuan 8?**
    **A:** Perubahan ke palet Academic Light Mode (`#2563EB`, `#F8FAFC`, `#FFFFFF`, `#0F172A`), komponen terstandar (`Input`, `AlertBanner`, `AppModal`, `LoadingState`, `ErrorState`, `SessionStatusBadge`), penghapusan dummy fallback pada jadwal/riwayat, serta layout responsif `ds.wrap` agar rapi saat demo dua browser berdampingan.
24. **Q: Mengapa `firestore.rules` perlu dicek `resource == null` pada rule `read`?**
    **A:** Ketika dokumen presensi/izin/enrollment belum ada dan `getDoc` atau REST `GET` dijalankan untuk mengecek eksistensi, Firestore menilai `allow read` dengan `resource == null`. Tanpa guard tersebut, evaluasi `resource.data.studentUid` memicu `Null value error` (`403`). Temuan ini tertangkap dan diperbaiki lewat uji Firebase Emulator.
25. **Q: Bagaimana Pertemuan 8 dan Pertemuan 7 didemokan bersamaan di laptop?**
    **A:** Pertemuan 7 menggunakan port `8081` & `3001`, sedangkan Pertemuan 8 memakai `8082` & `3002` (`npm run demo:laptop`), sehingga keduanya tidak pernah bentrok port.
26. **Q: Apa status deployment Cloud & apa yang belum diuji pada tahap demo laptop ini?**
    **A:** `firestore.rules`, `firestore.indexes.json`, dan data demo `pertemuan8Data/app` sudah aktif di Cloud `zerovaapp` serta lolos uji E2E koordinat sintetis (`test-p8-cloud.cjs` 6/6 PASS). Uji GPS fisik di perangkat Android nyata & EAS APK build belum dijalankan, serta inspeksi visual Chrome DevTools memerlukan pengaktifan remote debugging Chrome atau verifikasi langsung di `http://localhost:8082`.

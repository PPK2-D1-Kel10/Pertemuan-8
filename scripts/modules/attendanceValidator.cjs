const {
  getFirebaseConfig,
  getFirestoreBaseUrl,
  fetchWithTimeout,
  verifyFirebaseIdToken,
  readFirestoreDoc,
  getTrustedAssistantToken,
  getNumericField,
} = require('./firebaseBackendAuth.cjs');

const EARTH_RADIUS_METERS = 6371000;
const DEFAULT_RADIUS_METERS = 100;
const DEFAULT_MAX_ACCURACY_METERS = 50;
const MAX_LOCATION_AGE_MS = 120000;

function isValidCoordinate(lat, lon) {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

function calculateHaversineDistanceMeters(lat1, lon1, lat2, lon2) {
  if (!isValidCoordinate(lat1, lon1) || !isValidCoordinate(lat2, lon2)) {
    throw new Error('Koordinat tidak valid.');
  }
  if (lat1 === lat2 && lon1 === lon2) return 0;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_METERS * c).toFixed(2));
}

function formatWibTime(date) {
  return date
    .toLocaleTimeString('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    .replaceAll('.', ':');
}

async function commitAtomicAttendance({
  attendanceDocId,
  sessionId,
  studentUid,
  studentName,
  studentEmail,
  studentNim,
  distanceMeters,
  accuracyMeters,
  radiusMeters,
  checkedInAtIso,
  attendanceTimeWib,
  writerToken,
}) {
  const { projectId, firestoreEmulatorHost } = getFirebaseConfig();
  const baseCommitUrl = firestoreEmulatorHost
    ? `http://${firestoreEmulatorHost}/v1/projects/${projectId}/databases/(default)/documents:commit`
    : `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:commit`;

  const docName = `projects/${projectId}/databases/(default)/documents/pertemuan8Data/app/attendance/${attendanceDocId}`;
  const payload = {
    writes: [
      {
        update: {
          name: docName,
          fields: {
            sessionId: { stringValue: sessionId },
            studentUid: { stringValue: studentUid },
            studentName: { stringValue: studentName },
            studentEmail: { stringValue: studentEmail },
            studentId: { stringValue: studentNim },
            attendanceTime: { stringValue: attendanceTimeWib },
            status: { stringValue: 'hadir' },
            checkedInAt: { stringValue: checkedInAtIso },
            distanceMeters: { doubleValue: distanceMeters },
            locationAccuracyMeters: { doubleValue: accuracyMeters },
            locationValidated: { booleanValue: true },
            radiusMeters: { doubleValue: radiusMeters },
          },
        },
        updateTransforms: [
          {
            fieldPath: 'timestamp',
            setToServerValue: 'REQUEST_TIME',
          },
        ],
        currentDocument: {
          exists: false,
        },
      },
    ],
  };

  const resp = await fetchWithTimeout(
    baseCommitUrl,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${writerToken}`,
      },
      body: JSON.stringify(payload),
    },
    8000
  );

  if (!resp.ok) {
    const errJson = await resp.json().catch(() => ({}));
    const rawMsg = errJson?.error?.message || '';
    if (resp.status === 409 || /ALREADY_EXISTS|already exists|exists/i.test(rawMsg)) {
      const err = new Error('Kehadiran Anda sudah tercatat pada sesi ini.');
      err.statusCode = 409;
      throw err;
    }
    const err = new Error(rawMsg || `Gagal menyimpan presensi ke Firestore (${resp.status}).`);
    err.statusCode = 502;
    throw err;
  }
}

/**
 * Menangani POST /api/attendance/check-in dengan validasi penuh di sisi server.
 * Mengabaikan distance/isWithinRadius/role/uid yang dikirim klien.
 */
async function handleLocationAttendanceCheckIn(req, res, { rawBody, corsOrigin, sendJson, isRateLimited }) {
  const authHeader = req.headers.authorization || '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
    sendJson(res, 401, { error: 'Authorization Bearer Firebase ID token wajib disertakan.' }, corsOrigin);
    return;
  }

  let parsedBody;
  try {
    parsedBody = JSON.parse(rawBody || '{}');
  } catch {
    sendJson(res, 400, { error: 'Body JSON tidak valid.' }, corsOrigin);
    return;
  }

  // 1. Verifikasi ID token & ambil UID resmi dari token terverifikasi (abaikan UID dari body!)
  const { uid: callerUid, email: tokenEmail } = await verifyFirebaseIdToken(idToken);
  const clientIp = req.socket?.remoteAddress || '127.0.0.1';
  if (isRateLimited(`att:${clientIp}:${callerUid}`)) {
    sendJson(res, 429, { error: 'Terlalu banyak permintaan presensi. Coba lagi sebentar.' }, corsOrigin);
    return;
  }

  const sessionId = typeof parsedBody.sessionId === 'string' ? parsedBody.sessionId.trim() : '';
  if (!sessionId || !/^[a-zA-Z0-9_-]{3,140}$/.test(sessionId)) {
    sendJson(res, 400, { error: 'Identitas sesi tidak valid.' }, corsOrigin);
    return;
  }

  const userLat = Number(parsedBody.latitude);
  const userLon = Number(parsedBody.longitude);
  const accuracyMeters = Number(parsedBody.accuracyMeters);
  const timestampMs = Number(parsedBody.timestampMs);

  if (!isValidCoordinate(userLat, userLon)) {
    sendJson(
      res,
      400,
      { error: 'Lokasi perangkat belum dapat ditemukan. Pastikan layanan lokasi aktif dan coba kembali.' },
      corsOrigin
    );
    return;
  }
  if (!Number.isFinite(timestampMs) || timestampMs <= 0 || Date.now() - timestampMs > MAX_LOCATION_AGE_MS) {
    sendJson(
      res,
      400,
      { error: 'Data lokasi sudah kedaluwarsa. Tekan Perbarui Lokasi untuk mengambil posisi terbaru.' },
      corsOrigin
    );
    return;
  }
  if (!Number.isFinite(accuracyMeters) || accuracyMeters <= 0) {
    sendJson(
      res,
      400,
      { error: 'Akurasi lokasi belum mencukupi. Coba periksa lokasi kembali.' },
      corsOrigin
    );
    return;
  }

  const writerToken = await getTrustedAssistantToken();

  // 2. Cek profil role user di pertemuan8Data/app/users/{uid}
  const userFields = await readFirestoreDoc(
    `pertemuan8Data/app/users/${encodeURIComponent(callerUid)}`,
    writerToken
  );
  if (!userFields) {
    sendJson(res, 403, { error: 'Profil pengguna Pertemuan-8 tidak ditemukan.' }, corsOrigin);
    return;
  }
  const userRole = userFields.role?.stringValue || '';
  if (userRole !== 'praktikan' && userRole !== 'Praktikan') {
    sendJson(res, 403, { error: 'Presensi hanya tersedia untuk akun Praktikan.' }, corsOrigin);
    return;
  }

  // 3. Baca data sesi & konfigurasi laboratorium tepercaya
  const sessionFields = await readFirestoreDoc(
    `pertemuan8Data/app/sessions/${encodeURIComponent(sessionId)}`,
    writerToken
  );
  if (!sessionFields) {
    sendJson(res, 404, { error: 'Sesi praktikum tidak ditemukan.' }, corsOrigin);
    return;
  }

  const sessionStatus = sessionFields.status?.stringValue || '';
  if (sessionStatus === 'closed' || sessionStatus === 'Selesai') {
    sendJson(res, 400, { error: 'Sesi presensi sudah ditutup oleh Asisten.' }, corsOrigin);
    return;
  }
  if (sessionStatus !== 'open' && sessionStatus !== 'Berlangsung') {
    sendJson(res, 400, { error: 'Sesi presensi belum dibuka oleh Asisten.' }, corsOrigin);
    return;
  }

  const classId = sessionFields.classId?.stringValue || '';
  const labLat = getNumericField(sessionFields.labLatitude);
  const labLon = getNumericField(sessionFields.labLongitude);
  const radiusMeters = getNumericField(sessionFields.radiusMeters) || DEFAULT_RADIUS_METERS;
  const maxAccuracyMeters = getNumericField(sessionFields.maxAccuracyMeters) || DEFAULT_MAX_ACCURACY_METERS;

  if (!isValidCoordinate(labLat, labLon)) {
    sendJson(res, 400, { error: 'Lokasi laboratorium untuk sesi ini belum dikonfigurasi oleh Asisten.' }, corsOrigin);
    return;
  }

  // 4. Cek membership/enrollment Praktikan pada kelas sesi ini
  const enrollmentId = `${classId}_${callerUid}`;
  const enrollmentFields = await readFirestoreDoc(
    `pertemuan8Data/app/enrollments/${encodeURIComponent(enrollmentId)}`,
    writerToken
  );
  if (!enrollmentFields) {
    sendJson(res, 403, { error: 'Anda tidak terdaftar sebagai peserta pada kelas praktikum ini.' }, corsOrigin);
    return;
  }

  // 5. Cek duplikasi presensi dan konflik izin yang sudah disetujui
  const attendanceDocId = `${sessionId}_${callerUid}`;
  const existingAtt = await readFirestoreDoc(
    `pertemuan8Data/app/attendance/${encodeURIComponent(attendanceDocId)}`,
    writerToken
  );
  if (existingAtt) {
    sendJson(res, 409, { error: 'Kehadiran Anda sudah tercatat pada sesi ini.' }, corsOrigin);
    return;
  }

  const existingLeave = await readFirestoreDoc(
    `pertemuan8Data/app/leaveRequests/${encodeURIComponent(attendanceDocId)}`,
    writerToken
  );
  if (existingLeave && existingLeave.status?.stringValue === 'approved') {
    sendJson(
      res,
      409,
      { error: 'Presensi ditolak karena Anda telah memiliki izin yang disetujui pada sesi ini.' },
      corsOrigin
    );
    return;
  }

  // 6. Hitung ulang jarak Haversine & validasi di sisi server
  const distanceMeters = calculateHaversineDistanceMeters(labLat, labLon, userLat, userLon);
  if (accuracyMeters > maxAccuracyMeters) {
    sendJson(
      res,
      422,
      {
        error: 'Akurasi lokasi belum mencukupi. Coba periksa lokasi kembali.',
        distanceMeters,
        accuracyMeters,
      },
      corsOrigin
    );
    return;
  }
  if (distanceMeters > radiusMeters) {
    sendJson(
      res,
      422,
      {
        error: 'Anda berada di luar radius laboratorium. Silakan mendekat ke lokasi praktikum.',
        distanceMeters,
        radiusMeters,
      },
      corsOrigin
    );
    return;
  }
  if (distanceMeters >= radiusMeters * 0.9 && distanceMeters + accuracyMeters > radiusMeters && accuracyMeters > 15) {
    sendJson(
      res,
      422,
      {
        error: 'Akurasi lokasi belum mencukupi di batas radius. Coba periksa lokasi kembali.',
        distanceMeters,
        radiusMeters,
      },
      corsOrigin
    );
    return;
  }

  // 7. Commit atomik dengan precondition exists: false dan server REQUEST_TIME
  const now = new Date();
  const checkedInAtIso = now.toISOString();
  const attendanceTimeWib = `${formatWibTime(now)} WIB`;
  const studentName = userFields.name?.stringValue || tokenEmail.split('@')[0] || 'Praktikan';
  const studentEmail = (userFields.email?.stringValue || tokenEmail || '').toLowerCase();
  const studentNim = userFields.nim?.stringValue || studentEmail.split('@')[0] || callerUid;

  await commitAtomicAttendance({
    attendanceDocId,
    sessionId,
    studentUid: callerUid,
    studentName,
    studentEmail,
    studentNim,
    distanceMeters,
    accuracyMeters: Number(accuracyMeters.toFixed(1)),
    radiusMeters,
    checkedInAtIso,
    attendanceTimeWib,
    writerToken,
  });

  sendJson(
    res,
    201,
    {
      id: attendanceDocId,
      sessionId,
      studentUid: callerUid,
      studentName,
      studentEmail,
      studentId: studentNim,
      status: 'hadir',
      checkedInAt: checkedInAtIso,
      attendanceTime: attendanceTimeWib,
      distanceMeters,
      locationAccuracyMeters: Number(accuracyMeters.toFixed(1)),
      locationValidated: true,
      radiusMeters,
    },
    corsOrigin
  );
}

module.exports = {
  calculateHaversineDistanceMeters,
  handleLocationAttendanceCheckIn,
};

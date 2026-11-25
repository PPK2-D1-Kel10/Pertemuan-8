import { query, where, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { auth } from '@/config/firebase';
import { getBackendBaseUrl } from '@/services/aiService';
import { getP8Collection } from '@/services/firestorePaths';
import type { AttendanceRecord, SessionRecap } from '@/types';

function mapAttendanceDoc(id: string, d: any): AttendanceRecord {
  return {
    id,
    sessionId: d.sessionId || '',
    studentUid: d.studentUid || '',
    studentName: d.studentName || '',
    studentEmail: d.studentEmail || '',
    studentId: d.studentId,
    attendanceTime: d.attendanceTime || '',
    status: d.status || 'hadir',
    checkedInAt: d.checkedInAt || '',
    distanceMeters: typeof d.distanceMeters === 'number' ? d.distanceMeters : undefined,
    locationAccuracyMeters:
      typeof d.locationAccuracyMeters === 'number' ? d.locationAccuracyMeters : undefined,
    locationValidated: typeof d.locationValidated === 'boolean' ? d.locationValidated : undefined,
    radiusMeters: typeof d.radiusMeters === 'number' ? d.radiusMeters : undefined,
    timestamp: d.timestamp?.toDate ? d.timestamp.toDate().toISOString() : d.timestamp || '',
  };
}

/**
 * Mengirim permintaan presensi ke backend tepercaya Pertemuan-8 (/api/attendance/check-in).
 * Tidak mengizinkan bypass tulis langsung dari klien tanpa validasi lokasi server-side.
 */
export async function recordAttendanceWithLocation(params: {
  sessionId: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  timestampMs: number;
}): Promise<AttendanceRecord> {
  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) {
    throw new Error(
      'Backend validasi presensi lokasi belum tersedia pada jaringan ini. Jalankan melalui demo laptop (localhost) atau konfigurasi EXPO_PUBLIC_BACKEND_URL HTTPS.'
    );
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Sesi autentikasi tidak ditemukan. Silakan masuk kembali.');
  }

  const idToken = await currentUser.getIdToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(`${baseUrl}/api/attendance/check-in`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        sessionId: params.sessionId,
        latitude: params.latitude,
        longitude: params.longitude,
        accuracyMeters: params.accuracyMeters,
        timestampMs: params.timestampMs,
      }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `Presensi gagal diproses (HTTP ${response.status}).`);
    }

    return data as AttendanceRecord;
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('Presensi belum tersimpan. Permintaan ke server melebihi batas waktu.');
    }
    if (err?.message?.includes('Failed to fetch') || err?.message?.includes('Network request failed')) {
      throw new Error('Presensi belum tersimpan. Periksa koneksi internet dan server backend lalu coba kembali.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export function subscribeSessionAttendance(
  sessionId: string,
  callback: (records: AttendanceRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(getP8Collection('attendance'), where('sessionId', '==', sessionId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((dSnap) => mapAttendanceDoc(dSnap.id, dSnap.data()));
      callback(list);
    },
    (error) => {
      console.warn('attendanceService snapshot error:', error?.message);
      if (onError) onError(error);
    }
  );
}

export function subscribeStudentAttendance(
  studentUid: string,
  callback: (records: AttendanceRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(getP8Collection('attendance'), where('studentUid', '==', studentUid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((dSnap) => mapAttendanceDoc(dSnap.id, dSnap.data()));
      callback(list);
    },
    (error) => {
      console.warn('attendanceService snapshot error:', error?.message);
      if (onError) onError(error);
    }
  );
}

export function subscribeAssistantAttendance(
  sessionIds: string[],
  callback: (records: AttendanceRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!sessionIds.length) {
    callback([]);
    return () => {};
  }
  const chunk = sessionIds.slice(0, 10);
  const q = query(getP8Collection('attendance'), where('sessionId', 'in', chunk));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((dSnap) => mapAttendanceDoc(dSnap.id, dSnap.data()));
      callback(list);
    },
    (error) => {
      console.warn('subscribeAssistantAttendance snapshot error:', error?.message);
      if (onError) onError(error);
    }
  );
}

export function computeSessionRecap(
  totalEnrolled: number,
  presentCount: number,
  approvedLeaveCount: number
): SessionRecap {
  const absentCount = Math.max(0, totalEnrolled - presentCount - approvedLeaveCount);
  return {
    sessionId: '',
    totalEnrolled,
    presentCount,
    leaveCount: approvedLeaveCount,
    absentCount,
  };
}

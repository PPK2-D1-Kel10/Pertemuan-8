import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { LocationRadiusView } from '@/components/LocationRadiusView';
import { SessionStatusBadge } from '@/components/SessionStatusBadge';
import { AlertBanner, Button, Card, EmptyState, Icon, LoadingState, Screen, StatusBadge } from '@/components/UI';
import { useAuth } from '@/context/AuthContext';
import { recordAttendanceWithLocation, subscribeSessionAttendance } from '@/services/attendanceService';
import { subscribeStudentLeaveRequests } from '@/services/leaveService';
import {
  checkForegroundLocationPermission,
  requestAndGetCurrentLocation,
  type DeviceLocationReading,
  type LocationPermissionState,
} from '@/services/locationService';
import { subscribeSessionDetail } from '@/services/sessionService';
import { ds } from '@/styles/dashboard';
import { academicTheme } from '@/styles/theme';
import type { AttendanceRecord, PracticumSession } from '@/types';
import { getSessionStatusLabel } from '@/types';
import { formatAttendanceTime } from '@/utils/attendanceValidation';
import {
  DEFAULT_MAX_ACCURACY_METERS,
  DEFAULT_RADIUS_METERS,
  validateLocationForAttendance,
} from '@/utils/locationValidation';

export default function LocationAttendanceScreen() {
  const { sessionId: rawSessionId } = useLocalSearchParams<{ sessionId?: string | string[] }>();
  const sessionId = Array.isArray(rawSessionId) ? rawSessionId[0] : rawSessionId || '';

  const { user, isStudent } = useAuth();
  const [session, setSession] = useState<PracticumSession | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [myLeaveApproved, setMyLeaveApproved] = useState(false);

  const [permissionStatus, setPermissionStatus] = useState<LocationPermissionState>('unknown');
  const [reading, setReading] = useState<DeviceLocationReading | null>(null);
  const [checkingLocation, setCheckingLocation] = useState(false);
  const [locationError, setLocationError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');

  useEffect(() => {
    void checkForegroundLocationPermission().then(setPermissionStatus);
  }, []);

  useEffect(() => {
    if (!user || !sessionId) {
      return;
    }
    const unsub = subscribeSessionDetail(
      sessionId,
      (liveSession) => {
        setSession(liveSession);
        setLoadingSession(false);
      },
      () => setLoadingSession(false)
    );
    return () => unsub();
  }, [user, sessionId]);

  useEffect(() => {
    if (!user || !sessionId) return;
    const unsub = subscribeSessionAttendance(sessionId, (list) => setAttendanceRecords(list));
    return () => unsub();
  }, [user, sessionId]);

  useEffect(() => {
    if (!user || !sessionId) return;
    const unsub = subscribeStudentLeaveRequests(user.uid, (leaves) => {
      const approved = leaves.find((l) => l.sessionId === sessionId && l.status === 'approved');
      setMyLeaveApproved(Boolean(approved));
    });
    return () => unsub();
  }, [user, sessionId]);

  const handleCheckLocation = async () => {
    setCheckingLocation(true);
    setLocationError('');
    setSubmitError('');
    try {
      const pos = await requestAndGetCurrentLocation();
      setPermissionStatus(pos.permissionStatus);
      setReading(pos);
    } catch (err: any) {
      if (err?.code === 'permission_denied') {
        setPermissionStatus('denied');
      }
      setLocationError(
        err?.message || 'Lokasi perangkat belum dapat ditemukan. Pastikan layanan lokasi aktif dan coba kembali.'
      );
    } finally {
      setCheckingLocation(false);
    }
  };

  const isLoadingSession = Boolean(user && sessionId) && loadingSession;

  if (isLoadingSession) {
    return (
      <Screen title="Presensi Berbasis Lokasi" subtitle="Memuat detail sesi praktikum...">
        <LoadingState message="Mengambil informasi sesi dan laboratorium..." />
      </Screen>
    );
  }

  if (!session) {
    return (
      <Screen title="Presensi Berbasis Lokasi" subtitle="Sesi tidak ditemukan.">
        <EmptyState message="Sesi praktikum tidak ditemukan atau belum tersedia." />
        <Button label="Kembali ke Jadwal" variant="secondary" onPress={() => router.replace('/schedule')} />
      </Screen>
    );
  }

  const statusLabel = getSessionStatusLabel(session.status);
  const isOpen = statusLabel === 'Berlangsung';
  const isClosed = statusLabel === 'Selesai';
  const myRecord = attendanceRecords.find((r) => r.studentUid === user?.uid);

  const radiusMeters = session.radiusMeters ?? DEFAULT_RADIUS_METERS;
  const maxAccuracyMeters = session.maxAccuracyMeters ?? DEFAULT_MAX_ACCURACY_METERS;

  const locValidation = reading
    ? validateLocationForAttendance({
        labLatitude: session.labLatitude,
        labLongitude: session.labLongitude,
        radiusMeters,
        maxAccuracyMeters,
        userLatitude: reading.latitude,
        userLongitude: reading.longitude,
        accuracyMeters: reading.accuracyMeters,
        timestampMs: reading.timestampMs,
      })
    : null;

  const canConfirm =
    Boolean(user) &&
    isStudent &&
    isOpen &&
    !myRecord &&
    !myLeaveApproved &&
    Boolean(reading) &&
    Boolean(locValidation?.valid) &&
    !checkingLocation &&
    !submitting;

  const handleConfirmAttendance = async () => {
    if (!reading || !canConfirm) return;
    setSubmitting(true);
    setSubmitError('');
    setSubmitSuccess('');
    try {
      const saved = await recordAttendanceWithLocation({
        sessionId: session.id,
        latitude: reading.latitude,
        longitude: reading.longitude,
        accuracyMeters: reading.accuracyMeters,
        timestampMs: reading.timestampMs,
      });
      setSubmitSuccess(
        `Kehadiran berhasil disimpan pada ${saved.attendanceTime} (jarak ${saved.distanceMeters} m).`
      );
    } catch (err: any) {
      setSubmitError(err?.message || 'Presensi belum tersimpan. Periksa koneksi internet dan coba kembali.');
    } finally {
      setSubmitting(false);
    }
  };

  const permLabel =
    permissionStatus === 'granted'
      ? 'Diizinkan'
      : permissionStatus === 'denied'
        ? 'Ditolak'
        : 'Belum Diminta';

  const lastUpdatedText = reading ? `${formatAttendanceTime(new Date(reading.timestampMs))} WIB` : 'Belum diperiksa';
  const distanceText =
    locValidation && typeof locValidation.distanceMeters === 'number'
      ? `${locValidation.distanceMeters.toFixed(1)} meter`
      : '-';
  const accuracyText = reading ? `±${Math.round(reading.accuracyMeters)} meter (batas ${maxAccuracyMeters} m)` : '-';

  return (
    <Screen
      title="Presensi Berbasis Lokasi"
      subtitle="Validasi lokasi perangkat terhadap titik laboratorium sebelum mencatat kehadiran."
    >
      {/* Informasi Sesi & Laboratorium */}
      <Card>
        <View style={ds.sessionHeader}>
          <View style={ds.iconButton}>
            <Icon name="location-outline" color={academicTheme.primary} />
          </View>
          <View style={ds.grow}>
            <Text style={ds.cardTitle}>{session.practicumName}</Text>
            <Text style={ds.small}>{session.className}</Text>
          </View>
          <SessionStatusBadge status={statusLabel} />
        </View>

        <View style={ds.divider} />

        <View style={ds.wrap}>
          <Text style={ds.small}>
            Tanggal: <Text style={{ fontWeight: '700', color: academicTheme.text }}>{session.date}</Text>
          </Text>
          <Text style={ds.small}>
            Waktu: <Text style={{ fontWeight: '700', color: academicTheme.text }}>{session.startTime} - {session.endTime} WIB</Text>
          </Text>
        </View>
        <View style={ds.wrap}>
          <Text style={ds.small}>
            Laboratorium: <Text style={{ fontWeight: '700', color: academicTheme.text }}>{session.labName || 'Belum Dikonfigurasi'}</Text>
          </Text>
          <Text style={ds.small}>
            Radius Diizinkan: <Text style={{ fontWeight: '700', color: academicTheme.primary }}>{radiusMeters} meter</Text>
          </Text>
        </View>
      </Card>

      {/* Status Kehadiran / Izin */}
      {myRecord ? (
        <AlertBanner
          type="success"
          message={`Kehadiran Anda sudah tercatat pada ${myRecord.attendanceTime}${typeof myRecord.distanceMeters === 'number' ? ` • Jarak ${myRecord.distanceMeters} m (Lokasi Terverifikasi)` : ''}.`}
        />
      ) : null}

      {submitSuccess && !myRecord ? <AlertBanner type="success" message={submitSuccess} /> : null}

      {myLeaveApproved ? (
        <AlertBanner
          type="warning"
          message="Anda memiliki izin yang disetujui pada sesi ini sehingga presensi tidak diperlukan."
        />
      ) : null}

      {!isStudent ? (
        <AlertBanner type="info" message="Halaman presensi mandiri hanya dapat digunakan oleh akun Praktikan." />
      ) : null}

      {isClosed ? (
        <AlertBanner type="error" message="Sesi presensi sudah ditutup oleh Asisten." />
      ) : !isOpen ? (
        <AlertBanner type="warning" message="Sesi presensi belum dibuka oleh Asisten. Tunggu hingga status Berlangsung." />
      ) : null}

      {/* Panel Verifikasi Lokasi */}
      <Card>
        <View style={[ds.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          <Text style={ds.cardTitle}>Status Lokasi Perangkat</Text>
          {locValidation ? (
            <StatusBadge status={locValidation.valid ? 'Lokasi Terverifikasi' : 'Di Luar Radius'} />
          ) : (
            <StatusBadge status={permLabel} />
          )}
        </View>

        <View style={ds.stats}>
          <View style={ds.stat}>
            <Text style={ds.statLabel}>Izin Lokasi</Text>
            <Text style={[ds.cardTitle, { fontSize: 15 }]}>{permLabel}</Text>
          </View>
          <View style={ds.stat}>
            <Text style={ds.statLabel}>Jarak ke Lab</Text>
            <Text style={[ds.cardTitle, { fontSize: 15 }]}>{distanceText}</Text>
          </View>
          <View style={ds.stat}>
            <Text style={ds.statLabel}>Akurasi GPS</Text>
            <Text style={[ds.cardTitle, { fontSize: 15 }]}>{accuracyText}</Text>
          </View>
          <View style={ds.stat}>
            <Text style={ds.statLabel}>Terakhir Diperbarui</Text>
            <Text style={[ds.cardTitle, { fontSize: 15 }]}>{lastUpdatedText}</Text>
          </View>
        </View>

        <LocationRadiusView
          labName={session.labName || 'Laboratorium'}
          radiusMeters={radiusMeters}
          distanceMeters={locValidation?.distanceMeters}
          accuracyMeters={reading?.accuracyMeters}
          isWithinRadius={locValidation?.valid}
        />

        {locationError ? <AlertBanner type="error" message={locationError} /> : null}
        {locValidation && !locValidation.valid ? <AlertBanner type="warning" message={locValidation.message} /> : null}
        {locValidation && locValidation.valid ? (
          <AlertBanner
            type="success"
            message={`Anda berada di dalam radius laboratorium (${locValidation.distanceMeters} m dari ${radiusMeters} m). Silakan tekan Konfirmasi Kehadiran.`}
          />
        ) : null}
        {submitError ? <AlertBanner type="error" message={submitError} /> : null}

        {Platform.OS === 'web' ? (
          <Text style={ds.small}>
            Catatan Web: Geolocation bekerja langsung di localhost. Jika diakses dari jaringan/perangkat lain, wajib menggunakan HTTPS.
          </Text>
        ) : null}

        <View style={ds.wrap}>
          <Button
            label={reading ? 'Perbarui Lokasi' : 'Periksa Lokasi'}
            variant="secondary"
            onPress={handleCheckLocation}
            loading={checkingLocation}
            disabled={checkingLocation || submitting || Boolean(myRecord)}
          />
          <Button
            label="Konfirmasi Kehadiran"
            variant="primary"
            onPress={handleConfirmAttendance}
            loading={submitting}
            disabled={!canConfirm}
          />
        </View>
      </Card>

      <View style={ds.wrap}>
        <Button
          label="Kembali ke Detail Sesi"
          variant="secondary"
          onPress={() => router.replace({ pathname: '/detail', params: { id: session.id } })}
        />
        <Button label="Ajukan Izin Praktikum" variant="secondary" onPress={() => router.push('/leave')} />
      </View>
    </Screen>
  );
}

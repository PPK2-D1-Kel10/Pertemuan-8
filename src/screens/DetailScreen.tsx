import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { AlertBanner, Button, Card, EmptyState, Screen, SessionCard, StatusBadge } from '@/components/UI';
import { useAuth } from '@/context/AuthContext';
import { subscribeSessionAttendance } from '@/services/attendanceService';
import { subscribeSessionLeaveRequests, subscribeStudentLeaveRequests } from '@/services/leaveService';
import { closeSession, openSession, subscribeSessionDetail } from '@/services/sessionService';
import { ds } from '@/styles/dashboard';
import type { AttendanceRecord, LeaveRequest, PracticumSession } from '@/types';
import { getSessionStatusLabel } from '@/types';
import { DEFAULT_MAX_ACCURACY_METERS, DEFAULT_RADIUS_METERS } from '@/utils/locationValidation';

export default function DetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const sessionId = id || '';
  const { user, isAssistant, isStudent } = useAuth();

  const [session, setSession] = useState<PracticumSession | null>(null);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [leaveRecords, setLeaveRecords] = useState<LeaveRequest[]>([]);
  const [myLeaveApproved, setMyLeaveApproved] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  useEffect(() => {
    if (!user || !sessionId) return;
    const unsub = subscribeSessionDetail(sessionId, (liveSession) => {
      setSession(liveSession);
    });
    return () => unsub();
  }, [user, sessionId]);

  useEffect(() => {
    if (!user || !sessionId) return;
    const unsub = subscribeSessionAttendance(sessionId, (list) => {
      setAttendanceRecords(list);
    });
    return () => unsub();
  }, [user, sessionId]);

  useEffect(() => {
    if (!user || !sessionId) return;
    if (isAssistant) {
      const unsub = subscribeSessionLeaveRequests(sessionId, (list) => {
        setLeaveRecords(list);
      });
      return () => unsub();
    }
    const unsub = subscribeStudentLeaveRequests(user.uid, (leaves) => {
      const match = leaves.find((l) => l.sessionId === sessionId && l.status === 'approved');
      setMyLeaveApproved(Boolean(match));
    });
    return () => unsub();
  }, [user, sessionId, isAssistant]);

  const handleOpenSession = async () => {
    if (!session) return;
    setActionLoading(true);
    setFeedbackError('');
    try {
      await openSession(session.id);
    } catch (err: any) {
      setFeedbackError(err?.message || 'Gagal membuka sesi presensi.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCloseSession = async () => {
    if (!session) return;
    setActionLoading(true);
    setFeedbackError('');
    try {
      await closeSession(session.id);
      setConfirmClose(false);
    } catch (err: any) {
      setFeedbackError(err?.message || 'Gagal menutup sesi presensi.');
    } finally {
      setActionLoading(false);
    }
  };

  if (!session) {
    return (
      <Screen title="Detail Sesi" subtitle="Informasi pelaksanaan dan lokasi praktikum.">
        <EmptyState message="Sesi tidak ditemukan atau sedang dimuat dari Cloud Firestore." />
        <Button label="Kembali ke Jadwal" variant="secondary" onPress={() => router.replace('/schedule')} />
      </Screen>
    );
  }

  const statusLabel = getSessionStatusLabel(session.status);
  const isOpen = statusLabel === 'Berlangsung';
  const isClosed = statusLabel === 'Selesai';
  const isScheduled = statusLabel === 'Belum Dibuka';
  const myAttendance = attendanceRecords.find((r) => r.studentUid === user?.uid);

  const presentCount = attendanceRecords.length;
  const approvedLeavesCount = leaveRecords.filter((l) => l.status === 'approved').length;

  return (
    <Screen title="Detail Sesi" subtitle="Informasi pelaksanaan, lokasi laboratorium, dan akses ke halaman presensi.">
      <SessionCard
        session={{
          id: session.id,
          practicalName: session.practicumName,
          className: session.className,
          date: session.date,
          startTime: session.startTime,
          endTime: session.endTime,
          status: statusLabel,
          labName: session.labName,
          radiusMeters: session.radiusMeters,
        }}
        onPress={() => {}}
      />

      {/* Informasi Lokasi Laboratorium (Tanpa koordinat mentah untuk Praktikan) */}
      <Card>
        <Text style={ds.cardTitle}>Konfigurasi Lokasi Presensi</Text>
        <View style={ds.wrap}>
          <Text style={ds.small}>
            Laboratorium: <Text style={{ fontWeight: '700' }}>{session.labName || 'Belum Dikonfigurasi'}</Text>
          </Text>
          <Text style={ds.small}>
            Radius Presensi: <Text style={{ fontWeight: '700' }}>{session.radiusMeters ?? DEFAULT_RADIUS_METERS} meter</Text>
          </Text>
          <Text style={ds.small}>
            Batas Akurasi: <Text style={{ fontWeight: '700' }}>{session.maxAccuracyMeters ?? DEFAULT_MAX_ACCURACY_METERS} meter</Text>
          </Text>
        </View>
      </Card>

      {feedbackError ? <AlertBanner type="error" message={feedbackError} /> : null}

      {/* Praktikan: hanya informasi + tombol menuju halaman presensi khusus /attendance/[sessionId] */}
      {isStudent ? (
        <Card>
          <Text style={ds.cardTitle}>Presensi Berbasis Lokasi</Text>
          {myAttendance ? (
            <AlertBanner
              type="success"
              message={`Anda sudah tercatat hadir pada ${myAttendance.attendanceTime}${typeof myAttendance.distanceMeters === 'number' ? ` (${myAttendance.distanceMeters} m dari lab)` : ''}.`}
            />
          ) : myLeaveApproved ? (
            <AlertBanner type="warning" message="Izin Anda telah disetujui pada sesi ini." />
          ) : (
            <Text style={ds.small}>
              Pencatatan kehadiran dilakukan melalui halaman khusus presensi yang memverifikasi jarak perangkat terhadap laboratorium secara real-time.
            </Text>
          )}
          <Button
            label={myAttendance ? 'Lihat Halaman Presensi' : 'Buka Halaman Presensi'}
            onPress={() => router.push({ pathname: '/attendance/[sessionId]', params: { sessionId: session.id } })}
          />
        </Card>
      ) : null}

      {/* Asisten: Kontrol Sesi & Rekap Ringkas */}
      {isAssistant ? (
        <>
          <Card>
            <Text style={ds.cardTitle}>Kontrol Status Sesi</Text>
            {isScheduled ? (
              <>
                <Text style={ds.small}>Buka sesi presensi agar Praktikan dapat melakukan check-in berbasis lokasi.</Text>
                <Button label="Buka Presensi" onPress={handleOpenSession} loading={actionLoading} disabled={actionLoading} />
              </>
            ) : null}
            {isOpen &&
              (confirmClose ? (
                <View style={ds.notice}>
                  <Text style={ds.noticeText}>
                    Tutup sesi {session.practicumName}? Sesi yang sudah ditutup tidak dapat dibuka kembali.
                  </Text>
                  <View style={ds.wrap}>
                    <Button
                      label="Ya, Tutup Sesi"
                      variant="danger"
                      onPress={handleCloseSession}
                      loading={actionLoading}
                      disabled={actionLoading}
                    />
                    <Button label="Batal" variant="secondary" onPress={() => setConfirmClose(false)} />
                  </View>
                </View>
              ) : (
                <Button label="Tutup Presensi" variant="danger" onPress={() => setConfirmClose(true)} />
              ))}
            {isClosed ? (
              <AlertBanner type="info" message="Sesi telah ditutup permanen. Data kehadiran tersimpan di rekap Asisten." />
            ) : null}
          </Card>

          <Card>
            <View style={[ds.row, { justifyContent: 'space-between' }]}>
              <Text style={ds.cardTitle}>Ringkasan Kehadiran Sesi</Text>
              <StatusBadge status={`${presentCount} Hadir`} />
            </View>
            <Text style={ds.small}>
              Tercatat {presentCount} praktikan hadir tervalidasi lokasi • {approvedLeavesCount} izin disetujui.
            </Text>
            <Button
              label="Buka Rekap Lengkap"
              variant="secondary"
              onPress={() => router.push({ pathname: '/history', params: { id: session.id } })}
            />
          </Card>
        </>
      ) : null}

      <Button label="Kembali ke Jadwal" variant="secondary" onPress={() => router.replace('/schedule')} />
    </Screen>
  );
}

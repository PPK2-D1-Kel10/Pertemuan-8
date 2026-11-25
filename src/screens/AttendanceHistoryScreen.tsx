import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, EmptyState, LoadingState, Screen, StatusBadge } from '@/components/UI';
import { useAuth } from '@/context/AuthContext';
import { subscribeStudentAttendance } from '@/services/attendanceService';
import { subscribeStudentLeaveRequests } from '@/services/leaveService';
import { subscribeSessions } from '@/services/sessionService';
import { ds } from '@/styles/dashboard';
import type { AttendanceRecord, LeaveRequest, PracticumSession } from '@/types';
import { getSessionStatusLabel } from '@/types';

export default function AttendanceHistoryScreen() {
  const { user } = useAuth();

  const [sessions, setSessions] = useState<PracticumSession[]>([]);
  const [myAttendance, setMyAttendance] = useState<AttendanceRecord[]>([]);
  const [myLeaves, setMyLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Subscribe to live sessions
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeSessions((list) => {
      setSessions(list);
      setLoading(false);
    });
    return () => unsub();
  }, [user]);

  // Subscribe to student's live attendance
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeStudentAttendance(user.uid, (list) => {
      setMyAttendance(list);
    });
    return () => unsub();
  }, [user]);

  // Subscribe to student's live leaves
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeStudentLeaveRequests(user.uid, (list) => {
      setMyLeaves(list);
    });
    return () => unsub();
  }, [user]);

  const activeAttendance = myAttendance;
  const approvedLeaves = myLeaves.filter((l) => l.status === 'approved');

  return (
    <Screen
      title="Riwayat Presensi Mahasiswa"
      subtitle="Periksa rekam jejak kehadiran dan status izin pada setiap sesi praktikum."
    >
      <View style={ds.stats}>
        <View style={ds.stat}>
          <Text style={ds.statNumber}>{activeAttendance.length}</Text>
          <Text style={ds.statLabel}>Sesi Dihadiri</Text>
        </View>
        <View style={ds.stat}>
          <Text style={ds.statNumber}>{approvedLeaves.length}</Text>
          <Text style={ds.statLabel}>Izin Disetujui</Text>
        </View>
        <View style={ds.stat}>
          <Text style={ds.statNumber}>{sessions.length}</Text>
          <Text style={ds.statLabel}>Total Sesi Praktikum</Text>
        </View>
      </View>

      {loading ? <LoadingState message="Memuat riwayat presensi dari Firestore..." /> : null}

      {!loading && !activeAttendance.length && !approvedLeaves.length ? (
        <EmptyState message="Belum ada catatan kehadiranmu. Buka jadwal dan lakukan presensi berbasis lokasi pada sesi yang sedang berlangsung." />
      ) : null}

      {sessions.map((session) => {
        const record = activeAttendance.find(
          (item) => item.sessionId === session.id
        );
        const leaveItem = myLeaves.find((l) => l.sessionId === session.id);
        const statusLabel = getSessionStatusLabel(session.status);
        const isClosed = statusLabel === 'Selesai';
        const isOpen = statusLabel === 'Berlangsung';

        let badgeStatus = 'Belum presensi';
        let statusDescription = 'Sesi belum dibuka oleh asisten.';

        if (record) {
          badgeStatus = 'Hadir';
          const distanceText =
            typeof record.distanceMeters === 'number'
              ? ` • Jarak ${record.distanceMeters} m dari titik lab`
              : '';
          statusDescription = `Tercatat hadir pada ${record.attendanceTime}${distanceText}`;
        } else if (leaveItem && leaveItem.status === 'approved') {
          badgeStatus = 'Diterima';
          statusDescription = `Izin disetujui: ${leaveItem.reason}${leaveItem.aiCategory ? ` (${leaveItem.aiCategory})` : ''}`;
        } else if (leaveItem && leaveItem.status === 'pending') {
          badgeStatus = 'Menunggu';
          statusDescription = `Pengajuan izin masih menunggu verifikasi asisten.`;
        } else if (isClosed) {
          badgeStatus = 'Tidak presensi';
          statusDescription = 'Tidak ada catatan kehadiranmu pada sesi ini.';
        } else if (isOpen) {
          badgeStatus = 'Belum presensi';
          statusDescription = 'Sesi sedang berlangsung. Buka halaman presensi lokasi untuk melakukan check-in.';
        }

        return (
          <Card key={session.id}>
            <Text style={ds.cardTitle}>{session.practicumName}</Text>
            <Text style={ds.small}>
              Tanggal: {session.date} / {session.className} ({session.startTime} - {session.endTime} WIB)
            </Text>

            <View style={ds.wrap}>
              <StatusBadge status={badgeStatus} />
              {record?.locationValidated ? <StatusBadge status="Lokasi Terverifikasi" /> : null}
            </View>

            <Text style={ds.subtitle}>{statusDescription}</Text>

            <View style={ds.wrap}>
              {isOpen && !record && !leaveItem ? (
                <Button
                  label="Buka Halaman Presensi"
                  onPress={() =>
                    router.push({
                      pathname: '/attendance/[sessionId]',
                      params: { sessionId: session.id },
                    })
                  }
                />
              ) : null}
              <Button
                label="Lihat Detail Sesi"
                variant="secondary"
                onPress={() =>
                  router.push({
                    pathname: '/detail',
                    params: { id: session.id },
                  })
                }
              />
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

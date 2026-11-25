import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { SessionStatusBadge } from '@/components/SessionStatusBadge';
import { Button, Card, EmptyState, Screen, StatusBadge } from '@/components/UI';
import { useAuth } from '@/context/AuthContext';
import { subscribeAssistantAttendance } from '@/services/attendanceService';
import { subscribeAssistantLeaveRequests } from '@/services/leaveService';
import { subscribeSessions } from '@/services/sessionService';
import { ds } from '@/styles/dashboard';
import type { AttendanceRecord, LeaveRequest, PracticumSession } from '@/types';
import { getSessionStatusLabel } from '@/types';

export default function AttendanceRecapScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const { user, isAssistant } = useAuth();

  const [sessions, setSessions] = useState<PracticumSession[]>([]);
  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([]);
  const [leaveList, setLeaveList] = useState<LeaveRequest[]>([]);

  const selectedId = Array.isArray(id) ? id[0] : id;

  useEffect(() => {
    if (!user || !isAssistant) return;
    const unsub = subscribeSessions((list) => setSessions(list), user.uid);
    return () => unsub();
  }, [user, isAssistant]);

  const sessionIdsKey = useMemo(() => sessions.map((s) => s.id).join(','), [sessions]);

  useEffect(() => {
    if (!user || !isAssistant || !sessions.length) {
      return;
    }
    const ids = sessions.map((s) => s.id);
    const unsub = subscribeAssistantAttendance(ids, (list) => setAttendanceList(list));
    return () => unsub();
  }, [user, isAssistant, sessionIdsKey, sessions]);

  useEffect(() => {
    if (!user || !isAssistant) return;
    const unsub = subscribeAssistantLeaveRequests((list) => setLeaveList(list));
    return () => unsub();
  }, [user, isAssistant]);

  if (!isAssistant) {
    return (
      <Screen title="Rekap Kehadiran" subtitle="Rekapitulasi presensi praktikum.">
        <EmptyState message="Rekap presensi hanya dapat diakses oleh Asisten Praktikum." />
      </Screen>
    );
  }

  const displayedSessions = sessions.filter((s) => !selectedId || s.id === selectedId);
  const effectiveAttendance = sessions.length ? attendanceList : [];
  const relevantAttendance = effectiveAttendance.filter((r) => displayedSessions.some((s) => s.id === r.sessionId));
  const relevantLeaves = leaveList.filter(
    (l) => l.status === 'approved' && displayedSessions.some((s) => s.id === l.sessionId)
  );

  return (
    <Screen
      title="Rekap Presensi Praktikan"
      subtitle="Rekap kehadiran tervalidasi lokasi, jarak, dan izin yang disetujui secara real-time."
    >
      <View style={ds.stats}>
        <View style={ds.stat}>
          <Text style={ds.statNumber}>{displayedSessions.length}</Text>
          <Text style={ds.statLabel}>Sesi Ditampilkan</Text>
        </View>
        <View style={ds.stat}>
          <Text style={ds.statNumber}>{relevantAttendance.length}</Text>
          <Text style={ds.statLabel}>Total Hadir</Text>
        </View>
        <View style={ds.stat}>
          <Text style={ds.statNumber}>{relevantLeaves.length}</Text>
          <Text style={ds.statLabel}>Izin Disetujui</Text>
        </View>
      </View>

      {displayedSessions.length ? (
        displayedSessions.map((session) => {
          const sessionRecords = attendanceList.filter((r) => r.sessionId === session.id);
          const sessionLeaves = leaveList.filter((l) => l.sessionId === session.id && l.status === 'approved');
          const statusLabel = getSessionStatusLabel(session.status);

          return (
            <Card key={session.id}>
              <View style={ds.sessionHeader}>
                <View style={ds.grow}>
                  <Text style={ds.cardTitle}>{session.practicumName}</Text>
                  <Text style={ds.small}>
                    {session.className} • {session.date} ({session.startTime} - {session.endTime} WIB)
                  </Text>
                  {session.labName ? (
                    <Text style={ds.small}>
                      📍 {session.labName} (Radius {session.radiusMeters ?? 100}m)
                    </Text>
                  ) : null}
                </View>
                <SessionStatusBadge status={statusLabel} />
              </View>

              <View style={ds.divider} />

              <Text style={[ds.small, { fontWeight: '700' }]}>
                Daftar Hadir Tervalidasi ({sessionRecords.length}):
              </Text>
              {sessionRecords.length ? (
                sessionRecords.map((rec) => (
                  <View
                    key={rec.id}
                    style={[
                      ds.wrap,
                      {
                        justifyContent: 'space-between',
                        paddingVertical: 8,
                        borderBottomWidth: 1,
                        borderBottomColor: '#E2E8F0',
                      },
                    ]}
                  >
                    <View style={ds.grow}>
                      <Text style={{ fontWeight: '700', color: '#0F172A' }}>{rec.studentName}</Text>
                      <Text style={ds.small}>
                        Waktu: {rec.attendanceTime}
                        {typeof rec.distanceMeters === 'number' ? ` • Jarak: ${rec.distanceMeters} m` : ''}
                        {typeof rec.locationAccuracyMeters === 'number'
                          ? ` • Akurasi: ±${Math.round(rec.locationAccuracyMeters)} m`
                          : ''}
                      </Text>
                    </View>
                    <View style={ds.wrap}>
                      <StatusBadge status="Hadir" />
                      {rec.locationValidated ? <StatusBadge status="Lokasi Terverifikasi" /> : null}
                    </View>
                  </View>
                ))
              ) : (
                <Text style={ds.small}>Belum ada peserta tercatat hadir pada sesi ini.</Text>
              )}

              {sessionLeaves.length ? (
                <>
                  <Text style={[ds.small, { fontWeight: '700', marginTop: 8 }]}>
                    Peserta Izin Disetujui ({sessionLeaves.length}):
                  </Text>
                  {sessionLeaves.map((leave) => (
                    <View
                      key={leave.id}
                      style={[ds.row, { justifyContent: 'space-between', paddingVertical: 4 }]}
                    >
                      <View style={ds.grow}>
                        <Text style={{ fontWeight: '600', color: '#0F172A' }}>{leave.studentName}</Text>
                        <Text style={ds.small}>{leave.aiCategory || leave.reason}</Text>
                      </View>
                      <StatusBadge status="Diterima" />
                    </View>
                  ))}
                </>
              ) : null}
            </Card>
          );
        })
      ) : (
        <EmptyState message="Tidak ada sesi praktikum yang Anda kelola untuk ditampilkan." />
      )}

      {selectedId ? (
        <Button label="Lihat Semua Sesi" variant="secondary" onPress={() => router.replace('/history')} />
      ) : null}
      <Button label="Kembali ke Jadwal Sesi" variant="secondary" onPress={() => router.replace('/schedule')} />
    </Screen>
  );
}

import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, Card, EmptyState, Icon, Screen, SessionCard, StatusBadge } from '@/components/UI';
import { useAuth } from '@/context/AuthContext';
import { subscribeAssistantAttendance, subscribeStudentAttendance } from '@/services/attendanceService';
import { subscribeClasses } from '@/services/classService';
import { subscribeAssistantLeaveRequests, subscribeStudentLeaveRequests } from '@/services/leaveService';
import { subscribeSessions } from '@/services/sessionService';
import { ds } from '@/styles/dashboard';
import { academicTheme } from '@/styles/theme';
import type { AttendanceRecord, LeaveRequest, PracticumClass, PracticumSession } from '@/types';
import { getSessionStatusLabel } from '@/types';

export default function HomeScreen() {
  const { user, profile, isAssistant } = useAuth();

  const [sessions, setSessions] = useState<PracticumSession[]>([]);
  const [classes, setClasses] = useState<PracticumClass[]>([]);
  const [myAttendance, setMyAttendance] = useState<AttendanceRecord[]>([]);
  const [assistantAttendance, setAssistantAttendance] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);

  const displayName = profile?.name || user?.displayName || user?.email?.split('@')[0] || 'Pengguna';

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeSessions(
      (list) => setSessions(list),
      isAssistant ? user.uid : undefined
    );
    return () => unsub();
  }, [user, isAssistant]);

  useEffect(() => {
    if (!user || !isAssistant) return;
    const unsub = subscribeClasses((list) => setClasses(list), user.uid);
    return () => unsub();
  }, [user, isAssistant]);

  useEffect(() => {
    if (!user || isAssistant) return;
    const unsub = subscribeStudentAttendance(user.uid, (list) => setMyAttendance(list));
    return () => unsub();
  }, [user, isAssistant]);

  const assistantSessionIdsKey = useMemo(
    () => (isAssistant ? sessions.map((s) => s.id).join(',') : ''),
    [isAssistant, sessions]
  );

  useEffect(() => {
    if (!user || !isAssistant || !sessions.length) {
      return;
    }
    const unsub = subscribeAssistantAttendance(
      sessions.map((s) => s.id),
      (list) => setAssistantAttendance(list)
    );
    return () => unsub();
  }, [user, isAssistant, assistantSessionIdsKey, sessions]);

  useEffect(() => {
    if (!user) return;
    if (isAssistant) {
      const unsub = subscribeAssistantLeaveRequests((list) => setLeaveRequests(list));
      return () => unsub();
    }
    const unsub = subscribeStudentLeaveRequests(user.uid, (list) => setLeaveRequests(list));
    return () => unsub();
  }, [user, isAssistant]);

  const activeAssistantAttendance = isAssistant && sessions.length ? assistantAttendance : [];
  const liveSessions = sessions.filter((s) => s.status === 'open' || s.status === 'Berlangsung');
  const upcomingSessions = sessions.filter((s) => getSessionStatusLabel(s.status) === 'Belum Dibuka');
  const nearestSession = liveSessions[0] || upcomingSessions[0] || sessions[0] || null;
  const pendingLeaves = leaveRequests.filter((l) => l.status === 'pending');

  const stats = isAssistant
    ? [
        { label: 'Jumlah Kelas', count: classes.length, icon: 'library-outline' as const },
        { label: 'Sesi Aktif', count: liveSessions.length, icon: 'radio-outline' as const },
        { label: 'Peserta Hadir', count: activeAssistantAttendance.length, icon: 'checkmark-circle-outline' as const },
        { label: 'Izin Menunggu', count: pendingLeaves.length, icon: 'document-text-outline' as const },
      ]
    : [
        { label: 'Total Sesi', count: sessions.length, icon: 'calendar-outline' as const },
        { label: 'Sesi Dibuka', count: liveSessions.length, icon: 'radio-outline' as const },
        { label: 'Kehadiran Saya', count: myAttendance.length, icon: 'checkmark-circle-outline' as const },
        { label: 'Izin Diajukan', count: leaveRequests.length, icon: 'document-text-outline' as const },
      ];

  return (
    <Screen title="Dashboard" subtitle="Ringkasan aktivitas praktikum dan presensi berbasis lokasi.">
      <View style={ds.hero}>
        <Text style={ds.eyebrow}>RUANG {isAssistant ? 'ASISTEN PRAKTIKUM' : 'PRAKTIKAN'}</Text>
        <Text style={ds.heroTitle}>Halo, {displayName}!</Text>
        <Text style={ds.heroText}>
          {isAssistant
            ? 'Kelola kelas, atur titik laboratorium dan radius, pantau kehadiran real-time, serta tinjau izin dengan dukungan AI.'
            : 'Pantau jadwal terdekat, buka halaman presensi berbasis lokasi saat sesi berlangsung, atau ajukan izin praktikum.'}
        </Text>
        <View style={ds.wrap}>
          {isAssistant ? (
            <>
              <Button label="Tambah / Kelola Sesi" onPress={() => router.push('/schedule')} />
              <Button label="Pemeriksaan Izin" variant="secondary" onPress={() => router.push('/leave')} />
            </>
          ) : (
            <>
              <Button
                label={liveSessions.length ? 'Menuju Presensi Lokasi' : 'Lihat Jadwal Praktikum'}
                onPress={() =>
                  liveSessions.length
                    ? router.push({ pathname: '/attendance/[sessionId]', params: { sessionId: liveSessions[0].id } })
                    : router.push('/schedule')
                }
              />
              <Button label="Ajukan Izin" variant="secondary" onPress={() => router.push('/leave')} />
            </>
          )}
        </View>
      </View>

      {/* Metrics Row (Data Nyata dari Firestore) */}
      <View style={ds.stats}>
        {stats.map((stat) => (
          <View style={ds.stat} key={stat.label}>
            <Icon name={stat.icon} color={academicTheme.primary} />
            <Text style={ds.statNumber}>{stat.count}</Text>
            <Text style={ds.statLabel}>{stat.label}</Text>
          </View>
        ))}
      </View>

      {/* Jadwal Terdekat & Status Izin Terbaru untuk Praktikan */}
      {!isAssistant ? (
        <View style={ds.actions}>
          <Card>
            <Text style={ds.cardTitle}>Jadwal Terdekat</Text>
            {nearestSession ? (
              <>
                <Text style={{ fontWeight: '700', color: academicTheme.text }}>{nearestSession.practicumName}</Text>
                <Text style={ds.small}>
                  {nearestSession.date} • {nearestSession.startTime} - {nearestSession.endTime} WIB
                </Text>
                <Text style={ds.small}>📍 {nearestSession.labName || 'Laboratorium belum diatur'}</Text>
                <Button
                  label="Buka Halaman Presensi"
                  variant="secondary"
                  onPress={() =>
                    router.push({ pathname: '/attendance/[sessionId]', params: { sessionId: nearestSession.id } })
                  }
                />
              </>
            ) : (
              <Text style={ds.small}>Belum ada jadwal praktikum terdaftar.</Text>
            )}
          </Card>

          <Card>
            <Text style={ds.cardTitle}>Status Pengajuan Izin</Text>
            {leaveRequests.length ? (
              <>
                <View style={[ds.row, { justifyContent: 'space-between' }]}>
                  <Text style={{ fontWeight: '700', color: academicTheme.text, flex: 1 }}>
                    {leaveRequests[0].practicumName}
                  </Text>
                  <StatusBadge
                    status={
                      leaveRequests[0].status === 'approved'
                        ? 'Diterima'
                        : leaveRequests[0].status === 'rejected'
                          ? 'Ditolak'
                          : 'Menunggu'
                    }
                  />
                </View>
                <Text style={ds.small} numberOfLines={2}>
                  {leaveRequests[0].reason}
                </Text>
              </>
            ) : (
              <Text style={ds.small}>Belum ada pengajuan izin yang dikirim.</Text>
            )}
            <Button label="Kelola Izin" variant="secondary" onPress={() => router.push('/leave')} />
          </Card>
        </View>
      ) : null}

      {/* Quick Actions */}
      <Text style={ds.sectionTitle}>Akses Cepat</Text>
      <View style={ds.actions}>
        {isAssistant ? (
          <>
            <Pressable accessibilityRole="button" style={ds.action} onPress={() => router.push('/classes')}>
              <Icon name="library-outline" size={24} color={academicTheme.primary} />
              <Text style={ds.cardTitle}>Kelola Kelas</Text>
              <Text style={ds.small}>Tambah, ubah, dan kelola kelas praktikum.</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={ds.action} onPress={() => router.push('/schedule')}>
              <Icon name="location-outline" size={24} color={academicTheme.primary} />
              <Text style={ds.cardTitle}>Sesi & Lokasi Lab</Text>
              <Text style={ds.small}>Atur koordinat lab, radius, dan buka/tutup sesi.</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={ds.action} onPress={() => router.push('/leave')}>
              <Icon name="document-text-outline" size={24} color={academicTheme.primary} />
              <Text style={ds.cardTitle}>Pemeriksaan Izin</Text>
              <Text style={ds.small}>Tinjau izin dengan bantuan klasifikasi Gemini AI.</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={ds.action} onPress={() => router.push('/history')}>
              <Icon name="bar-chart-outline" size={24} color={academicTheme.primary} />
              <Text style={ds.cardTitle}>Rekap Kehadiran</Text>
              <Text style={ds.small}>Pantau hadir, jarak, dan status terverifikasi.</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable accessibilityRole="button" style={ds.action} onPress={() => router.push('/schedule')}>
              <Icon name="calendar-outline" size={24} color={academicTheme.primary} />
              <Text style={ds.cardTitle}>Jadwal & Presensi</Text>
              <Text style={ds.small}>Lihat jadwal lalu masuk ke halaman presensi lokasi.</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={ds.action} onPress={() => router.push('/leave')}>
              <Icon name="document-text-outline" size={24} color={academicTheme.primary} />
              <Text style={ds.cardTitle}>Izin Praktikum</Text>
              <Text style={ds.small}>Ajukan permohonan izin jika berhalangan hadir.</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={ds.action} onPress={() => router.push('/history')}>
              <Icon name="bar-chart-outline" size={24} color={academicTheme.primary} />
              <Text style={ds.cardTitle}>Riwayat Kehadiran</Text>
              <Text style={ds.small}>Periksa catatan kehadiran dan jarak saat presensi.</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={ds.action} onPress={() => router.push('/profile')}>
              <Icon name="person-circle-outline" size={24} color={academicTheme.primary} />
              <Text style={ds.cardTitle}>Profil Pengguna</Text>
              <Text style={ds.small}>Informasi akun, peran, dan pengaturan keluar.</Text>
            </Pressable>
          </>
        )}
      </View>

      {/* Sesi Sedang Berlangsung */}
      <Text style={ds.sectionTitle}>Sesi Sedang Berlangsung</Text>
      {liveSessions.length ? (
        liveSessions.map((session) => (
          <SessionCard
            key={session.id}
            session={{
              id: session.id,
              practicalName: session.practicumName,
              className: session.className,
              date: session.date,
              startTime: session.startTime,
              endTime: session.endTime,
              status: getSessionStatusLabel(session.status),
              labName: session.labName,
              radiusMeters: session.radiusMeters,
            }}
            onPress={() =>
              isAssistant
                ? router.push({ pathname: '/detail', params: { id: session.id } })
                : router.push({ pathname: '/attendance/[sessionId]', params: { sessionId: session.id } })
            }
          />
        ))
      ) : (
        <EmptyState message="Tidak ada sesi yang sedang berlangsung saat ini." />
      )}
    </Screen>
  );
}

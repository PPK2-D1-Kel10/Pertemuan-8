import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { EmptyState, LoadingState, Screen, SessionCard } from '@/components/UI';
import { useAuth } from '@/context/AuthContext';
import { subscribeSessions } from '@/services/sessionService';
import { ds } from '@/styles/dashboard';
import type { PracticumSession } from '@/types';
import { getSessionStatusLabel } from '@/types';

const filters = ['Semua', 'Belum Dibuka', 'Berlangsung', 'Selesai'] as const;

export default function ScheduleScreen() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<PracticumSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<(typeof filters)[number]>('Semua');

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeSessions((liveList) => {
      setSessions(liveList);
      setLoading(false);
    });
    return () => unsub();
  }, [user]);

  const filteredSessions = sessions.filter((session) => {
    if (filter === 'Semua') return true;
    const label = getSessionStatusLabel(session.status);
    return label === filter;
  });

  return (
    <Screen
      title="Jadwal Praktikum"
      subtitle="Pilih sesi untuk melihat detail, lokasi lab, dan status kehadiran."
    >
      <View style={ds.filters}>
        {filters.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === item }}
            onPress={() => setFilter(item)}
            style={[ds.filter, filter === item && ds.filterActive]}
          >
            <Text style={[ds.filterText, filter === item && ds.filterActiveText]}>{item}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? <LoadingState message="Memuat jadwal praktikum..." /> : null}

      {!loading && filteredSessions.length ? (
        filteredSessions.map((session) => (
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
              router.push({
                pathname: '/detail',
                params: { id: session.id },
              })
            }
          />
        ))
      ) : !loading ? (
        <EmptyState message="Tidak ada sesi praktikum dengan status ini." />
      ) : null}
    </Screen>
  );
}

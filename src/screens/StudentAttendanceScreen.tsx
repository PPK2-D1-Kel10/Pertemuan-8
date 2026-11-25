import LocationAttendanceScreen from '@/screens/LocationAttendanceScreen';

/**
 * Alias komponen presensi mahasiswa: seluruh alur presensi diarahkan
 * ke LocationAttendanceScreen yang memvalidasi lokasi via backend.
 */
export default function StudentAttendanceScreen(_props: { sessionId?: string }) {
  return <LocationAttendanceScreen />;
}

import { StyleSheet, Text, View } from 'react-native';
import { academicTheme } from '@/styles/theme';

type LocationRadiusViewProps = {
  labName: string;
  radiusMeters: number;
  distanceMeters?: number;
  accuracyMeters?: number;
  isWithinRadius?: boolean;
};

/**
 * Visualisasi ilustratif radius laboratorium (bukan peta berbayar)
 * yang menempatkan titik posisi perangkat secara proporsional terhadap jarak aktual.
 */
export function LocationRadiusView({
  labName,
  radiusMeters,
  distanceMeters,
  accuracyMeters,
  isWithinRadius,
}: LocationRadiusViewProps) {
  const safeRadius = radiusMeters > 0 ? radiusMeters : 100;
  const hasDistance = typeof distanceMeters === 'number' && Number.isFinite(distanceMeters);
  const ratio = hasDistance ? Math.min(1.32, distanceMeters / safeRadius) : 0;
  // Ring radius visually occupies 70px out of 100px half-box
  const offsetPx = hasDistance ? Math.round(ratio * 68) : 0;

  const ringColor = !hasDistance
    ? academicTheme.primary
    : isWithinRadius
      ? academicTheme.success
      : academicTheme.error;

  const ringBg = !hasDistance
    ? academicTheme.primarySoft
    : isWithinRadius
      ? academicTheme.successSoft
      : academicTheme.errorSoft;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Diagram Ilustratif Radius Laboratorium</Text>
        <Text style={styles.caption}>Batas: {safeRadius} m</Text>
      </View>

      <View style={styles.canvas}>
        {/* Radius Boundary Ring */}
        <View
          style={[
            styles.ring,
            {
              borderColor: ringColor,
              backgroundColor: ringBg,
            },
          ]}
        />

        {/* Center Lab Dot */}
        <View style={styles.labDotWrap}>
          <View style={styles.labDot} />
          <Text style={styles.labLabel} numberOfLines={1}>
            Lab: {labName || 'Titik Lab'}
          </Text>
        </View>

        {/* User Position Dot (offset horizontally from center proportional to distance) */}
        {hasDistance ? (
          <View
            style={[
              styles.userDotWrap,
              {
                transform: [{ translateX: offsetPx }, { translateY: -Math.round(offsetPx * 0.28) }],
              },
            ]}
          >
            <View
              style={[
                styles.userDot,
                { backgroundColor: isWithinRadius ? academicTheme.success : academicTheme.error },
              ]}
            />
            <Text style={styles.userLabel}>{Math.round(distanceMeters)} m</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.disclaimer}>
        * Diagram ilustratif berdasarkan perhitungan jarak Haversine aktual
        {hasDistance ? ` (${distanceMeters.toFixed(1)} m, akurasi ±${Math.round(accuracyMeters ?? 0)} m)` : ''}.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: academicTheme.border,
    borderRadius: 12,
    backgroundColor: academicTheme.background,
    padding: 14,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: academicTheme.text,
  },
  caption: {
    fontSize: 12,
    fontWeight: '600',
    color: academicTheme.primary,
  },
  canvas: {
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: academicTheme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: academicTheme.border,
  },
  ring: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  labDotWrap: {
    position: 'absolute',
    alignItems: 'center',
    gap: 4,
  },
  labDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: academicTheme.primary,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  labLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: academicTheme.text,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    maxWidth: 120,
  },
  userDotWrap: {
    position: 'absolute',
    alignItems: 'center',
    gap: 2,
  },
  userDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  userLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: academicTheme.text,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  disclaimer: {
    fontSize: 12,
    color: academicTheme.textSecondary,
    lineHeight: 17,
  },
});

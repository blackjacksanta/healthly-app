import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { type MobileDashboardResponse, mobileApi } from '@/lib/api';
import { colors, radius } from '@/theme';

const PRESETS = [30, 60, 90, 120];

export default function WorkoutTab() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<MobileDashboardResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Built-in rest timer state
  const [selectedSeconds, setSelectedSeconds] = useState(60);
  const [remaining, setRemaining] = useState(60);
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const res = await mobileApi.getDashboard();
      setDashboard(res);
    } catch {
      // ignore initial error
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function startPreset(sec: number) {
    setSelectedSeconds(sec);
    setRemaining(sec);
    setRunning(true);
  }

  async function toggleCompleted() {
    if (!dashboard || saving) return;
    setSaving(true);
    try {
      const next = !(dashboard.today.log?.workout_completed ?? false);
      await mobileApi.upsertDailyLog(dashboard.today.date, {
        mode_id: dashboard.active_mode?.id ?? null,
        workout_completed: next,
      });
      await load();
    } catch (err) {
      Alert.alert('ผิดพลาด', err instanceof Error ? err.message : 'อัปเดตสถานะการฝึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  }

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const workout = dashboard?.today.workout;
  const done = dashboard?.today.log?.workout_completed ?? false;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      {/* Rest Timer */}
      <View style={styles.timerCard}>
        <Text style={styles.timerLabel}>ตัวจับเวลาพักระหว่างเซต</Text>
        <Text style={styles.timerText}>
          {mm}:{ss}
        </Text>
        <View style={styles.presetRow}>
          {PRESETS.map((sec) => (
            <Pressable
              key={sec}
              style={[styles.presetBtn, selectedSeconds === sec && styles.presetBtnActive]}
              onPress={() => startPreset(sec)}
            >
              <Text
                style={[styles.presetText, selectedSeconds === sec && styles.presetTextActive]}
              >
                {sec}s
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.timerActions}>
          <Pressable
            style={styles.timerPrimaryBtn}
            onPress={() => {
              if (remaining === 0) setRemaining(selectedSeconds);
              setRunning((r) => !r);
            }}
          >
            <Text style={styles.timerPrimaryText}>{running ? 'พักชั่วคราว' : 'เริ่มจับเวลา'}</Text>
          </Pressable>
          <Pressable
            style={styles.timerSecondaryBtn}
            onPress={() => {
              setRunning(false);
              setRemaining(selectedSeconds);
            }}
          >
            <Text style={styles.timerSecondaryText}>รีเซ็ต</Text>
          </Pressable>
        </View>
      </View>

      {/* Today's Workout */}
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionLabel}>ตารางฝึกวันนี้</Text>
            <Text style={styles.cardTitle}>
              {workout ? workout.split_name : 'วันพัก / Recovery'}
            </Text>
          </View>
          <Pressable
            disabled={saving}
            style={[styles.doneBtn, done && styles.doneBtnActive]}
            onPress={toggleCompleted}
          >
            {saving ? (
              <ActivityIndicator size="small" color={done ? colors.primaryFg : colors.primary} />
            ) : (
              <Text style={[styles.doneBtnText, done && styles.doneBtnTextActive]}>
                {done ? 'เสร็จแล้ว' : 'เช็กอิน'}
              </Text>
            )}
          </Pressable>
        </View>

        {workout?.exercises && workout.exercises.length > 0 ? (
          workout.exercises.map((ex) => (
            <View key={ex.id} style={styles.exerciseRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.exerciseName}>{ex.exercise_name}</Text>
                <Text style={styles.exerciseMeta}>
                  {ex.sets} เซต x {ex.reps} · พัก {ex.rest_sec} วิ
                </Text>
              </View>
              <Pressable style={styles.quickRest} onPress={() => startPreset(ex.rest_sec)}>
                <Text style={styles.quickRestText}>พัก {ex.rest_sec}s</Text>
              </Pressable>
            </View>
          ))
        ) : (
          <Text style={styles.muted}>ยังไม่มีท่าฝึกในตารางวันนี้ สามารถเดินเบา ๆ หรือยืดเหยียดได้</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 16, gap: 14 },
  timerCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  timerLabel: { fontSize: 12, fontWeight: '600', color: colors.soft, letterSpacing: 0.4 },
  timerText: {
    fontSize: 52,
    fontWeight: '800',
    color: colors.primaryFg,
    fontVariant: ['tabular-nums'],
  },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryDark,
  },
  presetBtnActive: { backgroundColor: colors.warm },
  presetText: { color: colors.soft, fontWeight: '600', fontSize: 13 },
  presetTextActive: { color: colors.primaryFg },
  timerActions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 4 },
  timerPrimaryBtn: {
    flex: 1,
    backgroundColor: colors.bg,
    borderRadius: radius.pill,
    paddingVertical: 12,
    alignItems: 'center',
  },
  timerPrimaryText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  timerSecondaryBtn: {
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    paddingVertical: 12,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
  },
  timerSecondaryText: { color: colors.soft, fontWeight: '600', fontSize: 14 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
  cardTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  doneBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minWidth: 78,
    alignItems: 'center',
  },
  doneBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  doneBtnText: { fontSize: 12, fontWeight: '600', color: colors.text },
  doneBtnTextActive: { color: colors.primaryFg },
  exerciseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.soft,
    paddingTop: 10,
  },
  exerciseName: { fontSize: 15, fontWeight: '600', color: colors.text },
  exerciseMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  quickRest: {
    backgroundColor: colors.soft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  quickRestText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  muted: { fontSize: 13, color: colors.muted },
});

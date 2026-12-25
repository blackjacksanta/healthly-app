import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { type MobileDashboardResponse, mobileApi } from '@/lib/api';

const PRESETS = [30, 60, 90, 120];

export default function WorkoutTab() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<MobileDashboardResponse | null>(null);

  // Built-in rest timer state
  const [selectedSeconds, setSelectedSeconds] = useState(60);
  const [remaining, setRemaining] = useState(60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!user) return;
    mobileApi
      .getDashboard()
      .then(setDashboard)
      .catch(() => undefined);
  }, [user]);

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

  function startPreset(sec: number) {
    setSelectedSeconds(sec);
    setRemaining(sec);
    setRunning(true);
  }

  async function toggleCompleted() {
    if (!dashboard) return;
    const next = !(dashboard.today.log?.workout_completed ?? false);
    await mobileApi.upsertDailyLog(dashboard.today.date, {
      mode_id: dashboard.active_mode?.id ?? null,
      workout_completed: next,
    });
    const refreshed = await mobileApi.getDashboard();
    setDashboard(refreshed);
  }

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const workout = dashboard?.today.workout;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      {/* Rest Timer */}
      <View style={styles.timerCard}>
        <Text style={styles.timerLabel}>WORKOUT REST TIMER</Text>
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
            style={styles.primaryBtn}
            onPress={() => {
              if (remaining === 0) setRemaining(selectedSeconds);
              setRunning((r) => !r);
            }}
          >
            <Text style={styles.primaryBtnText}>{running ? 'พักชั่วคราว' : 'เริ่มจับเวลา'}</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => {
              setRunning(false);
              setRemaining(selectedSeconds);
            }}
          >
            <Text style={styles.secondaryBtnText}>รีเซ็ต</Text>
          </Pressable>
        </View>
      </View>

      {/* Today's Workout */}
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.sectionLabel}>ตารางฝึกวันนี้</Text>
            <Text style={styles.cardTitle}>
              {workout ? workout.split_name : 'วันพัก / Recovery'}
            </Text>
          </View>
          <Pressable
            style={[
              styles.doneBtn,
              dashboard?.today.log?.workout_completed && styles.doneBtnActive,
            ]}
            onPress={toggleCompleted}
          >
            <Text
              style={[
                styles.doneBtnText,
                dashboard?.today.log?.workout_completed && styles.doneBtnTextActive,
              ]}
            >
              {dashboard?.today.log?.workout_completed ? '✓ เสร็จแล้ว' : 'เช็คอิน'}
            </Text>
          </Pressable>
        </View>

        {workout?.exercises && workout.exercises.length > 0 ? (
          workout.exercises.map((ex) => (
            <View key={ex.id} style={styles.exerciseRow}>
              <View>
                <Text style={styles.exerciseName}>{ex.exercise_name}</Text>
                <Text style={styles.exerciseMeta}>
                  {ex.sets} เซต × {ex.reps} · พัก {ex.rest_sec} วิ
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
  scroll: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 14 },
  timerCard: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  timerLabel: { fontSize: 11, fontWeight: '700', color: '#94a3b8', letterSpacing: 1 },
  timerText: { fontSize: 52, fontWeight: '800', color: '#ffffff', fontVariant: ['tabular-nums'] },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#1e293b',
  },
  presetBtnActive: { backgroundColor: '#059669' },
  presetText: { color: '#cbd5e1', fontWeight: '600', fontSize: 13 },
  presetTextActive: { color: '#ffffff' },
  timerActions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 4 },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  secondaryBtn: {
    paddingHorizontal: 18,
    borderRadius: 12,
    paddingVertical: 12,
    backgroundColor: '#334155',
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#f1f5f9', fontWeight: '600', fontSize: 14 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  doneBtn: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  doneBtnActive: { backgroundColor: '#059669', borderColor: '#059669' },
  doneBtnText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  doneBtnTextActive: { color: '#ffffff' },
  exerciseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
  },
  exerciseName: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  exerciseMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  quickRest: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  quickRestText: { color: '#047857', fontSize: 12, fontWeight: '600' },
  muted: { fontSize: 13, color: '#64748b' },
});

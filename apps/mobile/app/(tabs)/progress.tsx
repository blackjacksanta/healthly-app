import type { DailyLog, WeeklyReviewResult } from '@healthy/shared-types';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { mobileApi } from '@/lib/api';
import { colors, radius } from '@/theme';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function ProgressTab() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [review, setReview] = useState<WeeklyReviewResult | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [weightInput, setWeightInput] = useState('');
  const [sleepInput, setSleepInput] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    const [logsRes, reviewRes] = await Promise.allSettled([
      mobileApi.listLogs(),
      mobileApi.getWeeklyReview(),
    ]);
    if (logsRes.status === 'fulfilled') {
      const recent = logsRes.value.logs.slice(0, 7).reverse();
      setLogs(recent);
      const today = recent.find((l) => l.log_date === todayIso());
      if (today?.morning_weight_kg != null) setWeightInput(String(today.morning_weight_kg));
      if (today?.sleep_hours != null) setSleepInput(String(today.sleep_hours));
    }
    if (reviewRes.status === 'fulfilled') {
      setReview(reviewRes.value.review);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function handleCheckIn() {
    if (!weightInput && !sleepInput) return;
    setSaving(true);
    try {
      await mobileApi.upsertDailyLog(todayIso(), {
        morning_weight_kg: weightInput ? Number(weightInput) : null,
        sleep_hours: sleepInput ? Number(sleepInput) : null,
      });
      await load();
      Alert.alert('บันทึกแล้ว', 'อัปเดตเช็กอินประจำวันเรียบร้อยแล้ว');
    } catch (err) {
      Alert.alert('ผิดพลาด', err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  }

  const weights = logs
    .map((l) => l.morning_weight_kg)
    .filter((w): w is number => typeof w === 'number');
  const avgWeight =
    weights.length > 0
      ? (weights.reduce((s, w) => s + w, 0) / weights.length).toFixed(1)
      : '-';
  const minW = weights.length > 0 ? Math.min(...weights) - 0.5 : 0;
  const maxW = weights.length > 0 ? Math.max(...weights) + 0.5 : 100;
  const range = Math.max(0.5, maxW - minW);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      {/* Quick Check-in */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>เช็กอินวันนี้</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={weightInput}
            onChangeText={setWeightInput}
            keyboardType="decimal-pad"
            placeholder="น้ำหนักเช้า (กก.)"
            placeholderTextColor={colors.subtle}
            style={styles.input}
          />
          <TextInput
            value={sleepInput}
            onChangeText={setSleepInput}
            keyboardType="decimal-pad"
            placeholder="นอนหลับ (ชม.)"
            placeholderTextColor={colors.subtle}
            style={styles.input}
          />
        </View>
        <Pressable style={styles.primaryBtn} onPress={handleCheckIn} disabled={saving}>
          {saving ? (
            <ActivityIndicator color={colors.primaryFg} size="small" />
          ) : (
            <Text style={styles.primaryBtnText}>บันทึกเช็กอิน</Text>
          )}
        </Pressable>
      </View>

      {/* Weight Chart */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>ค่าเฉลี่ยน้ำหนัก 7 วันล่าสุด</Text>
        <Text style={styles.bigNumber}>
          {avgWeight} <Text style={styles.unit}>กก.</Text>
        </Text>

        <View style={styles.chart}>
          {logs.length === 0 ? (
            <Text style={styles.muted}>ยังไม่มีข้อมูลน้ำหนักในช่วง 7 วันล่าสุด</Text>
          ) : (
            logs.map((log) => {
              const w = log.morning_weight_kg;
              const heightPct = w ? Math.max(15, ((w - minW) / range) * 100) : 8;
              return (
                <View key={log.id} style={styles.barCol}>
                  <Text style={styles.barValue}>{w ?? '-'}</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { height: `${heightPct}%` },
                        !w && styles.barEmpty,
                      ]}
                    />
                  </View>
                  <Text style={styles.barDate}>{log.log_date.slice(5)}</Text>
                </View>
              );
            })
          )}
        </View>
      </View>

      {review ? (
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>สรุปประจำสัปดาห์</Text>
          <Text style={styles.cardTitle}>ความสม่ำเสมอ: {review.adherence_score}%</Text>
          <Text style={styles.body}>{review.summary}</Text>
          <Text style={styles.muted}>
            แคลอรีแนะนำ: {review.recommended_calories.toLocaleString()} kcal (
            {review.calorie_adjustment >= 0 ? '+' : ''}
            {review.calorie_adjustment})
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 16, gap: 14 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: colors.primaryFg, fontWeight: '600', fontSize: 14 },
  bigNumber: { fontSize: 34, fontWeight: '800', color: colors.text },
  unit: { fontSize: 16, fontWeight: '500', color: colors.muted },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 160,
    marginTop: 8,
    gap: 6,
  },
  barCol: { flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: 4 },
  barTrack: {
    width: '70%',
    height: 110,
    backgroundColor: colors.soft,
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: { width: '100%', backgroundColor: colors.primary, borderRadius: 8 },
  barEmpty: { backgroundColor: colors.border },
  barValue: { fontSize: 10, color: colors.text, fontWeight: '600' },
  barDate: { fontSize: 10, color: colors.muted },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  body: { fontSize: 13, color: colors.text, lineHeight: 19 },
  muted: { fontSize: 12, color: colors.muted },
});

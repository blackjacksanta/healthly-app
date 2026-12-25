import type { DailyLog, WeeklyReviewResult } from '@healthy/shared-types';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { mobileApi } from '@/lib/api';

export default function ProgressTab() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [review, setReview] = useState<WeeklyReviewResult | null>(null);

  useEffect(() => {
    if (!user) return;
    mobileApi
      .listLogs()
      .then((res) => setLogs(res.logs.slice(0, 7).reverse()))
      .catch(() => undefined);
    mobileApi
      .getWeeklyReview()
      .then((res) => setReview(res.review))
      .catch(() => undefined);
  }, [user]);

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
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>ค่าเฉลี่ยน้ำหนัก 7 วันล่าสุด</Text>
        <Text style={styles.bigNumber}>
          {avgWeight} <Text style={styles.unit}>kg</Text>
        </Text>

        {/* Simple responsive bar chart */}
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
          <Text style={styles.sectionLabel}>WEEKLY ADAPTIVE REVIEW</Text>
          <Text style={styles.cardTitle}>Adherence Score: {review.adherence_score}%</Text>
          <Text style={styles.body}>{review.summary}</Text>
          <Text style={styles.muted}>
            แคลอรีแนะนำ: {review.recommended_calories} kcal ({review.calorie_adjustment >= 0 ? '+' : ''}
            {review.calorie_adjustment})
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 14 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  bigNumber: { fontSize: 34, fontWeight: '800', color: '#0f172a' },
  unit: { fontSize: 16, fontWeight: '500', color: '#64748b' },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 160,
    marginTop: 12,
    gap: 6,
  },
  barCol: { flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: 4 },
  barTrack: {
    width: '70%',
    height: 110,
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: { width: '100%', backgroundColor: '#059669', borderRadius: 8 },
  barEmpty: { backgroundColor: '#cbd5e1' },
  barValue: { fontSize: 10, color: '#334155', fontWeight: '600' },
  barDate: { fontSize: 10, color: '#64748b' },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  body: { fontSize: 13, color: '#334155', lineHeight: 19 },
  muted: { fontSize: 12, color: '#64748b' },
});

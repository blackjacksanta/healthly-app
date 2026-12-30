import type { PlanMode } from '@healthy/shared-types';
import { Link } from 'expo-router';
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

function MacroBar({
  label,
  actual,
  target,
  color,
}: {
  label: string;
  actual: number;
  target: number;
  color: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 0;
  return (
    <View style={styles.macroRowItem}>
      <View style={styles.macroHeader}>
        <Text style={styles.macroLabel}>{label}</Text>
        <Text style={styles.macroValue}>
          {actual}g / {target}g ({pct}%)
        </Text>
      </View>
      <View style={styles.macroTrack}>
        <View style={[styles.macroFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

export default function HomeTab() {
  const { user, loading: authLoading } = useAuth();
  const [dashboard, setDashboard] = useState<MobileDashboardResponse | null>(null);
  const [modes, setModes] = useState<PlanMode[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setDashboard(null);
      setModes([]);
      setError(null);
      return;
    }
    try {
      setError(null);
      const [dash, modeRes] = await Promise.all([mobileApi.getDashboard(), mobileApi.listModes()]);
      setDashboard(dash);
      setModes(modeRes.modes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลหน้าแรกได้');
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

  function confirmSwitchMode(mode: PlanMode) {
    Alert.alert(
      `สลับไปโหมด "${mode.name}"`,
      `เป้าหมาย ${mode.target_calories.toLocaleString()} kcal/วัน · ต้องการเปิดใช้งานทันทีหรือไม่?`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ใช้งานวันนี้ทันที',
          onPress: async () => {
            try {
              await mobileApi.activateMode(mode.id);
              await load();
            } catch (err) {
              Alert.alert('ผิดพลาด', err instanceof Error ? err.message : 'สลับโหมดไม่สำเร็จ');
            }
          },
        },
      ],
    );
  }

  if (authLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>ยินดีต้อนรับสู่ PuenKhumKal</Text>
        <Text style={styles.muted}>เพื่อนคุมแคลและวางแผนการกินกับการออกกำลังกาย</Text>
        <Link href="/login" asChild>
          <Pressable style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>เข้าสู่ระบบ / เริ่มใช้งาน</Text>
          </Pressable>
        </Link>
      </View>
    );
  }

  const activeMode = dashboard?.active_mode ?? null;
  const targetKcal = activeMode?.target_calories ?? 0;
  const consumed = dashboard?.today.log?.actual_calories ?? 0;
  const remaining = Math.max(0, targetKcal - consumed);
  const diff = consumed - targetKcal;
  const isOver = targetKcal > 0 && consumed > targetKcal;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      {user.is_anonymous ? (
        <Link href="/login" asChild>
          <Pressable style={styles.lazyBanner}>
            <Text style={styles.lazyTitle}>โหมด Guest · แตะเพื่อผูกบัญชีถาวร</Text>
            <Text style={styles.lazySub}>สำรองแผนและประวัติข้ามอุปกรณ์ได้ตลอดเวลา</Text>
          </Pressable>
        </Link>
      ) : null}

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Quick Mode Switcher */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>โหมดแผนการปัจจุบัน</Text>
        <Text style={styles.cardTitle}>
          {activeMode ? activeMode.name : 'ยังไม่ได้เลือกโหมด'}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {modes.map((mode) => {
            const isActive = mode.id === activeMode?.id;
            return (
              <Pressable
                key={mode.id}
                style={[styles.chip, isActive && styles.chipActive]}
                onPress={() => {
                  if (!isActive) confirmSwitchMode(mode);
                }}
              >
                <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                  {mode.name} · {mode.target_calories}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Remaining Calories & Macros */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>{isOver ? 'เกินเป้าหมายวันนี้' : 'แคลอรีคงเหลือวันนี้'}</Text>
        <View style={styles.kpiRow}>
          <Text style={[styles.bigNumber, isOver && { color: colors.warmDark }]}>
            {isOver ? (consumed - targetKcal).toLocaleString() : remaining.toLocaleString()}{' '}
            <Text style={styles.unit}>kcal</Text>
          </Text>
          <View style={styles.diffPill}>
            <Text style={[styles.diffText, isOver && { color: colors.warmDark }]}>
              Diff {diff > 0 ? '+' : ''}
              {diff.toLocaleString()}
            </Text>
          </View>
        </View>
        <Text style={styles.muted}>
          กินแล้ว {consumed.toLocaleString()} / เป้าหมาย {targetKcal.toLocaleString()} kcal
        </Text>

        <View style={styles.macroStack}>
          <MacroBar
            label="โปรตีน (Protein)"
            actual={dashboard?.today.log?.actual_protein_g ?? 0}
            target={activeMode?.protein_g ?? 0}
            color={colors.primary}
          />
          <MacroBar
            label="คาร์โบไฮเดรต (Carbs)"
            actual={dashboard?.today.log?.actual_carbs_g ?? 0}
            target={activeMode?.carbs_g ?? 0}
            color={colors.secondary}
          />
          <MacroBar
            label="ไขมัน (Fat)"
            actual={dashboard?.today.log?.actual_fat_g ?? 0}
            target={activeMode?.fat_g ?? 0}
            color={colors.warm}
          />
        </View>
      </View>

      {/* Today's Workout Preview */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>คิวออกกำลังกายวันนี้</Text>
        <Text style={styles.cardTitle}>
          {dashboard?.today.workout ? dashboard.today.workout.split_name : 'วันพัก / Recovery'}
        </Text>
        <Text style={styles.muted}>
          {dashboard?.today.log?.workout_completed
            ? 'เช็กอินฝึกซ้อมเสร็จแล้ววันนี้'
            : 'ยังไม่ได้เช็กอินฝึกซ้อมวันนี้'}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 16, gap: 14 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
    backgroundColor: colors.bg,
  },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: radius.pill,
  },
  primaryBtnText: { color: colors.primaryFg, fontWeight: '600', fontSize: 15 },
  lazyBanner: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 14,
  },
  lazyTitle: { fontSize: 13, fontWeight: '700', color: colors.primary },
  lazySub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: 12,
  },
  errorText: { fontSize: 12, color: colors.dangerText },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, letterSpacing: 0.4 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  chipRow: { marginTop: 8 },
  chip: {
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.soft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.text },
  chipTextActive: { color: colors.primaryFg },
  kpiRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bigNumber: { fontSize: 34, fontWeight: '800', color: colors.text },
  unit: { fontSize: 15, fontWeight: '500', color: colors.muted },
  diffPill: {
    backgroundColor: colors.soft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  diffText: { fontSize: 12, fontWeight: '700', color: colors.primary },
  macroStack: { gap: 10, marginTop: 10 },
  macroRowItem: { gap: 4 },
  macroHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  macroLabel: { fontSize: 12, fontWeight: '600', color: colors.text },
  macroValue: { fontSize: 12, color: colors.muted },
  macroTrack: { height: 8, borderRadius: 4, backgroundColor: colors.soft, overflow: 'hidden' },
  macroFill: { height: '100%', borderRadius: 4 },
});

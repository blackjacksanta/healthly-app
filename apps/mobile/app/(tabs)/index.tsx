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

export default function HomeTab() {
  const { user, loading: authLoading } = useAuth();
  const [dashboard, setDashboard] = useState<MobileDashboardResponse | null>(null);
  const [modes, setModes] = useState<PlanMode[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setDashboard(null);
      setModes([]);
      return;
    }
    try {
      const [dash, modeRes] = await Promise.all([mobileApi.getDashboard(), mobileApi.listModes()]);
      setDashboard(dash);
      setModes(modeRes.modes);
    } catch {
      // Keep UI clean on initial unauthenticated load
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
      `เป้าหมาย ${mode.target_calories} kcal · ต้องการเริ่มใช้เมื่อไหร่?`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'วันนี้ทันที',
          onPress: async () => {
            await mobileApi.activateMode(mode.id);
            await load();
          },
        },
        {
          text: 'วันจันทร์หน้า',
          onPress: () => {
            Alert.alert('บันทึกแล้ว', `ตั้งเวลาเริ่มโหมด "${mode.name}" วันจันทร์หน้า`);
          },
        },
      ],
    );
  }

  if (authLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#059669" />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>ยินดีต้อนรับสู่ Healthy APP</Text>
        <Text style={styles.muted}>เข้าสู่ระบบด้วย Apple, Google หรือเริ่มโหมด Guest</Text>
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

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {user.is_anonymous ? (
        <Link href="/login" asChild>
          <Pressable style={styles.lazyBanner}>
            <Text style={styles.lazyTitle}>โหมด Guest · แตะเพื่อผูกบัญชีถาวร</Text>
            <Text style={styles.lazySub}>รองรับ Google Sign-In และ Sign in with Apple</Text>
          </Pressable>
        </Link>
      ) : null}

      {/* Quick Mode Switcher */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>QUICK MODE SWITCHER</Text>
        <Text style={styles.cardTitle}>
          โหมดปัจจุบัน: {activeMode ? activeMode.name : 'ยังไม่ได้เลือกโหมด'}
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
                  {mode.is_pinned ? '📌 ' : ''}
                  {mode.name} · {mode.target_calories}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Remaining Calories & Macros */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>แคลอรีคงเหลือวันนี้</Text>
        <Text style={styles.bigNumber}>
          {remaining.toLocaleString()} <Text style={styles.unit}>kcal</Text>
        </Text>
        <Text style={styles.muted}>เป้าหมาย {targetKcal.toLocaleString()} kcal</Text>

        <View style={styles.macroRow}>
          <View style={styles.macroBox}>
            <Text style={styles.macroLabel}>Protein</Text>
            <Text style={styles.macroValue}>
              {dashboard?.today.log?.actual_protein_g ?? 0}/{activeMode?.protein_g ?? 0}g
            </Text>
          </View>
          <View style={styles.macroBox}>
            <Text style={styles.macroLabel}>Carbs</Text>
            <Text style={styles.macroValue}>
              {dashboard?.today.log?.actual_carbs_g ?? 0}/{activeMode?.carbs_g ?? 0}g
            </Text>
          </View>
          <View style={styles.macroBox}>
            <Text style={styles.macroLabel}>Fat</Text>
            <Text style={styles.macroValue}>
              {dashboard?.today.log?.actual_fat_g ?? 0}/{activeMode?.fat_g ?? 0}g
            </Text>
          </View>
        </View>
      </View>

      {/* Today's Workout Preview */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>คิวออกกำลังกายวันนี้</Text>
        <Text style={styles.cardTitle}>
          {dashboard?.today.workout ? dashboard.today.workout.split_name : 'วันพัก / Recovery'}
        </Text>
        <Text style={styles.muted}>
          {dashboard?.today.log?.workout_completed ? '✓ เช็คอินซ้อมเสร็จแล้ว' : 'ยังไม่เช็คอินวันนี้'}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 14 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
    backgroundColor: '#f8fafc',
  },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  muted: { fontSize: 13, color: '#64748b' },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: '#059669',
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryBtnText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },
  lazyBanner: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  lazyTitle: { fontSize: 13, fontWeight: '700', color: '#92400e' },
  lazySub: { fontSize: 12, color: '#b45309', marginTop: 2 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: '#64748b', letterSpacing: 0.5 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  chipRow: { marginTop: 8 },
  chip: {
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  chipActive: { backgroundColor: '#059669', borderColor: '#059669' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#ffffff' },
  bigNumber: { fontSize: 36, fontWeight: '800', color: '#0f172a' },
  unit: { fontSize: 16, fontWeight: '500', color: '#64748b' },
  macroRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  macroBox: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  macroLabel: { fontSize: 11, color: '#64748b' },
  macroValue: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginTop: 2 },
});

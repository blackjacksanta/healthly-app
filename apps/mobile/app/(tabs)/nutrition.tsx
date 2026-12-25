import type { MealRebalanceResult } from '@healthy/shared-types';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { type MobileDashboardResponse, mobileApi } from '@/lib/api';

export default function NutritionTab() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<MobileDashboardResponse | null>(null);
  const [kcalInput, setKcalInput] = useState('');
  const [proteinInput, setProteinInput] = useState('');
  const [rebalance, setRebalance] = useState<MealRebalanceResult | null>(null);

  async function load() {
    if (!user) return;
    const res = await mobileApi.getDashboard().catch(() => null);
    if (res) setDashboard(res);
  }

  useEffect(() => {
    void load();
  }, [user]);

  async function handleRebalance() {
    try {
      const res = await mobileApi.rebalanceMeals({
        mode_id: dashboard?.active_mode?.id,
        consumed: {
          calories: Number(kcalInput || 0),
          protein_g: Number(proteinInput || 0),
          carbs_g: 0,
          fat_g: 0,
        },
        completed_meal_orders: [],
      });
      setRebalance(res);
    } catch (err) {
      Alert.alert('ผิดพลาด', err instanceof Error ? err.message : 'คำนวณ Rebalance ไม่สำเร็จ');
    }
  }

  async function handleSwapMeal(mealId: string, currentName: string) {
    Alert.alert('สลับเมนูอาหาร (Swap)', `ต้องการสลับเมนู "${currentName}" เป็นเมนูโปรตีนสูงแคลอรีใกล้เคียง?`, [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'สลับเมนู',
        onPress: async () => {
          await mobileApi.swapMeal(mealId, {
            meal_name: `${currentName} (Swapped)`,
          });
          await load();
        },
      },
    ]);
  }

  const meals = dashboard?.today.meals ?? [];

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>REBALANCE แคลอรีมื้อที่เหลือ</Text>
        <Text style={styles.muted}>กรอกพลังงานที่กินไปแล้วเมื่อกินนอกแผน</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={kcalInput}
            onChangeText={setKcalInput}
            keyboardType="numeric"
            placeholder="kcal ที่กินไปแล้ว"
            style={styles.input}
          />
          <TextInput
            value={proteinInput}
            onChangeText={setProteinInput}
            keyboardType="numeric"
            placeholder="Protein (g)"
            style={styles.input}
          />
        </View>
        <Pressable style={styles.primaryBtn} onPress={handleRebalance}>
          <Text style={styles.primaryBtnText}>คำนวณ Rebalance</Text>
        </Pressable>
        {rebalance ? (
          <View style={styles.resultBox}>
            <Text style={styles.resultText}>
              {rebalance.is_over_budget
                ? `เกินงบวันนี้ ${Math.abs(rebalance.calorie_delta)} kcal`
                : `เหลือ ${rebalance.remaining_totals.calories} kcal · P${rebalance.remaining_totals.protein_g}g / C${rebalance.remaining_totals.carbs_g}g / F${rebalance.remaining_totals.fat_g}g`}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>แผนมื้ออาหารวันนี้</Text>
        {meals.length === 0 ? (
          <Text style={styles.muted}>ยังไม่มีเทมเพลตมื้ออาหารสำหรับโหมดนี้</Text>
        ) : (
          meals.map((meal) => (
            <View key={meal.id} style={styles.mealRow}>
              <View>
                <Text style={styles.mealTitle}>
                  มื้อ {meal.meal_order}: {meal.meal_name}
                </Text>
                <Text style={styles.mealMeta}>
                  {meal.target_kcal} kcal · P{meal.protein_g} C{meal.carbs_g} F{meal.fat_g}
                </Text>
              </View>
              <Pressable
                style={styles.swapBtn}
                onPress={() => handleSwapMeal(meal.id, meal.meal_name)}
              >
                <Text style={styles.swapBtnText}>Swap</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>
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
    gap: 10,
  },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  muted: { fontSize: 13, color: '#64748b' },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#ffffff', fontWeight: '600', fontSize: 14 },
  resultBox: {
    backgroundColor: '#ecfdf5',
    borderRadius: 10,
    padding: 10,
  },
  resultText: { color: '#047857', fontSize: 13, fontWeight: '600' },
  mealRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
  },
  mealTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  mealMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  swapBtn: {
    borderWidth: 1,
    borderColor: '#059669',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  swapBtnText: { color: '#059669', fontSize: 12, fontWeight: '700' },
});

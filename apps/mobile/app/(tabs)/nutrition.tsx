import type { MealRebalanceResult } from '@healthy/shared-types';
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
import { type FoodSearchItem, type MobileDashboardResponse, mobileApi } from '@/lib/api';
import { colors, radius } from '@/theme';

const QUICK_THAI_FOODS = [
  { label: 'อกไก่ย่าง (150g)', kcal: 248, p: 47, c: 0, f: 5 },
  { label: 'ไข่ต้ม 1 ฟอง', kcal: 78, p: 6, c: 1, f: 5 },
  { label: 'ข้าวสวย 1 ทัพพี', kcal: 85, p: 2, c: 18, f: 0 },
  { label: 'เวย์ 1 สกู๊ป', kcal: 120, p: 24, c: 2, f: 2 },
  { label: 'ส้มตำไทย', kcal: 110, p: 4, c: 20, f: 2 },
];

export default function NutritionTab() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<MobileDashboardResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [logging, setLogging] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<FoodSearchItem[]>([]);
  const [searching, setSearching] = useState(false);

  const [kcalInput, setKcalInput] = useState('');
  const [proteinInput, setProteinInput] = useState('');
  const [rebalance, setRebalance] = useState<MealRebalanceResult | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const res = await mobileApi.getDashboard();
      setDashboard(res);
    } catch {
      // ignore initial load errors silently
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

  async function handleQuickLog(item: { label: string; kcal: number; p: number; c: number; f: number }) {
    if (!dashboard || logging) return;
    setLogging(true);
    try {
      const log = dashboard.today.log;
      await mobileApi.upsertDailyLog(dashboard.today.date, {
        mode_id: dashboard.active_mode?.id ?? null,
        actual_calories: (log?.actual_calories ?? 0) + item.kcal,
        actual_protein_g: (log?.actual_protein_g ?? 0) + item.p,
        actual_carbs_g: (log?.actual_carbs_g ?? 0) + item.c,
        actual_fat_g: (log?.actual_fat_g ?? 0) + item.f,
      });
      await load();
      Alert.alert('บันทึกแล้ว', `เพิ่ม "${item.label}" (+${item.kcal} kcal) เรียบร้อยแล้ว`);
    } catch (err) {
      Alert.alert('ผิดพลาด', err instanceof Error ? err.message : 'บันทึกมื้ออาหารไม่สำเร็จ');
    } finally {
      setLogging(false);
    }
  }

  async function handleSearch() {
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    try {
      const res = await mobileApi.searchFoods(q, 'all', 15);
      setSearchResults(res.foods);
    } catch (err) {
      Alert.alert('ค้นหาไม่สำเร็จ', err instanceof Error ? err.message : 'ลองใหม่อีกครั้ง');
    } finally {
      setSearching(false);
    }
  }

  async function handleAddFoodFromSearch(item: FoodSearchItem) {
    const factor = item.serving_grams / 100;
    const kcal = Math.round(item.kcal_per_100g * factor);
    const p = Math.round(item.protein_per_100g * factor);
    const c = Math.round(item.carbs_per_100g * factor);
    const f = Math.round(item.fat_per_100g * factor);
    await handleQuickLog({ label: item.name, kcal, p, c, f });
  }

  async function handleRebalance() {
    try {
      const res = await mobileApi.rebalanceMeals({
        mode_id: dashboard?.active_mode?.id,
        consumed: {
          calories: Number(kcalInput || dashboard?.today.log?.actual_calories || 0),
          protein_g: Number(proteinInput || dashboard?.today.log?.actual_protein_g || 0),
          carbs_g: dashboard?.today.log?.actual_carbs_g ?? 0,
          fat_g: dashboard?.today.log?.actual_fat_g ?? 0,
        },
        completed_meal_orders: [],
      });
      setRebalance(res);
    } catch (err) {
      Alert.alert('ผิดพลาด', err instanceof Error ? err.message : 'คำนวณ Rebalance ไม่สำเร็จ');
    }
  }

  async function handleDeleteMeal(mealId: string, name: string) {
    Alert.alert('ลบเมนู', `ต้องการลบ "${name}" ออกจากแผนหรือไม่?`, [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบ',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteMealItem(mealId);
            await load();
          } catch (err) {
            Alert.alert('ผิดพลาด', err instanceof Error ? err.message : 'ลบเมนูไม่สำเร็จ');
          }
        },
      },
    ]);
  }

  const meals = dashboard?.today.meals ?? [];

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      {/* Quick Thai Add */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>บันทึกด่วน (1 แตะ)</Text>
        <View style={styles.quickWrap}>
          {QUICK_THAI_FOODS.map((item) => (
            <Pressable
              key={item.label}
              disabled={logging}
              style={styles.quickChip}
              onPress={() => handleQuickLog(item)}
            >
              <Text style={styles.quickChipText}>
                + {item.label} ({item.kcal})
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Meal Plan */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>แผนมื้ออาหารวันนี้ ({meals.length} รายการ)</Text>
        {meals.length === 0 ? (
          <Text style={styles.muted}>ยังไม่มีเทมเพลตมื้ออาหารสำหรับโหมดนี้</Text>
        ) : (
          meals.map((meal) => (
            <View key={meal.id} style={styles.mealRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.mealTitle}>
                  มื้อ {meal.meal_order}: {meal.meal_name}
                </Text>
                <Text style={styles.mealMeta}>
                  {meal.target_kcal} kcal · P{meal.protein_g} C{meal.carbs_g} F{meal.fat_g}
                </Text>
              </View>
              <Pressable
                style={styles.delBtn}
                onPress={() => handleDeleteMeal(meal.id, meal.meal_name)}
              >
                <Text style={styles.delBtnText}>ลบ</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      {/* Hybrid Food Search */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>ค้นหาอาหาร (ไทย / USDA / Open Food Facts)</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="เช่น กะเพรา, อกไก่, ไข่ต้ม..."
            placeholderTextColor={colors.subtle}
            style={styles.input}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          <Pressable style={styles.searchBtn} onPress={handleSearch} disabled={searching}>
            {searching ? (
              <ActivityIndicator color={colors.primaryFg} size="small" />
            ) : (
              <Text style={styles.searchBtnText}>ค้นหา</Text>
            )}
          </Pressable>
        </View>
        {searchResults.map((item) => {
          const kcal = Math.round((item.kcal_per_100g * item.serving_grams) / 100);
          return (
            <View key={item.id} style={styles.mealRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.mealTitle}>{item.name}</Text>
                <Text style={styles.mealMeta}>
                  {kcal} kcal / {item.serving_label} ({item.serving_grams}g)
                </Text>
              </View>
              <Pressable
                style={styles.addBtn}
                disabled={logging}
                onPress={() => handleAddFoodFromSearch(item)}
              >
                <Text style={styles.addBtnText}>+ บันทึก</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      {/* Calorie Rebalance */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>ปรับสมดุลแคลอรีมื้อที่เหลือ (Rebalance)</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={kcalInput}
            onChangeText={setKcalInput}
            keyboardType="numeric"
            placeholder="kcal ที่กินไปแล้ว"
            placeholderTextColor={colors.subtle}
            style={styles.input}
          />
          <TextInput
            value={proteinInput}
            onChangeText={setProteinInput}
            keyboardType="numeric"
            placeholder="Protein (g)"
            placeholderTextColor={colors.subtle}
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
  muted: { fontSize: 13, color: colors.muted },
  quickWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickChip: {
    backgroundColor: colors.soft,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  quickChipText: { fontSize: 12, fontWeight: '600', color: colors.text },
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
  searchBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchBtnText: { color: colors.primaryFg, fontWeight: '600', fontSize: 13 },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: colors.primaryFg, fontWeight: '600', fontSize: 14 },
  resultBox: {
    backgroundColor: colors.soft,
    borderRadius: radius.sm,
    padding: 10,
  },
  resultText: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  mealRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.soft,
    paddingTop: 10,
  },
  mealTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
  mealMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  addBtn: {
    backgroundColor: colors.soft,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addBtnText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  delBtn: {
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  delBtnText: { color: colors.dangerText, fontSize: 12, fontWeight: '600' },
});

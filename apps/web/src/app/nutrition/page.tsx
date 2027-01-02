'use client';

import type { DailyLog, MealRebalanceResult, MealTemplate, PlanMode } from '@healthy/shared-types';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AiMealAnalyzerCard } from '@/components/AiMealAnalyzerCard';
import { AnimatedListItem, useAnimatedRemoval } from '@/components/AnimatedPresence';
import { FoodPickerModal } from '@/components/FoodPickerModal';
import { FoodThumbnail } from '@/components/FoodThumbnail';
import { InfoReferenceButton } from '@/components/InfoReferenceButton';
import { TodayMealLogPanel } from '@/components/TodayMealLogPanel';
import { Mascot } from '@/components/Mascot';
import { type FoodSearchItem, webApi } from '@/lib/api';

const SOURCE_BADGE: Record<FoodSearchItem['source'], { label: string; cls: string }> = {
  thai_ref: { label: 'อ้างอิงไทย', cls: 'bg-teal-50 text-teal-800' },
  usda: { label: 'USDA', cls: 'bg-sky-50 text-sky-800' },
  openfoodfacts: { label: 'Open Food Facts', cls: 'bg-amber-50 text-amber-800' },
  custom: { label: 'กำหนดเอง', cls: 'bg-zinc-100 text-zinc-700' },
};

interface QuickAddItem {
  label: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
}

const POPULAR_THAI_QUICK_ADD: QuickAddItem[] = [
  { label: 'อกไก่ย่าง (150g)', kcal: 248, p: 47, c: 0, f: 5 },
  { label: 'ไข่ต้ม 1 ฟอง', kcal: 78, p: 6, c: 1, f: 5 },
  { label: 'ข้าวสวย 1 ทัพพี', kcal: 85, p: 2, c: 18, f: 0 },
  { label: 'เวย์ 1 สกู๊ป', kcal: 120, p: 24, c: 2, f: 2 },
  { label: 'ส้มตำไทย 1 จาน', kcal: 110, p: 4, c: 20, f: 2 },
  { label: 'ลาบไก่ 1 จาน', kcal: 202, p: 30, c: 8, f: 5 },
  { label: 'กล้วยหอม 1 ลูก', kcal: 105, p: 1, c: 27, f: 0 },
  { label: 'อเมริกาโน่ไม่หวาน', kcal: 5, p: 0, c: 1, f: 0 },
];

function MiniCalorieRing({ consumed, target }: { consumed: number; target: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const ratio = target > 0 ? Math.min(1, consumed / target) : 0;
  const offset = c * (1 - ratio);
  const remaining = Math.max(0, target - consumed);
  const isOver = consumed > target && target > 0;

  return (
    <div className="relative inline-flex h-28 w-28 shrink-0 items-center justify-center">
      <svg className="h-28 w-28 -rotate-90" viewBox="0 0 104 104">
        <circle cx="52" cy="52" r={r} fill="none" stroke="currentColor" strokeWidth="10" className="text-[#F1EADD]" />
        <circle
          cx="52"
          cy="52"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className={`transition-all duration-500 ${isOver ? 'text-[#D48A6A]' : 'text-[#5B6E52]'}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[10px] font-medium text-[#646E5D]">{isOver ? 'เกินเป้า' : 'เหลือ'}</span>
        <span className="text-lg font-bold tabular-nums text-[#2F362B]">
          {isOver ? (consumed - target).toLocaleString() : remaining.toLocaleString()}
        </span>
        <span className="text-[10px] text-[#858E7E]">kcal</span>
      </div>
    </div>
  );
}

function MacroProgress({
  label,
  actual,
  target,
  barClass,
}: {
  label: string;
  actual: number;
  target: number;
  barClass: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-zinc-700">{label}</span>
        <span className="tabular-nums text-zinc-500">
          <strong className="text-zinc-900">{actual}g</strong> / {target}g ({pct}%)
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
        <div className={`h-full rounded-full transition-all duration-300 ${barClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function NutritionPage() {
  const explorerRef = useRef<HTMLElement>(null);
  const [activeMode, setActiveMode] = useState<PlanMode | null>(null);
  const [todayDate, setTodayDate] = useState<string>('');
  const [todayLog, setTodayLog] = useState<DailyLog | null>(null);
  const [meals, setMeals] = useState<MealTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [logging, setLogging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingMeal, setEditingMeal] = useState<MealTemplate | null>(null);
  const [recentLogged, setRecentLogged] = useState<QuickAddItem[]>([]);
  const [mealLogRefresh, setMealLogRefresh] = useState(0);

  // Inline Hybrid Menu Browser
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSource, setSearchSource] = useState<'all' | 'local' | 'usda' | 'openfoodfacts'>('all');
  const [catalog, setCatalog] = useState<FoodSearchItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [externalLoading, setExternalLoading] = useState(false);
  const [usdaEnabled, setUsdaEnabled] = useState<boolean | null>(null);
  const [translatedQuery, setTranslatedQuery] = useState<string | null>(null);
  const [catalogWarnings, setCatalogWarnings] = useState<string[]>([]);
  const [pickedFood, setPickedFood] = useState<FoodSearchItem | null>(null);
  const [portionUnit, setPortionUnit] = useState<'serving' | 'gram'>('serving');
  const [portionQty, setPortionQty] = useState('1');
  const [targetMealOrder, setTargetMealOrder] = useState<number>(1);
  const [addingItem, setAddingItem] = useState(false);

  // Rebalance calculator
  const [completedOrders, setCompletedOrders] = useState<number[]>([]);
  const [rebalance, setRebalance] = useState<MealRebalanceResult | null>(null);

  // Manual custom food entry
  const [customFoodName, setCustomFoodName] = useState('');
  const [customFoodKcal, setCustomFoodKcal] = useState('');
  const [customFoodP, setCustomFoodP] = useState('');
  const [customFoodC, setCustomFoodC] = useState('');
  const [customFoodF, setCustomFoodF] = useState('');
  const [customMealOrder, setCustomMealOrder] = useState<number>(1);
  const [savingCustomFood, setSavingCustomFood] = useState(false);

  const { isRemoving: isMealRemoving, triggerRemove: triggerMealRemove, cancelRemove: cancelMealRemove } =
    useAnimatedRemoval(260);

  async function loadAll(showSkeleton = true) {
    if (showSkeleton) setLoading(true);
    setError(null);
    try {
      const dash = await webApi.getDashboard();
      setActiveMode(dash.active_mode);
      setTodayDate(dash.today.date);
      setTodayLog(dash.today.log);
      if (dash.active_mode) {
        const res = await webApi.listMeals(dash.active_mode.id);
        setMeals(res.meals);
      } else {
        setMeals([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดแผนอาหารได้');
    } finally {
      if (showSkeleton) setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const trimmed = searchQuery.trim();
    setCatalogWarnings([]);
    setTranslatedQuery(null);

    const timer = setTimeout(async () => {
      if (searchSource === 'all' && trimmed.length > 0) {
        // Query local DB first (<50ms), then query USDA & Open Food Facts independently
        // so one slow/503 external provider never blocks or breaks the others.
        setCatalogLoading(true);
        setExternalLoading(trimmed.length >= 2);
        try {
          const localRes = await webApi.searchFoods(trimmed, 'local', 24, signal);
          if (signal.aborted) return;
          setUsdaEnabled(localRes.usda_enabled);
          setCatalog(localRes.foods);
          setCatalogLoading(false);

          if (trimmed.length < 2) {
            setExternalLoading(false);
            return;
          }

          const externalSources: Array<'usda' | 'openfoodfacts'> = localRes.usda_enabled
            ? ['usda', 'openfoodfacts']
            : ['openfoodfacts'];

          const settled = await Promise.allSettled(
            externalSources.map((src) => webApi.searchFoods(trimmed, src, 15, signal)),
          );
          if (signal.aborted) return;

          const merged = new Map<string, FoodSearchItem>();
          for (const item of localRes.foods) merged.set(item.id, item);

          const warns: string[] = [];
          let translated: string | null = null;
          for (const result of settled) {
            if (result.status === 'fulfilled') {
              if (result.value.translated_query) translated = result.value.translated_query;
              for (const w of result.value.warnings ?? []) {
                // Keep "All" tab clean when Open Food Facts is briefly unavailable.
                if (w.includes('Open Food Facts')) continue;
                warns.push(w);
              }
              for (const item of result.value.foods) merged.set(item.id, item);
            }
          }

          setTranslatedQuery(translated);
          setCatalogWarnings(warns);
          setCatalog(Array.from(merged.values()));
        } catch (err) {
          if (!signal.aborted && (err as Error).name !== 'AbortError') {
            setCatalogWarnings(['ไม่สามารถค้นหาข้อมูลอาหารภายนอกได้ชั่วคราว']);
          }
        } finally {
          if (!signal.aborted) {
            setCatalogLoading(false);
            setExternalLoading(false);
          }
        }
        return;
      }

      setCatalogLoading(true);
      setExternalLoading(false);
      try {
        const res = await webApi.searchFoods(trimmed, searchSource, 30, signal);
        if (signal.aborted) return;
        setUsdaEnabled(res.usda_enabled);
        setTranslatedQuery(res.translated_query ?? null);
        setCatalog(res.foods);
        setCatalogWarnings(res.warnings ?? []);
      } catch (err) {
        if (!signal.aborted && (err as Error).name !== 'AbortError') {
          setCatalog([]);
          setCatalogWarnings(['ไม่สามารถค้นหาข้อมูลอาหารได้ชั่วคราว']);
        }
      } finally {
        if (!signal.aborted) setCatalogLoading(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, searchSource]);

  // Group meal items by meal_order so 1 meal slot can hold multiple dishes!
  const mealGroups = useMemo(() => {
    const slotCount = Math.max(
      activeMode?.meal_count_per_day ?? 3,
      ...meals.map((m) => m.meal_order),
      1,
    );
    const groups: Array<{
      meal_order: number;
      items: MealTemplate[];
      total_kcal: number;
      total_p: number;
      total_c: number;
      total_f: number;
    }> = [];

    for (let order = 1; order <= slotCount; order++) {
      const items = meals.filter((m) => m.meal_order === order);
      groups.push({
        meal_order: order,
        items,
        total_kcal: items.reduce((s, i) => s + i.target_kcal, 0),
        total_p: items.reduce((s, i) => s + i.protein_g, 0),
        total_c: items.reduce((s, i) => s + i.carbs_g, 0),
        total_f: items.reduce((s, i) => s + i.fat_g, 0),
      });
    }
    return groups;
  }, [meals, activeMode?.meal_count_per_day]);

  async function addIntakeToTodayLog(item: QuickAddItem) {
    if (!todayDate || !activeMode) return;
    setLogging(true);
    setError(null);
    try {
      const res = await webApi.addMealLog(todayDate, {
        mode_id: activeMode.id,
        meal_order: 1,
        food_name: item.label,
        calories: item.kcal,
        protein_g: item.p,
        carbs_g: item.c,
        fat_g: item.f,
      });
      setTodayLog((prev) =>
        prev
          ? { ...prev, ...res.totals }
          : {
              id: res.item.id,
              user_id: res.item.user_id,
              mode_id: activeMode.id,
              log_date: todayDate,
              morning_weight_kg: null,
              sleep_hours: null,
              energy_level: null,
              workout_completed: false,
              ...res.totals,
            },
      );
      setMealLogRefresh((n) => n + 1);
      if (item.kcal > 0) {
        setRecentLogged((prev) => [item, ...prev].slice(0, 8));
        setNotice(`บันทึก "${item.label}" (+${item.kcal} kcal) เข้าประวัติวันนี้แล้ว`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกการกินไม่สำเร็จ');
    } finally {
      setLogging(false);
    }
  }

  async function resetTodayIntake() {
    if (!todayDate || !activeMode) return;
    setLogging(true);
    try {
      const res = await webApi.upsertDailyLog(todayDate, {
        mode_id: activeMode.id,
        actual_calories: 0,
        actual_protein_g: 0,
        actual_carbs_g: 0,
        actual_fat_g: 0,
      });
      setTodayLog(res.log);
      setCompletedOrders([]);
      setRecentLogged([]);
      setNotice('รีเซ็ตยอดบันทึกการกินวันนี้เป็น 0 แล้ว');
    } finally {
      setLogging(false);
    }
  }

  async function toggleCompletedMealGroup(group: (typeof mealGroups)[number]) {
    if (group.items.length === 0) return;
    const isAlreadyDone = completedOrders.includes(group.meal_order);
    const sign = isAlreadyDone ? -1 : 1;
    setCompletedOrders((prev) =>
      isAlreadyDone ? prev.filter((o) => o !== group.meal_order) : [...prev, group.meal_order],
    );
    await addIntakeToTodayLog({
      label: `มื้อที่ ${group.meal_order} (${group.items.length} เมนู)`,
      kcal: sign * group.total_kcal,
      p: sign * group.total_p,
      c: sign * group.total_c,
      f: sign * group.total_f,
    });
  }

  async function handleRegenerate() {
    if (!activeMode) return;
    setGenerating(true);
    setNotice(null);
    setError(null);
    try {
      const res = await webApi.generateModePlan(activeMode.id);
      setNotice(`รีเซ็ตแผนอาหารใหม่เรียบร้อยแล้ว (${res.meals_created} มื้อ)`);
      await loadAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถสร้างแผนอาหารได้');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveMeal(patch: {
    meal_name: string;
    target_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) {
    if (!editingMeal) return;
    const res = await webApi.swapMeal(editingMeal.id, patch);
    setMeals((prev) => prev.map((m) => (m.id === editingMeal.id ? res.meal : m)));
    setEditingMeal(null);
    setNotice('อัปเดตเมนูอาหารเรียบร้อยแล้ว');
  }

  async function handleDeleteMealItem(mealId: string) {
    setError(null);
    const snapshot = meals.find((m) => m.id === mealId);
    const deletePromise = webApi.deleteMealItem(mealId);

    triggerMealRemove(mealId, () => {
      setMeals((prev) => prev.filter((m) => m.id !== mealId));
    });

    try {
      await deletePromise;
      setNotice('ลบเมนูออกจากมื้อแล้ว');
    } catch (err) {
      cancelMealRemove(mealId);
      if (snapshot) {
        setMeals((prev) => (prev.some((m) => m.id === mealId) ? prev : [...prev, snapshot]));
      }
      setError(err instanceof Error ? err.message : 'ลบเมนูไม่สำเร็จ');
    }
  }

  async function handleAppendPickedFood() {
    if (!activeMode || !pickedFood || !pickedNutrition) return;
    setAddingItem(true);
    setError(null);
    try {
      const portionText =
        portionUnit === 'gram'
          ? `${Math.round(pickedGrams)}g`
          : `${portionQty} × ${pickedFood.serving_label}`;

      const res = await webApi.addMealItem(activeMode.id, {
        meal_order: targetMealOrder,
        meal_name: `${pickedFood.name} (${portionText})`,
        target_kcal: pickedNutrition.kcal,
        protein_g: pickedNutrition.p,
        carbs_g: pickedNutrition.c,
        fat_g: pickedNutrition.f,
      });
      setMeals((prev) => [...prev, res.meal]);
      setNotice(`เพิ่ม "${pickedFood.name}" เข้ามื้อที่ ${targetMealOrder} เรียบร้อยแล้ว`);
      setPickedFood(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เพิ่มเมนูไม่สำเร็จ');
    } finally {
      setAddingItem(false);
    }
  }

  async function handleLogPickedFoodNow() {
    if (!pickedFood || !pickedNutrition) return;
    const portionText =
      portionUnit === 'gram'
        ? `${Math.round(pickedGrams)}g`
        : `${portionQty} × ${pickedFood.serving_label}`;
    await addIntakeToTodayLog({
      label: `${pickedFood.name} (${portionText})`,
      kcal: pickedNutrition.kcal,
      p: pickedNutrition.p,
      c: pickedNutrition.c,
      f: pickedNutrition.f,
    });
    setPickedFood(null);
  }

  async function handleRebalanceNow() {
    if (!activeMode) return;
    setError(null);
    try {
      const res = await webApi.rebalanceMeals({
        mode_id: activeMode.id,
        consumed: {
          calories: todayLog?.actual_calories ?? 0,
          protein_g: todayLog?.actual_protein_g ?? 0,
          carbs_g: todayLog?.actual_carbs_g ?? 0,
          fat_g: todayLog?.actual_fat_g ?? 0,
        },
        completed_meal_orders: completedOrders,
      });
      setRebalance(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'คำนวณ Rebalance ไม่สำเร็จ');
    }
  }

  function jumpToExplorerForMeal(order: number) {
    setTargetMealOrder(order);
    setCustomMealOrder(order);
    explorerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function parseCustomFoodInput() {
    const name = customFoodName.trim();
    const kcal = Math.max(0, Math.round(Number(customFoodKcal) || 0));
    const p = Math.max(0, Math.round(Number(customFoodP) || 0));
    const c = Math.max(0, Math.round(Number(customFoodC) || 0));
    const f = Math.max(0, Math.round(Number(customFoodF) || 0));
    if (!name) {
      setError('กรุณากรอกชื่อรายการอาหาร');
      return null;
    }
    if (customFoodKcal === '' || Number.isNaN(Number(customFoodKcal)) || Number(customFoodKcal) < 0) {
      setError('กรุณากรอกจำนวน kcal ที่ถูกต้อง');
      return null;
    }
    return { name, kcal, p, c, f };
  }

  function resetCustomFoodForm() {
    setCustomFoodName('');
    setCustomFoodKcal('');
    setCustomFoodP('');
    setCustomFoodC('');
    setCustomFoodF('');
  }

  async function handleAddCustomFoodToMeal(e: React.FormEvent) {
    e.preventDefault();
    if (!activeMode) return;
    const item = parseCustomFoodInput();
    if (!item) return;
    setSavingCustomFood(true);
    setError(null);
    try {
      const res = await webApi.addMealItem(activeMode.id, {
        meal_order: customMealOrder,
        meal_name: item.name,
        target_kcal: item.kcal,
        protein_g: item.p,
        carbs_g: item.c,
        fat_g: item.f,
      });
      setMeals((prev) => [...prev, res.meal]);
      setNotice(`เพิ่ม "${item.name}" (${item.kcal} kcal) เข้ามื้อที่ ${customMealOrder} เรียบร้อยแล้ว`);
      resetCustomFoodForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เพิ่มรายการอาหารไม่สำเร็จ');
    } finally {
      setSavingCustomFood(false);
    }
  }

  async function handleLogCustomFoodToday() {
    const item = parseCustomFoodInput();
    if (!item) return;
    setSavingCustomFood(true);
    try {
      await addIntakeToTodayLog({
        label: item.name,
        kcal: item.kcal,
        p: item.p,
        c: item.c,
        f: item.f,
      });
      resetCustomFoodForm();
    } finally {
      setSavingCustomFood(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-xl bg-zinc-200/70" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-44 animate-pulse rounded-xl bg-zinc-200/70" />
          <div className="h-44 animate-pulse rounded-xl bg-zinc-200/70" />
        </div>
      </div>
    );
  }

  if (!activeMode) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-zinc-200 bg-white p-8 text-center">
        <h1 className="text-xl font-semibold text-zinc-950">ยังไม่มีโหมดแผนการที่ใช้งาน</h1>
        <p className="mt-2 text-sm text-zinc-500">
          กรุณาตั้งค่าข้อมูลร่างกายและเป้าหมายผ่านหน้า Onboarding ก่อนเริ่มวางแผนอาหาร
        </p>
        <Link href="/onboarding" className="btn-primary mt-5">
          ไปหน้าประเมินเริ่มต้น
        </Link>
      </div>
    );
  }

  const actualKcal = todayLog?.actual_calories ?? 0;
  const actualP = todayLog?.actual_protein_g ?? 0;
  const actualC = todayLog?.actual_carbs_g ?? 0;
  const actualF = todayLog?.actual_fat_g ?? 0;
  const calDiffActual = actualKcal - activeMode.target_calories;

  const totalPlannedKcal = meals.reduce((sum, m) => sum + m.target_kcal, 0);
  const plannedDiff = totalPlannedKcal - activeMode.target_calories;

  const pickedGrams = pickedFood
    ? Math.max(
        1,
        portionUnit === 'gram'
          ? Number(portionQty || 0)
          : Number(portionQty || 1) * pickedFood.serving_grams,
      )
    : 0;
  const pickedNutrition = pickedFood
    ? {
        kcal: Math.round((pickedFood.kcal_per_100g * pickedGrams) / 100),
        p: Math.round((pickedFood.protein_per_100g * pickedGrams) / 100),
        c: Math.round((pickedFood.carbs_per_100g * pickedGrams) / 100),
        f: Math.round((pickedFood.fat_per_100g * pickedGrams) / 100),
      }
    : null;

  return (
    <div className="space-y-6">
      {/* 1. Real-Time Daily Intake Ring + Macros + Cal Diff */}
      <section className="card-surface p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <MiniCalorieRing consumed={actualKcal} target={activeMode.target_calories} />

          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Mascot
                  pose="eat"
                  framed
                  className="hidden h-14 w-14 rounded-2xl sm:flex"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#646E5D]">
                      บันทึกการกินวันนี้ · {activeMode.name}
                    </p>
                    <InfoReferenceButton topic="nutrition" label="ดูแหล่งอ้างอิงข้อมูลอาหาร" />
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
                    <h1 className="text-xl font-semibold tabular-nums text-[#2F362B]">
                      {actualKcal.toLocaleString()} / {activeMode.target_calories.toLocaleString()} kcal
                    </h1>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${
                        calDiffActual > 0 ? 'bg-red-50 text-red-700' : 'bg-[#F1EADD] text-[#5B6E52]'
                      }`}
                    >
                      Cal Diff: {calDiffActual > 0 ? '+' : ''}
                      {calDiffActual.toLocaleString()} kcal
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                {actualKcal > 0 && (
                  <button
                    type="button"
                    disabled={logging}
                    onClick={resetTodayIntake}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    รีเซ็ตวันนี้
                  </button>
                )}
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleRegenerate}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  {generating ? 'กำลังรีเซ็ต...' : 'รีเซ็ตแผนมื้อ'}
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <MacroProgress label="โปรตีน (P)" actual={actualP} target={activeMode.protein_g} barClass="bg-[#5B6E52]" />
              <MacroProgress label="คาร์บ (C)" actual={actualC} target={activeMode.carbs_g} barClass="bg-[#8EA37E]" />
              <MacroProgress label="ไขมัน (F)" actual={actualF} target={activeMode.fat_g} barClass="bg-[#D48A6A]" />
            </div>
          </div>
        </div>

        {/* 1-Click Popular Thai Foods Quick-Add Bar */}
        <div className="mt-5 border-t border-zinc-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-zinc-700">
              บันทึกด่วนใน 1 คลิก (เมนูไทยยอดนิยม — อัปเดตยอดวันนี้ทันที)
            </p>
            <button
              type="button"
              onClick={handleRebalanceNow}
              className="text-xs font-medium text-teal-800 underline hover:text-teal-900"
            >
              เกลี่ยมื้อที่เหลืออัตโนมัติ (Rebalance)
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {POPULAR_THAI_QUICK_ADD.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={logging}
                onClick={() => addIntakeToTodayLog(item)}
                className="rounded-full border border-[#E3D9C9] bg-[#F1EADD] px-3 py-1.5 text-xs text-[#2F362B] transition hover:border-[#8EA37E] hover:bg-[#E3D9C9]/70 disabled:opacity-50"
              >
                <span className="font-medium">+ {item.label}</span>
                <span className="ml-1.5 tabular-nums text-zinc-500">{item.kcal}</span>
              </button>
            ))}
          </div>

          {recentLogged.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
              <span>เพิ่งบันทึก:</span>
              {recentLogged.map((r, i) => (
                <span key={`${r.label}-${i}`} className="animate-pill-in rounded bg-zinc-100 px-2 py-0.5 text-zinc-700">
                  {r.label} (+{r.kcal})
                </span>
              ))}
            </div>
          )}

          {rebalance && (
            <div className="animate-panel-in mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs">
              <p className="font-semibold text-zinc-900">
                {rebalance.is_over_budget
                  ? `เกินงบวันนี้ ${Math.abs(rebalance.calorie_delta)} kcal`
                  : `มื้อที่เหลือควรแบ่งรวม ${rebalance.remaining_totals.calories} kcal (P${rebalance.remaining_totals.protein_g}/C${rebalance.remaining_totals.carbs_g}/F${rebalance.remaining_totals.fat_g})`}
              </p>
            </div>
          )}
        </div>
      </section>

      {notice && (
        <div
          key={notice}
          className="animate-notice-in rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          key={error}
          className="animate-notice-in rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {/* 2. Itemized Meal Logs, Favorites, Recent & Copy Yesterday */}
      <TodayMealLogPanel
        todayDate={todayDate}
        activeModeId={activeMode.id}
        refreshToken={mealLogRefresh}
        onTotalsChanged={(totals) =>
          setTodayLog((prev) =>
            prev
              ? { ...prev, ...totals }
              : {
                  id: 'local',
                  user_id: '',
                  mode_id: activeMode.id,
                  log_date: todayDate,
                  morning_weight_kg: null,
                  sleep_hours: null,
                  energy_level: null,
                  workout_completed: false,
                  ...totals,
                },
          )
        }
      />

      {/* 3. Grouped Meal Slots (Multiple dishes allowed per meal!) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-950">
            มื้ออาหารตามแผน ({mealGroups.length} มื้อ · เพิ่มได้หลายเมนูต่อมื้อ)
          </h2>
          <span className="text-xs tabular-nums text-zinc-500">
            รวมตามแผน <strong className="text-zinc-900">{totalPlannedKcal.toLocaleString()} kcal</strong> (Diff:{' '}
            {plannedDiff > 0 ? '+' : ''}
            {plannedDiff})
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {mealGroups.map((group) => {
            const checked = completedOrders.includes(group.meal_order);
            return (
              <article
                key={group.meal_order}
                className={`card-surface animate-card-in flex flex-col p-4 transition-all duration-300 ${checked ? 'bg-zinc-50 opacity-85' : ''}`}
              >
                {/* Meal Slot Header */}
                <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={logging || group.items.length === 0}
                      onChange={() => toggleCompletedMealGroup(group)}
                      className="h-4 w-4 accent-teal-700"
                    />
                    <span className="text-sm font-semibold text-zinc-950">
                      มื้อที่ {group.meal_order}
                    </span>
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                      {group.items.length} เมนู
                    </span>
                  </label>

                  <div className="text-right tabular-nums">
                    <p className="text-sm font-semibold text-zinc-950">{group.total_kcal} kcal</p>
                    <p className="text-[10px] text-zinc-500">
                      P{group.total_p} · C{group.total_c} · F{group.total_f}
                    </p>
                  </div>
                </div>

                {/* Dishes Inside This Meal */}
                {group.items.length === 0 ? (
                  <p className="py-5 text-center text-xs text-zinc-400">ยังไม่มีเมนูในมื้อนี้</p>
                ) : (
                  <ul className="mt-2 flex-1 divide-y divide-zinc-100">
                    {group.items.map((item) => (
                      <AnimatedListItem key={item.id} isRemoving={isMealRemoving(item.id)}>
                        <div className="flex items-center gap-3 py-2.5">
                          <FoodThumbnail name={item.meal_name} className="h-14 w-14" />
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-xs font-semibold text-zinc-900">
                              {item.meal_name}
                            </p>
                            <p className="mt-0.5 text-[11px] tabular-nums text-zinc-500">
                              {item.target_kcal} kcal · P{item.protein_g} C{item.carbs_g} F{item.fat_g}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingMeal(item)}
                              className="rounded border border-zinc-200 px-2 py-0.5 text-[10px] text-zinc-700 transition hover:bg-zinc-50 active:scale-95"
                            >
                              เปลี่ยน
                            </button>
                            <button
                              type="button"
                              disabled={isMealRemoving(item.id)}
                              onClick={() => handleDeleteMealItem(item.id)}
                              className="rounded px-2 py-0.5 text-[10px] text-red-600 transition hover:bg-red-50 active:scale-95 disabled:opacity-50"
                            >
                              ลบ
                            </button>
                          </div>
                        </div>
                      </AnimatedListItem>
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  onClick={() => jumpToExplorerForMeal(group.meal_order)}
                  className="mt-3 w-full rounded-lg border border-dashed border-zinc-300 py-2 text-xs font-medium text-zinc-600 transition hover:border-teal-700 hover:text-teal-800"
                >
                  + เพิ่มเมนูในมื้อที่ {group.meal_order}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. Custom Food Manual Entry */}
      <section className="card-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-950">
              กรอกรายการอาหารเอง (Manual Entry)
            </h2>
            <p className="text-xs text-zinc-500">
              เพิ่มเมนูที่ทานจริงพร้อมระบุ kcal เองได้ทันที (โปรตีน/คาร์บ/ไขมัน เว้นว่างได้)
            </p>
          </div>
        </div>

        <form onSubmit={handleAddCustomFoodToMeal} className="mt-4 space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <label className="text-[11px] font-medium text-zinc-700 sm:col-span-2">
              ชื่อรายการอาหาร *
              <input
                type="text"
                required
                value={customFoodName}
                onChange={(e) => setCustomFoodName(e.target.value)}
                placeholder="เช่น ข้าวมันไก่ต้มไม่หนัง, ชานมหวานน้อย"
                className="input-field mt-1 py-2 text-xs"
              />
            </label>
            <label className="text-[11px] font-medium text-zinc-700">
              พลังงาน (kcal) *
              <input
                type="number"
                required
                min={0}
                max={5000}
                value={customFoodKcal}
                onChange={(e) => setCustomFoodKcal(e.target.value)}
                placeholder="เช่น 450"
                className="input-field mt-1 py-2 text-xs"
              />
            </label>
            <label className="text-[11px] font-medium text-zinc-700">
              โปรตีน (g)
              <input
                type="number"
                min={0}
                max={400}
                value={customFoodP}
                onChange={(e) => setCustomFoodP(e.target.value)}
                placeholder="0"
                className="input-field mt-1 py-2 text-xs"
              />
            </label>
            <label className="text-[11px] font-medium text-zinc-700">
              คาร์บ (g)
              <input
                type="number"
                min={0}
                max={600}
                value={customFoodC}
                onChange={(e) => setCustomFoodC(e.target.value)}
                placeholder="0"
                className="input-field mt-1 py-2 text-xs"
              />
            </label>
            <label className="text-[11px] font-medium text-zinc-700">
              ไขมัน (g)
              <input
                type="number"
                min={0}
                max={300}
                value={customFoodF}
                onChange={(e) => setCustomFoodF(e.target.value)}
                placeholder="0"
                className="input-field mt-1 py-2 text-xs"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="เลือกมื้ออาหาร"
              value={customMealOrder}
              onChange={(e) => setCustomMealOrder(Number(e.target.value))}
              className="input-field w-auto py-2 text-xs"
            >
              {mealGroups.map((g) => (
                <option key={g.meal_order} value={g.meal_order}>
                  เข้ามื้อที่ {g.meal_order}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={savingCustomFood}
              className="btn-primary py-2 text-xs"
            >
              {savingCustomFood ? 'กำลังเพิ่ม...' : `+ เพิ่มเข้ามื้อที่ ${customMealOrder}`}
            </button>

            <button
              type="button"
              disabled={savingCustomFood || logging}
              onClick={handleLogCustomFoodToday}
              className="btn-secondary py-2 text-xs"
            >
              บันทึกกินวันนี้ทันที
            </button>
          </div>
        </form>
      </section>

      {/* 4. AI Meal Analyzer (BYOK — Gemini / OpenAI) */}
      <AiMealAnalyzerCard
        mealOrders={mealGroups.map((g) => g.meal_order)}
        defaultMealOrder={targetMealOrder}
        onAddToMeal={async (payload) => {
          const res = await webApi.addMealItem(activeMode.id, payload);
          setMeals((prev) => [...prev, res.meal]);
          setNotice(`เพิ่ม "${payload.meal_name}" เข้ามื้อที่ ${payload.meal_order} เรียบร้อยแล้ว`);
        }}
        onLogToday={async (payload) => {
          await addIntakeToTodayLog(payload);
        }}
        onFoodSavedToDb={() => {
          // Force refresh local food search results if user has a query
          setSearchSource('local');
        }}
      />

      {/* 3. Free-Text & Visual Hybrid Food Explorer */}
      <section ref={explorerRef} className="card-surface space-y-4 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-950">
              ค้นหาและเลือกเมนู / วัตถุดิบ
            </h2>
            <p className="text-xs text-zinc-500">
              พิมพ์ชื่ออาหาร (Free text) หรือกดเลือกจากการ์ดเพื่อดูสารอาหารและเพิ่มเข้ามื้อที่ต้องการ
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'ทั้งหมด'],
                ['local', 'ไทย & พื้นฐาน'],
                ['usda', 'USDA'],
                ['openfoodfacts', 'สำเร็จรูป'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setSearchSource(val)}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  searchSource === val
                    ? 'border-[#5B6E52] bg-[#5B6E52] text-white'
                    : 'border-[#E3D9C9] bg-white text-[#646E5D] hover:border-[#8EA37E] hover:text-[#5B6E52]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="พิมพ์ชื่ออาหาร เช่น กะเพรา, อกไก่, ไข่ต้ม, แซลมอน, oats..."
          className="input-field"
        />

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
          {usdaEnabled !== null && (
            <span
              className={`rounded px-2 py-0.5 font-medium ${
                usdaEnabled ? 'bg-sky-50 text-sky-800' : 'bg-zinc-100 text-zinc-600'
              }`}
            >
              {usdaEnabled ? 'USDA: พร้อมใช้งาน' : 'USDA: ยังไม่ได้ตั้งค่า API Key'}
            </span>
          )}
          {externalLoading && (
            <span className="text-teal-700">กำลังดึงข้อมูลเพิ่มจาก USDA / Open Food Facts...</span>
          )}
          {translatedQuery && !externalLoading && (
            <span>
              ค้นหาฐานข้อมูลสากลด้วยคำว่า: <strong className="text-zinc-700">&ldquo;{translatedQuery}&rdquo;</strong>
            </span>
          )}
        </div>

        {catalogWarnings.length > 0 && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
            {catalogWarnings.join(' · ')}
          </p>
        )}

        {/* Selected Food Live Nutrition Panel */}
        {pickedFood && pickedNutrition && (
          <div key={pickedFood.id} className="animate-panel-in rounded-xl border border-teal-200 bg-teal-50/40 p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <FoodThumbnail
                name={pickedFood.name}
                category={pickedFood.category}
                imageUrl={pickedFood.image_url}
                className="h-20 w-20"
              />
              <div className="flex-1 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-zinc-950">{pickedFood.name}</h3>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${SOURCE_BADGE[pickedFood.source].cls}`}
                      >
                        {SOURCE_BADGE[pickedFood.source].label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs tabular-nums text-zinc-600">
                      <strong className="text-zinc-950">{pickedNutrition.kcal} kcal</strong> · P{' '}
                      <strong>{pickedNutrition.p}g</strong> · C <strong>{pickedNutrition.c}g</strong>{' '}
                      · F <strong>{pickedNutrition.f}g</strong> ({Math.round(pickedGrams)}g)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickedFood(null)}
                    className="text-xs text-zinc-500 hover:text-zinc-800"
                  >
                    ปิด
                  </button>
                </div>

                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={portionQty}
                    onChange={(e) => setPortionQty(e.target.value)}
                    className="input-field py-1.5 text-xs"
                    aria-label="จำนวน"
                  />
                  <select
                    value={portionUnit}
                    onChange={(e) => {
                      const next = e.target.value as 'serving' | 'gram';
                      setPortionUnit(next);
                      setPortionQty(next === 'gram' ? String(pickedFood.serving_grams) : '1');
                    }}
                    className="input-field py-1.5 text-xs"
                  >
                    <option value="serving">
                      {pickedFood.serving_label} ({pickedFood.serving_grams}g)
                    </option>
                    <option value="gram">กรัม (g)</option>
                  </select>
                  <select
                    value={targetMealOrder}
                    onChange={(e) => setTargetMealOrder(Number(e.target.value))}
                    className="input-field py-1.5 text-xs"
                  >
                    {mealGroups.map((g) => (
                      <option key={g.meal_order} value={g.meal_order}>
                        เข้ามื้อที่ {g.meal_order}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={addingItem}
                    onClick={handleAppendPickedFood}
                    className="btn-primary py-1.5 text-xs"
                  >
                    {addingItem ? 'กำลังเพิ่ม...' : `+ เพิ่มเข้ามื้อ ${targetMealOrder}`}
                  </button>
                  <button
                    type="button"
                    disabled={logging}
                    onClick={handleLogPickedFoodNow}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    บันทึกกินทันที
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Food Vector Illustration Gallery */}
        {catalogLoading ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-xl bg-zinc-100" />
            ))}
          </div>
        ) : catalog.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-xs text-zinc-500">
            ไม่พบเมนูที่ค้นหา ลองพิมพ์คำค้นสั้นลง หรือกด &ldquo;เปลี่ยน&rdquo; ที่รายการมื้อเพื่อกรอกเอง
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {catalog.map((item) => {
              const badge = SOURCE_BADGE[item.source];
              const isSelected = pickedFood?.id === item.id;
              const servingKcal = Math.round((item.kcal_per_100g * item.serving_grams) / 100);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPickedFood(item);
                    setPortionUnit('serving');
                    setPortionQty('1');
                  }}
                  className={`flex flex-col overflow-hidden rounded-3xl border text-left transition ${
                    isSelected
                      ? 'border-[#5B6E52] bg-[#F1EADD]/80 ring-1 ring-[#5B6E52]'
                      : 'border-[#E3D9C9] bg-white shadow-[0_2px_10px_rgba(47,54,43,0.03)] hover:border-[#8EA37E] hover:shadow-[0_6px_20px_rgba(47,54,43,0.06)]'
                  }`}
                >
                  <FoodThumbnail
                    name={item.name}
                    category={item.category}
                    imageUrl={item.image_url}
                    className="h-24 w-full rounded-none border-0"
                  />
                  <div className="flex flex-1 flex-col p-3">
                    <div className="flex items-start justify-between gap-1">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-medium ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span className="tabular-nums text-[11px] font-semibold text-zinc-900">
                        {servingKcal} kcal
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs font-semibold text-zinc-900">
                      {item.name}
                    </p>
                    <p className="mt-auto pt-1.5 text-[10px] text-zinc-500">
                      ต่อ {item.serving_label} ({item.serving_grams}g)
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {editingMeal && (
        <FoodPickerModal
          meal={editingMeal}
          onCancel={() => setEditingMeal(null)}
          onSave={handleSaveMeal}
        />
      )}
    </div>
  );
}

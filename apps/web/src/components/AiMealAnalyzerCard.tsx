'use client';

import { useEffect, useState } from 'react';
import { type AiMealAnalysisResult, webApi } from '@/lib/api';

const STORAGE_PROVIDER_KEY = 'healthy_ai_provider';
const STORAGE_API_KEY = 'healthy_ai_api_key';

const CONFIDENCE_LABEL: Record<AiMealAnalysisResult['confidence'], { label: string; cls: string }> = {
  high: { label: 'ความมั่นใจสูง', cls: 'bg-teal-50 text-teal-800' },
  medium: { label: 'ความมั่นใจปานกลาง', cls: 'bg-amber-50 text-amber-800' },
  low: { label: 'ความมั่นใจต่ำ (ควรตรวจตัวเลข)', cls: 'bg-red-50 text-red-700' },
};

function compressImageToDataUrl(file: File, maxWidth = 768, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง หรือ Safari ไม่รองรับรูปแบบไฟล์นี้'));
    };
    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ไม่สามารถย่อรูปภาพได้'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.src = objectUrl;
  });
}

interface AiMealAnalyzerCardProps {
  mealOrders: number[];
  defaultMealOrder: number;
  onAddToMeal: (payload: {
    meal_order: number;
    meal_name: string;
    target_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) => Promise<void>;
  onLogToday: (payload: {
    label: string;
    kcal: number;
    p: number;
    c: number;
    f: number;
  }) => Promise<void>;
  onFoodSavedToDb: () => void;
}

export function AiMealAnalyzerCard({
  mealOrders,
  defaultMealOrder,
  onAddToMeal,
  onLogToday,
  onFoodSavedToDb,
}: AiMealAnalyzerCardProps) {
  const [provider, setProvider] = useState<'gemini' | 'openai'>('gemini');
  const [apiKey, setApiKey] = useState('');
  const [showKeyConfig, setShowKeyConfig] = useState(false);

  const [textInput, setTextInput] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Editable AI result
  const [result, setResult] = useState<AiMealAnalysisResult | null>(null);
  const [saveToDb, setSaveToDb] = useState(true);
  const [targetOrder, setTargetOrder] = useState(defaultMealOrder);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const savedProvider = localStorage.getItem(STORAGE_PROVIDER_KEY);
    const savedKey = localStorage.getItem(STORAGE_API_KEY);
    if (savedProvider === 'openai' || savedProvider === 'gemini') {
      setProvider(savedProvider);
    }
    if (savedKey) {
      setApiKey(savedKey);
    }
  }, []);

  useEffect(() => {
    setTargetOrder(defaultMealOrder);
  }, [defaultMealOrder]);

  function saveKeyLocally() {
    localStorage.setItem(STORAGE_PROVIDER_KEY, provider);
    localStorage.setItem(STORAGE_API_KEY, apiKey.trim());
    setShowKeyConfig(false);
  }

  function clearKeyLocally() {
    localStorage.removeItem(STORAGE_API_KEY);
    setApiKey('');
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setImagePreview(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดรูปภาพได้');
    }
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!apiKey.trim()) {
      setShowKeyConfig(true);
      setError('กรุณากรอก API Key ของคุณก่อนเริ่มวิเคราะห์');
      return;
    }
    if (!textInput.trim() && !imagePreview) {
      setError('กรุณาแนบรูปอาหารหรือพิมพ์รายละเอียดเมนู');
      return;
    }

    setAnalyzing(true);
    setError(null);
    setResult(null);
    try {
      const res = await webApi.analyzeMealWithAi({
        provider,
        apiKey: apiKey.trim(),
        text: textInput.trim() || undefined,
        imageBase64: imagePreview || undefined,
        mimeType: 'image/jpeg',
      });
      setResult(res.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'วิเคราะห์อาหารไม่สำเร็จ');
    } finally {
      setAnalyzing(false);
    }
  }

  async function maybeSaveFoodToDb(r: AiMealAnalysisResult) {
    if (!saveToDb) return;
    await webApi.saveCustomFood({
      name: r.meal_name,
      serving_grams: Math.max(1, r.estimated_grams),
      serving_label: `1 เสิร์ฟ (${Math.round(r.estimated_grams)}g)`,
      kcal: r.kcal,
      protein_g: r.protein_g,
      carbs_g: r.carbs_g,
      fat_g: r.fat_g,
      category: 'ai_saved',
    });
    onFoodSavedToDb();
  }

  async function handleConfirmAddToMeal() {
    if (!result) return;
    setSaving(true);
    setError(null);
    try {
      await maybeSaveFoodToDb(result);
      await onAddToMeal({
        meal_order: targetOrder,
        meal_name: result.meal_name,
        target_kcal: Math.round(result.kcal),
        protein_g: Math.round(result.protein_g),
        carbs_g: Math.round(result.carbs_g),
        fat_g: Math.round(result.fat_g),
      });
      setResult(null);
      setTextInput('');
      setImagePreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกเมนูไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmLogToday() {
    if (!result) return;
    setSaving(true);
    setError(null);
    try {
      await maybeSaveFoodToDb(result);
      await onLogToday({
        label: result.meal_name,
        kcal: Math.round(result.kcal),
        p: Math.round(result.protein_g),
        c: Math.round(result.carbs_g),
        f: Math.round(result.fat_g),
      });
      setResult(null);
      setTextInput('');
      setImagePreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกการกินไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  }

  const hasKey = apiKey.trim().length >= 10;

  return (
    <section className="card-surface space-y-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            วิเคราะห์อาหารด้วย AI (BYOK)
          </p>
          <h2 className="mt-0.5 text-base font-semibold text-zinc-950">
            อัปโหลดรูปภาพหรือพิมพ์ชื่อเมนูเพื่อคำนวณแคลอรี
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            ใช้ API Key ส่วนตัวของคุณ (เก็บเฉพาะในเบราว์เซอร์นี้ ไม่บันทึกลงเซิร์ฟเวอร์)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowKeyConfig((v) => !v)}
          className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
        >
          {hasKey ? `ตั้งค่า Key (${provider === 'gemini' ? 'Gemini' : 'OpenAI'})` : 'ใส่ API Key'}
        </button>
      </div>

      {/* BYOK Key Config Panel */}
      {showKeyConfig && (
        <div className="animate-panel-in space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs font-medium text-zinc-700">
              ผู้ให้บริการ AI
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as 'gemini' | 'openai')}
                className="input-field mt-1 text-xs"
              >
                <option value="gemini">Google Gemini (มี Free Tier)</option>
                <option value="openai">OpenAI (GPT-4o mini)</option>
              </select>
            </label>
            <label className="text-xs font-medium text-zinc-700 sm:col-span-2">
              API Key (เก็บเฉพาะในเครื่องนี้)
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={provider === 'gemini' ? 'AIza...' : 'sk-...'}
                className="input-field mt-1 font-mono text-xs"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
            <span>
              {provider === 'gemini' ? (
                <>
                  ขอคีย์ฟรีได้ที่{' '}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-teal-800 underline"
                  >
                    Google AI Studio
                  </a>
                </>
              ) : (
                <>
                  ขอคีย์ได้ที่{' '}
                  <a
                    href="https://platform.openai.com/api-keys"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-teal-800 underline"
                  >
                    OpenAI Platform
                  </a>
                </>
              )}
            </span>
            <div className="flex gap-2">
              {hasKey && (
                <button
                  type="button"
                  onClick={clearKeyLocally}
                  className="rounded-lg px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                >
                  ล้างคีย์
                </button>
              )}
              <button type="button" onClick={saveKeyLocally} className="btn-primary py-1 text-xs">
                บันทึกคีย์ในเครื่อง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Analysis Form */}
      <form onSubmit={handleAnalyze} className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="เช่น ข้าวกะเพราหมูสับไข่ดาว ข้าวครึ่งจาน ไม่ใส่น้ำตาล"
            className="input-field flex-1 text-xs"
          />
          <label className="btn-secondary shrink-0 cursor-pointer text-xs">
            <span>{imagePreview ? 'เปลี่ยนรูปภาพ' : 'แนบรูปอาหาร'}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          <button type="submit" disabled={analyzing} className="btn-primary shrink-0 text-xs">
            {analyzing ? 'กำลังวิเคราะห์...' : 'วิเคราะห์ด้วย AI'}
          </button>
        </div>

        {imagePreview && (
          <div className="animate-panel-in flex items-center gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-2.5">
            <img
              src={imagePreview}
              alt="รูปอาหารที่ต้องการวิเคราะห์"
              className="h-16 w-16 rounded-md border border-zinc-200 object-cover"
            />
            <div className="flex-1 text-xs text-zinc-600">
              <p className="font-medium text-zinc-900">แนบรูปอาหารแล้ว (ย่อขนาดอัตโนมัติ)</p>
              <p className="text-[11px] text-zinc-500">กด &ldquo;วิเคราะห์ด้วย AI&rdquo; เพื่อประเมินแคลอรีและสารอาหาร</p>
            </div>
            <button
              type="button"
              onClick={() => setImagePreview(null)}
              className="rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-200/70"
            >
              ลบรูป
            </button>
          </div>
        )}
      </form>

      {error && (
        <p key={error} className="animate-notice-in rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {/* Editable AI Result */}
      {result && (
        <div className="animate-panel-in space-y-4 rounded-xl border border-teal-200 bg-teal-50/30 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-zinc-500">
                ผลการวิเคราะห์ (แก้ไขตัวเลขได้ก่อนยืนยัน)
              </p>
              <h3 className="text-sm font-semibold text-zinc-950">{result.meal_name}</h3>
            </div>
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${CONFIDENCE_LABEL[result.confidence].cls}`}
            >
              {CONFIDENCE_LABEL[result.confidence].label}
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-6">
            <label className="text-[11px] text-zinc-600 sm:col-span-2">
              ชื่อเมนู
              <input
                value={result.meal_name}
                onChange={(e) => setResult({ ...result, meal_name: e.target.value })}
                className="input-field mt-0.5 py-1.5 text-xs"
              />
            </label>
            <label className="text-[11px] text-zinc-600">
              ปริมาณ (g)
              <input
                type="number"
                value={result.estimated_grams}
                onChange={(e) =>
                  setResult({ ...result, estimated_grams: Number(e.target.value) || 0 })
                }
                className="input-field mt-0.5 py-1.5 text-xs"
              />
            </label>
            <label className="text-[11px] text-zinc-600">
              kcal
              <input
                type="number"
                value={result.kcal}
                onChange={(e) => setResult({ ...result, kcal: Number(e.target.value) || 0 })}
                className="input-field mt-0.5 py-1.5 text-xs"
              />
            </label>
            <label className="text-[11px] text-zinc-600">
              P (g) / C (g)
              <div className="mt-0.5 flex gap-1">
                <input
                  type="number"
                  value={result.protein_g}
                  onChange={(e) =>
                    setResult({ ...result, protein_g: Number(e.target.value) || 0 })
                  }
                  className="input-field py-1.5 text-xs"
                />
                <input
                  type="number"
                  value={result.carbs_g}
                  onChange={(e) => setResult({ ...result, carbs_g: Number(e.target.value) || 0 })}
                  className="input-field py-1.5 text-xs"
                />
              </div>
            </label>
            <label className="text-[11px] text-zinc-600">
              Fat (g)
              <input
                type="number"
                value={result.fat_g}
                onChange={(e) => setResult({ ...result, fat_g: Number(e.target.value) || 0 })}
                className="input-field mt-0.5 py-1.5 text-xs"
              />
            </label>
          </div>

          {result.items.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {result.items.map((item, idx) => (
                <span
                  key={`${item.name}-${idx}`}
                  className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] tabular-nums text-zinc-700"
                >
                  {item.name} · {item.grams}g (~{item.kcal} kcal)
                </span>
              ))}
            </div>
          )}

          <p className="text-[11px] text-zinc-500">{result.note}</p>

          <label className="flex items-center gap-2 text-xs text-zinc-700">
            <input
              type="checkbox"
              checked={saveToDb}
              onChange={(e) => setSaveToDb(e.target.checked)}
              className="h-4 w-4 accent-teal-700"
            />
            <span>บันทึกเมนูนี้เก็บไว้ในฐานข้อมูลอาหารของระบบ เพื่อค้นหาใช้ซ้ำได้ในครั้งถัดไป</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={targetOrder}
              onChange={(e) => setTargetOrder(Number(e.target.value))}
              className="input-field w-auto py-1.5 text-xs"
            >
              {mealOrders.map((order) => (
                <option key={order} value={order}>
                  เข้ามื้อที่ {order}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={saving}
              onClick={handleConfirmAddToMeal}
              className="btn-primary py-1.5 text-xs"
            >
              {saving ? 'กำลังบันทึก...' : `+ เพิ่มเข้ามื้อที่ ${targetOrder}`}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleConfirmLogToday}
              className="btn-secondary py-1.5 text-xs"
            >
              บันทึกกินวันนี้ทันที
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

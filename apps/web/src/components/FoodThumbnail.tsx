'use client';

import { useState } from 'react';

type FoodVisualKey =
  | 'rice_dish'
  | 'rice'
  | 'chicken'
  | 'egg'
  | 'fish'
  | 'shrimp'
  | 'meat'
  | 'tofu'
  | 'noodle'
  | 'soup'
  | 'salad'
  | 'oats'
  | 'bread'
  | 'dairy'
  | 'banana'
  | 'apple'
  | 'avocado'
  | 'nuts'
  | 'coffee'
  | 'oil'
  | 'generic';

interface VisualSpec {
  key: FoodVisualKey;
  bg: string;
  label: string;
}

function detectFoodVisual(name: string, category?: string): VisualSpec {
  const n = name.toLowerCase();

  if (n.includes('กะเพรา') || n.includes('kra pao')) return { key: 'rice_dish', bg: '#F0FDF4', label: 'ข้าวผัด/กะเพรา' };
  if (n.includes('ข้าวมันไก่') || n.includes('หมูแดง') || n.includes('chicken rice')) return { key: 'rice_dish', bg: '#FEF9C3', label: 'ข้าวหน้า' };
  if (n.includes('ก๋วยเตี๋ยว') || n.includes('noodle') || n.includes('ผัดไทย') || n.includes('pad thai')) return { key: 'noodle', bg: '#FFF7ED', label: 'เส้น' };
  if (n.includes('ต้มยำ') || n.includes('tom yum') || n.includes('โจ๊ก') || n.includes('congee') || n.includes('ซุป') || n.includes('soup')) return { key: 'soup', bg: '#FEF2F2', label: 'ซุป/โจ๊ก' };
  if (n.includes('สลัด') || n.includes('salad') || n.includes('ส้มตำ') || n.includes('ลาบ') || n.includes('ผัก')) return { key: 'salad', bg: '#ECFDF5', label: 'สลัด/ยำ' };
  if (n.includes('แซลมอน') || n.includes('salmon') || n.includes('ปลา') || n.includes('ทูน่า') || n.includes('tuna') || n.includes('fish')) return { key: 'fish', bg: '#FFF1F2', label: 'ปลา' };
  if (n.includes('กุ้ง') || n.includes('shrimp')) return { key: 'shrimp', bg: '#FFF7ED', label: 'กุ้ง' };
  if (n.includes('ไข่') || n.includes('egg')) return { key: 'egg', bg: '#FEFCE8', label: 'ไข่' };
  if (n.includes('อกไก่') || n.includes('สะโพกไก่') || n.includes('ไก่') || n.includes('chicken')) return { key: 'chicken', bg: '#FFF7ED', label: 'ไก่' };
  if (n.includes('เนื้อ') || n.includes('beef') || n.includes('หมู') || n.includes('pork')) return { key: 'meat', bg: '#FEF2F2', label: 'เนื้อสัตว์' };
  if (n.includes('เต้าหู้') || n.includes('tofu')) return { key: 'tofu', bg: '#F8FAFC', label: 'เต้าหู้' };
  if (n.includes('ข้าวโอ๊ต') || n.includes('oat')) return { key: 'oats', bg: '#FEF9C3', label: 'โอ๊ต' };
  if (n.includes('ขนมปัง') || n.includes('bread')) return { key: 'bread', bg: '#FEF3C7', label: 'ขนมปัง' };
  if (n.includes('อเมริกาโน่') || n.includes('กาแฟ') || n.includes('coffee')) return { key: 'coffee', bg: '#F5F5F4', label: 'เครื่องดื่ม' };
  if (n.includes('โยเกิร์ต') || n.includes('yogurt') || n.includes('นม') || n.includes('milk') || n.includes('เวย์') || n.includes('whey')) return { key: 'dairy', bg: '#F0F9FF', label: 'นม/โปรตีน' };
  if (n.includes('กล้วย') || n.includes('banana')) return { key: 'banana', bg: '#FEFCE8', label: 'กล้วย' };
  if (n.includes('แอปเปิ้ล') || n.includes('apple')) return { key: 'apple', bg: '#FEF2F2', label: 'แอปเปิ้ล' };
  if (n.includes('อะโวคาโด') || n.includes('avocado')) return { key: 'avocado', bg: '#F0FDF4', label: 'อะโวคาโด' };
  if (n.includes('อัลมอนด์') || n.includes('almond') || n.includes('ถั่ว') || n.includes('nut') || n.includes('เนยถั่ว')) return { key: 'nuts', bg: '#FEF3C7', label: 'ถั่ว' };
  if (n.includes('น้ำมัน') || n.includes('oil')) return { key: 'oil', bg: '#FEFCE8', label: 'น้ำมัน' };
  if (n.includes('มันเทศ') || n.includes('potato')) return { key: 'bread', bg: '#FFF7ED', label: 'มันเทศ' };
  if (n.includes('ข้าว') || n.includes('rice')) return { key: 'rice', bg: '#F8FAFC', label: 'ข้าว' };

  if (category === 'protein') return { key: 'chicken', bg: '#FFF7ED', label: 'โปรตีน' };
  if (category === 'carb') return { key: 'rice', bg: '#F8FAFC', label: 'คาร์บ' };
  if (category === 'dairy') return { key: 'dairy', bg: '#F0F9FF', label: 'นม/โปรตีน' };
  if (category === 'fruit') return { key: 'apple', bg: '#FEF2F2', label: 'ผลไม้' };
  if (category === 'fat') return { key: 'avocado', bg: '#F0FDF4', label: 'ไขมันดี' };
  if (category === 'thai_dish') return { key: 'rice_dish', bg: '#F0FDF4', label: 'จานเดียว' };

  return { key: 'generic', bg: '#F4F4F5', label: 'อาหาร' };
}

function FoodVector({ type }: { type: FoodVisualKey }) {
  const s = 'stroke="#3F3F46" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"';
  void s;
  switch (type) {
    case 'rice':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M16 32c0-9 7-15 16-15s16 6 16 15" fill="#FFFFFF" stroke="#3F3F46" strokeWidth="2" />
          <path d="M10 32h44c-2 13-9 20-22 20S12 45 10 32Z" fill="#0F766E" stroke="#134E4A" strokeWidth="2" />
          <path d="M24 23c1-1 2-1 3 0M34 21c1-1 2-1 3 0M29 27c1-1 2-1 3 0" stroke="#A1A1AA" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'rice_dish':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <ellipse cx="32" cy="36" rx="24" ry="15" fill="#FFFFFF" stroke="#3F3F46" strokeWidth="2" />
          <path d="M18 35c0-6 5-10 11-10s10 4 10 10c0 2-1 4-2 5H20c-1-1-2-3-2-5Z" fill="#F4F4F5" stroke="#71717A" strokeWidth="1.5" />
          <circle cx="41" cy="33" r="8" fill="#15803D" opacity="0.85" />
          <circle cx="38" cy="31" r="2.2" fill="#DC2626" />
          <circle cx="44" cy="35" r="2" fill="#92400E" />
        </svg>
      );
    case 'chicken':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M14 38c-2-10 7-19 19-19 11 0 18 7 18 15 0 9-9 14-21 14-9 0-14-3-16-10Z" fill="#F59E0B" stroke="#92400E" strokeWidth="2" />
          <path d="M23 28l16 8M20 35l16 8M29 23l13 7" stroke="#92400E" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
        </svg>
      );
    case 'egg':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M32 10c11 0 19 15 19 26 0 10-8 18-19 18S13 46 13 36c0-11 8-26 19-26Z" fill="#FFFFFF" stroke="#52525B" strokeWidth="2" />
          <circle cx="32" cy="37" r="9" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.8" />
        </svg>
      );
    case 'fish':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M12 32c6-11 18-15 30-10l10-7v34l-10-7c-12 5-24 1-30-10Z" fill="#FB7185" stroke="#9F1239" strokeWidth="2" />
          <circle cx="22" cy="29" r="2" fill="#18181B" />
          <path d="M29 24c2 5 2 11 0 16M35 23c2 6 2 12 0 18" stroke="#FFE4E6" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'shrimp':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M44 18c-12-2-22 6-22 16 0 9 7 15 16 14 5-1 8-4 8-8s-3-6-7-6c-4 0-7 2-7 5" fill="none" stroke="#EA580C" strokeWidth="10" strokeLinecap="round" />
          <circle cx="44" cy="18" r="2" fill="#18181B" />
        </svg>
      );
    case 'meat':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M14 34c0-10 8-17 20-17 11 0 17 6 17 14 0 10-8 17-19 17-11 0-18-5-18-14Z" fill="#B91C1C" stroke="#7F1D1D" strokeWidth="2" />
          <circle cx="27" cy="31" r="4.5" fill="#FEE2E2" stroke="#991B1B" strokeWidth="1.5" />
          <path d="M36 27c4 2 6 6 5 10" stroke="#FECACA" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'tofu':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <rect x="14" y="20" width="36" height="24" rx="4" fill="#FEFCE8" stroke="#A1A1AA" strokeWidth="2" />
          <path d="M26 20v24M38 20v24M14 32h36" stroke="#D4D4D8" strokeWidth="1.5" />
        </svg>
      );
    case 'noodle':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M12 31h40c-1 13-8 21-20 21S13 44 12 31Z" fill="#EA580C" stroke="#9A3412" strokeWidth="2" />
          <path d="M18 31c0-5 5-8 14-8s14 3 14 8" fill="none" stroke="#FACC15" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M21 26c4-3 18-3 22 0" fill="none" stroke="#EAB308" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M20 12l24 11M26 10l20 10" stroke="#52525B" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'soup':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M11 31h42c-2 13-9 21-21 21S13 44 11 31Z" fill="#DC2626" stroke="#991B1B" strokeWidth="2" />
          <ellipse cx="32" cy="31" rx="21" ry="4.5" fill="#FDE68A" stroke="#991B1B" strokeWidth="1.5" />
          <path d="M23 20c0-3 2-5 0-7M32 19c0-3 2-5 0-7M41 20c0-3 2-5 0-7" stroke="#A1A1AA" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'salad':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <circle cx="24" cy="28" r="8" fill="#22C55E" stroke="#166534" strokeWidth="1.5" />
          <circle cx="38" cy="27" r="9" fill="#16A34A" stroke="#166534" strokeWidth="1.5" />
          <circle cx="31" cy="25" r="5" fill="#EF4444" />
          <path d="M12 32h40c-2 13-9 20-20 20S14 45 12 32Z" fill="#FFFFFF" stroke="#3F3F46" strokeWidth="2" />
        </svg>
      );
    case 'oats':
    case 'bread':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M18 22c-5 0-8 4-8 8 0 3 2 5 4 6v14a3 3 0 0 0 3 3h30a3 3 0 0 0 3-3V36c2-1 4-3 4-6 0-4-3-8-8-8H18Z" fill="#D97706" stroke="#92400E" strokeWidth="2" />
          <path d="M20 27h24c2 0 3 2 3 4v16H17V31c0-2 1-4 3-4Z" fill="#FEF3C7" />
        </svg>
      );
    case 'dairy':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M22 14h20l3 8v28a3 3 0 0 1-3 3H22a3 3 0 0 1-3-3V22l3-8Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2" />
          <rect x="19" y="28" width="26" height="12" fill="#BAE6FD" />
          <path d="M22 14h20" stroke="#0369A1" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'coffee':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M16 24h26v16a10 10 0 0 1-10 10h-6a10 10 0 0 1-10-10V24Z" fill="#FFFFFF" stroke="#3F3F46" strokeWidth="2" />
          <path d="M42 28h5a5 5 0 0 1 0 10h-5" fill="none" stroke="#3F3F46" strokeWidth="2" />
          <rect x="19" y="27" width="20" height="8" rx="2" fill="#78350F" />
        </svg>
      );
    case 'banana':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M18 44c14 2 26-8 28-26 4 12-1 29-18 33-6 1-11-1-10-7Z" fill="#FACC15" stroke="#A16207" strokeWidth="2" />
        </svg>
      );
    case 'apple':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M32 20c-8-4-17 3-17 15 0 10 7 18 14 18 2 0 3-1 3-1s1 1 3 1c7 0 14-8 14-18 0-12-9-19-17-15Z" fill="#EF4444" stroke="#991B1B" strokeWidth="2" />
          <path d="M32 20c0-5 2-8 5-9" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="38" cy="14" rx="5" ry="2.5" fill="#22C55E" transform="rotate(-20 38 14)" />
        </svg>
      );
    case 'avocado':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M32 10c8 0 16 14 16 26 0 11-7 18-16 18s-16-7-16-18c0-12 8-26 16-26Z" fill="#84CC16" stroke="#3F6212" strokeWidth="2" />
          <circle cx="32" cy="39" r="7" fill="#78350F" />
        </svg>
      );
    case 'nuts':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <ellipse cx="26" cy="34" rx="9" ry="13" fill="#B45309" stroke="#78350F" strokeWidth="2" transform="rotate(-18 26 34)" />
          <ellipse cx="39" cy="31" rx="8" ry="12" fill="#D97706" stroke="#78350F" strokeWidth="2" transform="rotate(20 39 31)" />
        </svg>
      );
    case 'oil':
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <path d="M27 12h10v7l8 12v19a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4V31l8-12v-7Z" fill="#FDE047" stroke="#A16207" strokeWidth="2" />
          <rect x="26" y="8" width="12" height="4" rx="1" fill="#78350F" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className="h-11 w-11">
          <circle cx="32" cy="34" r="19" fill="#FFFFFF" stroke="#52525B" strokeWidth="2" />
          <circle cx="32" cy="34" r="13" fill="#E4E4E7" />
        </svg>
      );
  }
}

function getLocalGeneratedFoodImage(name: string): string | null {
  const n = name.toLowerCase();
  if (n.includes('กะเพรา') || n.includes('kra pao')) return '/foods/pad_kra_pao.jpg';
  if (n.includes('ข้าวมันไก่') || n.includes('chicken rice')) return '/foods/chicken_rice.jpg';
  if (n.includes('อกไก่') || n.includes('grilled chicken')) return '/foods/grilled_chicken.jpg';
  if (n.includes('ไข่ต้ม') || n.includes('boiled egg')) return '/foods/boiled_egg.jpg';
  if (n.includes('แซลมอน') || n.includes('salmon')) return '/foods/grilled_salmon.jpg';
  if (n.includes('ส้มตำ') || n.includes('som tum')) return '/foods/som_tum.jpg';
  return null;
}

interface FoodThumbnailProps {
  name: string;
  category?: string;
  imageUrl?: string | null;
  className?: string;
}

/**
 * 3-tier Hybrid food thumbnail:
 * 1. Real product photo from Open Food Facts (`imageUrl`)
 * 2. Local studio-generated dish photos (`/foods/*.png`)
 * 3. Deterministic flat-vector SVG fallback (instant, never broken, always accurate)
 */
export function FoodThumbnail({
  name,
  category,
  imageUrl,
  className = 'h-16 w-16',
}: FoodThumbnailProps) {
  const [imgError, setImgError] = useState(false);
  const visual = detectFoodVisual(name, category);
  const photoSrc = !imgError ? imageUrl || getLocalGeneratedFoodImage(name) : null;

  if (photoSrc) {
    return (
      <img
        src={photoSrc}
        alt={name}
        loading="lazy"
        onError={() => setImgError(true)}
        className={`${className} shrink-0 rounded-lg border border-zinc-200/80 bg-[#F6F7F8] object-cover`}
      />
    );
  }

  return (
    <div
      style={{ backgroundColor: visual.bg }}
      className={`${className} flex shrink-0 flex-col items-center justify-center rounded-lg border border-zinc-200/80 p-1.5`}
      aria-label={visual.label}
    >
      <FoodVector type={visual.key} />
    </div>
  );
}

import type { ActivityLevel, EquipmentLevel } from '@healthy/shared-types';

export const EQUIPMENT_OPTIONS: Array<{ value: EquipmentLevel; label: string; short: string }> = [
  { value: 'full_gym', label: 'ยิมเต็มรูปแบบ (Full Gym)', short: 'Full Gym' },
  {
    value: 'commercial_basic',
    label: 'ฟิตเนสคอนโด / เครื่องพื้นฐาน (Basic Gym)',
    short: 'Basic Gym',
  },
  { value: 'dumbbell_home', label: 'ดัมเบลที่บ้าน (Dumbbell Home)', short: 'Dumbbell' },
  {
    value: 'barbell_home',
    label: 'บาร์เบลและม้านั่งที่บ้าน (Barbell / Rack)',
    short: 'Barbell Home',
  },
  { value: 'kettlebell', label: 'เคตเทิลเบล (Kettlebell)', short: 'Kettlebell' },
  { value: 'resistance_bands', label: 'ยางยืดแรงต้าน (Resistance Bands)', short: 'Bands' },
  {
    value: 'cardio_only',
    label: 'อุปกรณ์คาร์ดิโอ (ลู่วิ่ง / จักรยาน / กระโดดเชือก)',
    short: 'Cardio Only',
  },
  { value: 'bodyweight', label: 'บอดี้เวท ไม่ใช้อุปกรณ์ (Bodyweight)', short: 'Bodyweight' },
];

export const ACTIVITY_OPTIONS: Array<{ value: ActivityLevel; title: string; desc: string }> = [
  {
    value: 'sedentary',
    title: 'นั่งทำงานเป็นหลัก (Sedentary)',
    desc: 'ออกกำลังกายน้อยมากหรือไม่ค่อยได้ออก (< 4,000 ก้าว/วัน)',
  },
  {
    value: 'desk_walk',
    title: 'ทำงานออฟฟิศ แต่เดินเยอะ (Desk + Walk)',
    desc: 'นั่งโต๊ะเป็นหลักแต่เดินประจำ 6,000–8,000 ก้าว/วัน',
  },
  {
    value: 'light',
    title: 'ขยับตัวเล็กน้อย (Light)',
    desc: 'ออกกำลังกายเบา ๆ 1–3 วัน/สัปดาห์',
  },
  {
    value: 'moderate',
    title: 'ปานกลาง (Moderate)',
    desc: 'ออกกำลังกายสม่ำเสมอ 3–5 วัน/สัปดาห์',
  },
  {
    value: 'active',
    title: 'แอคทีฟมาก (Active)',
    desc: 'ฝึกหนัก 6–7 วัน/สัปดาห์ หรืองานที่เดิน/ยืนตลอดวัน',
  },
  {
    value: 'very_active',
    title: 'นักกีฬา / ใช้แรงงานหนักมาก (Very Active)',
    desc: 'ฝึกวันละ 2 รอบ หรือทำงานใช้แรงกายหนักตลอดทั้งวัน',
  },
];

export const EQUIPMENT_LABEL_MAP: Record<EquipmentLevel, string> = Object.fromEntries(
  EQUIPMENT_OPTIONS.map((opt) => [opt.value, opt.short]),
) as Record<EquipmentLevel, string>;

'use client';

import { useState } from 'react';

interface ReferenceItem {
  title: string;
  formula?: string;
  detail: string;
  url?: string;
  urlLabel?: string;
}

const REFERENCES_BY_TOPIC: Record<'energy' | 'workout' | 'nutrition', { heading: string; items: ReferenceItem[] }> = {
  energy: {
    heading: 'แหล่งอ้างอิงการคำนวณพลังงานและดัชนีมวลกาย',
    items: [
      {
        title: 'BMR — Mifflin-St Jeor Equation (1990)',
        formula: 'ชาย: 10W + 6.25H − 5A + 5 | หญิง: 10W + 6.25H − 5A − 161',
        detail: 'มาตรฐานทางโภชนาการและคลินิก ให้ความแม่นยำ ±10% ในผู้ใหญ่ประมาณ 80–85%',
        url: 'https://pubmed.ncbi.nlm.nih.gov/2305711/',
        urlLabel: 'PubMed: Mifflin et al. (1990)',
      },
      {
        title: 'BMI — WHO Asia-Pacific Criteria (2000)',
        detail: 'เกณฑ์สำหรับชาวเอเชีย: ผอม < 18.5 | สมส่วน 18.5–22.9 | ท้วม 23.0–24.9 | อ้วนระดับ 1 25.0–29.9 | อ้วนระดับ 2 ≥ 30.0',
        url: 'https://www.who.int/publications/i/item/9789290611080',
        urlLabel: 'WHO Western Pacific',
      },
      {
        title: 'TDEE — Activity Multipliers (FAO/WHO/UNU)',
        detail: 'คูณค่า BMR ด้วยระดับกิจกรรม 1.2–1.9 (เริ่มต้นแม่นยำ ~75–85% และปรับดีขึ้นเป็น 90%+ เมื่อบันทึกน้ำหนักต่อเนื่อง 2–3 สัปดาห์)',
      },
    ],
  },
  workout: {
    heading: 'แหล่งอ้างอิงท่าออกกำลังกายและการเผาผลาญแคลอรี',
    items: [
      {
        title: 'แคลอรีที่เผาผลาญ — Compendium of Physical Activities (MET)',
        formula: 'kcal = MET × น้ำหนักตัว (kg) × ระยะเวลาฝึก (ชม.)',
        detail: 'ค่า MET อ้างอิงจาก Ainsworth et al. (2011/2024) เช่น เวทเทรนนิ่ง 3.5–6.2, เดินชัน 6.0, จ็อกกิ้ง 7.5, กระโดดเชือก 9.0 (อาจคลาดเคลื่อน ±15–25% หากไม่วัดอัตราการเต้นหัวใจ)',
        url: 'https://pacompendium.com/',
        urlLabel: 'Compendium of Physical Activities',
      },
      {
        title: 'ฐานข้อมูลท่าออกกำลังกาย — wger Open Database',
        detail: 'รองรับการค้นหาท่าฝึกเพิ่มเติมจากคลังเปิด wger.de พร้อมคลังท่ามาตรฐานในระบบและช่วงน้ำหนักเริ่มต้นตามสัดส่วนน้ำหนักตัว',
        url: 'https://wger.de/en/software/features',
        urlLabel: 'wger.de Open Exercise DB',
      },
    ],
  },
  nutrition: {
    heading: 'แหล่งอ้างอิงข้อมูลอาหารและสารอาหาร (Hybrid)',
    items: [
      {
        title: 'USDA FoodData Central',
        detail: 'ฐานข้อมูลโภชนาการมาตรฐานจากกระทรวงเกษตรสหรัฐฯ สำหรับวัตถุดิบพื้นฐาน (อกไก่, ไข่, ข้าว, ผัก, ผลไม้, ถั่ว) เก็บค่ามาตรฐานต่อ 100 กรัม',
        url: 'https://fdc.nal.usda.gov/',
        urlLabel: 'USDA FoodData Central',
      },
      {
        title: 'Open Food Facts',
        detail: 'ฐานข้อมูลเปิดสำหรับอาหารสำเร็จรูป ขนม เครื่องดื่ม และรองรับการค้นหาด้วยบาร์โค้ด',
        url: 'https://world.openfoodfacts.org/',
        urlLabel: 'Open Food Facts',
      },
      {
        title: 'อาหารไทยจานเดียว (Thai FCD / INMU)',
        detail: 'ค่าอ้างอิงอาหารไทยยอดนิยมและปริมาณต่อหน่วยเสิร์ฟครัวเรือน (ทัพพี / ฟอง / จาน) เพื่อความสะดวกในการคำนวณจริง',
      },
      {
        title: 'สัดส่วน Macros และการปรับสมดุลมื้อที่เหลือ (Rebalance)',
        detail: 'โปรตีน 1.6–2.0 g/kg ตามเป้าหมาย, ไขมัน ~25–28% ของพลังงานรวม (ขั้นต่ำ 35g) และพลังงานที่เหลือเป็นคาร์โบไฮเดรต',
      },
    ],
  },
};

export function InfoReferenceButton({
  topic,
  label = 'ดูแหล่งอ้างอิง',
}: {
  topic: 'energy' | 'workout' | 'nutrition';
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const content = REFERENCES_BY_TOPIC[topic];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        title={label}
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-300 bg-white text-[11px] font-semibold italic text-zinc-500 transition hover:border-zinc-500 hover:text-zinc-900"
      >
        i
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-semibold text-zinc-950">{content.heading}</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
                aria-label="ปิด"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {content.items.map((item) => (
                <div
                  key={item.title}
                  className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs"
                >
                  <p className="font-semibold text-zinc-900">{item.title}</p>
                  {item.formula && (
                    <p className="mt-1 rounded bg-white px-2 py-1 font-mono text-[11px] text-teal-800 border border-zinc-200">
                      {item.formula}
                    </p>
                  )}
                  <p className="mt-1.5 leading-relaxed text-zinc-600">{item.detail}</p>
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-block font-medium text-teal-800 underline hover:text-teal-900"
                    >
                      {item.urlLabel ?? item.url}
                    </a>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <button type="button" onClick={() => setOpen(false)} className="btn-secondary text-xs">
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

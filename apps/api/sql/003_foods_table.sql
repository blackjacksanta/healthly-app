-- Hybrid Foods Reference Table (runs automatically via apps/api/src/lib/migrate.ts)
-- Stores normalized nutrition values per 100g plus default household serving sizes.

CREATE TABLE IF NOT EXISTS foods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_en TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  kcal_per_100g NUMERIC(7,2) NOT NULL,
  protein_per_100g NUMERIC(6,2) NOT NULL DEFAULT 0,
  carbs_per_100g NUMERIC(6,2) NOT NULL DEFAULT 0,
  fat_per_100g NUMERIC(6,2) NOT NULL DEFAULT 0,
  serving_label TEXT NOT NULL DEFAULT '100 กรัม',
  serving_grams NUMERIC(6,1) NOT NULL DEFAULT 100,
  source TEXT NOT NULL CHECK (source IN ('thai_ref', 'usda', 'openfoodfacts', 'custom')),
  external_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_foods_source_name ON foods (source, name);
CREATE INDEX IF NOT EXISTS idx_foods_name_lower ON foods (LOWER(name));

-- Seed practical Thai dishes & core staples (reference values: Thai FCD / INMU & USDA)
INSERT INTO foods (name, name_en, category, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g, serving_label, serving_grams, source)
VALUES
  -- Grains & Rice
  ('ข้าวสวย (ข้าวหอมมะลิ)', 'Cooked jasmine rice', 'carb', 130, 2.7, 28.0, 0.3, '1 ทัพพี', 65, 'thai_ref'),
  ('ข้าวกล้องหุงสุก', 'Cooked brown rice', 'carb', 111, 2.6, 23.0, 0.9, '1 ทัพพี', 65, 'usda'),
  ('ข้าวไรซ์เบอร์รี่หุงสุก', 'Cooked riceberry rice', 'carb', 118, 2.9, 24.5, 0.8, '1 ทัพพี', 65, 'thai_ref'),
  ('ข้าวโอ๊ต (แห้ง)', 'Rolled oats dry', 'carb', 389, 16.9, 66.3, 6.9, '1 ถ้วยตวง (40g)', 40, 'usda'),
  ('มันเทศนึ่ง/ต้ม', 'Boiled sweet potato', 'carb', 86, 1.6, 20.1, 0.1, '1 หัวกลาง', 130, 'usda'),
  ('ขนมปังโฮลวีต', 'Whole wheat bread', 'carb', 247, 13.0, 41.0, 3.4, '1 แผ่น', 30, 'usda'),
  ('เส้นก๋วยเตี๋ยวลวก (เส้นเล็ก)', 'Cooked rice noodles', 'carb', 109, 1.8, 24.0, 0.2, '1 ถ้วย', 120, 'thai_ref'),

  -- Protein Staples
  ('อกไก่ไม่หนัง (สุก/ย่าง)', 'Grilled chicken breast skinless', 'protein', 165, 31.0, 0.0, 3.6, '1 ชิ้นกลาง', 150, 'usda'),
  ('สะโพกไก่ไม่หนัง (สุก)', 'Cooked chicken thigh skinless', 'protein', 209, 26.0, 0.0, 10.9, '1 ชิ้น', 120, 'usda'),
  ('ไข่ต้ม (ทั้งฟอง)', 'Boiled whole egg', 'protein', 155, 12.6, 1.1, 10.6, '1 ฟอง', 50, 'usda'),
  ('ไข่ขาวต้ม', 'Boiled egg white', 'protein', 52, 10.9, 0.7, 0.2, '1 ฟอง', 33, 'usda'),
  ('ไข่ดาว', 'Fried egg', 'protein', 196, 13.6, 0.8, 15.0, '1 ฟอง', 50, 'usda'),
  ('ปลาแซลมอนย่าง', 'Grilled salmon', 'protein', 206, 22.1, 0.0, 12.4, '1 ชิ้น', 120, 'usda'),
  ('ปลาทูน่าในน้ำแร่', 'Canned tuna in water', 'protein', 116, 25.5, 0.0, 0.8, '1 กระป๋อง', 120, 'usda'),
  ('กุ้งลวก/สุก', 'Cooked shrimp', 'protein', 99, 24.0, 0.2, 0.3, '100 กรัม', 100, 'usda'),
  ('หมูสันใน (สุก)', 'Cooked pork tenderloin', 'protein', 143, 26.0, 0.0, 3.5, '100 กรัม', 100, 'usda'),
  ('เนื้อวัวสันในไม่ติดมัน (สุก)', 'Cooked lean beef tenderloin', 'protein', 182, 27.0, 0.0, 7.5, '100 กรัม', 100, 'usda'),
  ('เต้าหู้ขาวแข็ง', 'Firm tofu', 'protein', 144, 17.3, 2.8, 8.7, '1 แผ่น', 100, 'usda'),
  ('เวย์โปรตีนผง (Whey)', 'Whey protein powder', 'protein', 400, 80.0, 8.0, 5.0, '1 ช้อนตวง (Scoop)', 30, 'usda'),

  -- Dairy & Drinks
  ('นมจืด (ไขมันเต็ม)', 'Whole milk', 'dairy', 61, 3.2, 4.8, 3.3, '1 กล่อง', 200, 'usda'),
  ('นมจืดพร่องมันเนย', 'Low-fat milk 1%', 'dairy', 42, 3.4, 5.0, 1.0, '1 กล่อง', 200, 'usda'),
  ('กรีกโยเกิร์ต (รสธรรมชาติ)', 'Plain Greek yogurt', 'dairy', 73, 10.0, 3.9, 1.9, '1 ถ้วย', 150, 'usda'),
  ('นมถั่วเหลืองไม่หวาน', 'Unsweetened soy milk', 'dairy', 33, 2.9, 1.6, 1.6, '1 กล่อง', 200, 'usda'),

  -- Thai Dishes
  ('ข้าวกะเพราไก่ (ไม่รวมไข่ดาว)', 'Pad Kra Pao Gai with rice', 'thai_dish', 168, 9.2, 20.5, 5.4, '1 จาน', 320, 'thai_ref'),
  ('ข้าวกะเพราไก่คลีน (อกไก่+ข้าวกล้อง)', 'Clean Pad Kra Pao chicken breast', 'thai_dish', 132, 13.5, 14.5, 2.1, '1 กล่อง', 300, 'thai_ref'),
  ('ข้าวมันไก่ต้ม', 'Hainanese chicken rice', 'thai_dish', 195, 8.5, 23.0, 7.6, '1 จาน', 300, 'thai_ref'),
  ('ข้าวหมูแดง', 'Barbecued pork over rice', 'thai_dish', 180, 9.0, 25.0, 4.8, '1 จาน', 300, 'thai_ref'),
  ('ก๋วยเตี๋ยวน้ำใสหมู', 'Clear pork noodle soup', 'thai_dish', 76, 4.5, 10.5, 1.8, '1 ชาม', 450, 'thai_ref'),
  ('ต้มยำกุ้งน้ำใส', 'Tom Yum Goong clear soup', 'thai_dish', 38, 4.8, 2.5, 0.9, '1 ถ้วย', 250, 'thai_ref'),
  ('ส้มตำไทย', 'Som Tum Thai papaya salad', 'thai_dish', 55, 1.8, 10.2, 0.8, '1 จาน', 200, 'thai_ref'),
  ('ลาบไก่ (อกไก่)', 'Larb Gai chicken salad', 'thai_dish', 112, 16.5, 4.2, 3.0, '1 จาน', 180, 'thai_ref'),
  ('โจ๊กหมูใส่ไข่', 'Pork congee with egg', 'thai_dish', 68, 3.8, 9.2, 1.7, '1 ชาม', 350, 'thai_ref'),
  ('ผัดไทยกุ้งสด', 'Pad Thai with shrimp', 'thai_dish', 175, 7.5, 22.0, 6.4, '1 จาน', 300, 'thai_ref'),
  ('สลัดอกไก่ย่าง', 'Grilled chicken salad', 'thai_dish', 98, 12.0, 6.5, 2.8, '1 จาน', 250, 'thai_ref'),

  -- Fruits & Healthy Fats
  ('กล้วยหอม', 'Banana', 'fruit', 89, 1.1, 22.8, 0.3, '1 ลูกกลาง', 118, 'usda'),
  ('แอปเปิ้ล', 'Apple', 'fruit', 52, 0.3, 13.8, 0.2, '1 ลูกกลาง', 182, 'usda'),
  ('อะโวคาโด', 'Avocado', 'fat', 160, 2.0, 8.5, 14.7, 'ครึ่งลูก', 75, 'usda'),
  ('อัลมอนด์อบ', 'Roasted almonds', 'fat', 579, 21.2, 21.6, 49.9, '1 กำมือ', 28, 'usda'),
  ('เนยถั่วธรรมชาติ', 'Natural peanut butter', 'fat', 588, 25.1, 20.0, 50.4, '1 ช้อนโต๊ะ', 16, 'usda'),
  ('น้ำมันมะกอก', 'Olive oil', 'fat', 884, 0.0, 0.0, 100.0, '1 ช้อนชา', 5, 'usda')
ON CONFLICT (source, name) DO NOTHING;

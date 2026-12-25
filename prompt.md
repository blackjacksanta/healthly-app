# Project Brief: Healthy APP (Monorepo — Web + iOS + Shared API)

คุณคือ Senior Full-Stack & Mobile Software Architect ช่วยวางโครงสร้างและพัฒนาโปรเจกต์ **Healthy APP** (แอปวางแผนตารางการออกกำลังกายและตารางอาหารแบบละเอียดและยืดหยุ่น) โดยยึดตามสเปกและข้อจำกัดด้านล่างอย่างเคร่งครัด

## 1. Architecture & Team Ownership
ใช้โครงสร้าง **Monorepo (npm/pnpm workspaces)** โดยมี Backend API กลางตัวเดียว:
- `apps/api` — **Shared Backend API** (Node.js + TypeScript + Fastify + `pg` **ห้ามใช้ ORM**)
- `apps/web` — **Web App (Tommy)** (Next.js App Router + TypeScript + Tailwind CSS, `output: 'standalone'`)
- `apps/mobile` — **Mobile App (Toby)** (Expo / React Native + Expo Router, เน้น **iOS เป็นหลัก**)
- `packages/shared-types` — TypeScript Interfaces และ API Contract กลางสำหรับทั้ง Web/Mobile/API
- `packages/health-engine` — Pure TypeScript functions (ไม่มี dependency กับ UI/DB) สำหรับคำนวณ BMI (เกณฑ์เอเชีย), BMR (Mifflin-St Jeor), TDEE, Macros (P/C/F), Rebalance แคลอรีมื้อที่เหลือ และ Weekly Adaptive Review

## 2. Database & Tech Constraints
- **Database:** PostgreSQL 16 (Self-hosted บน Dokploy ผ่าน Internal Docker Network ไม่เปิด Port 5432 ออกสาธารณะ)
- **No ORM:** ใช้ `pg` (`node-postgres`) Connection Pool (`src/lib/db.ts`) และเขียน Raw SQL แยกไว้ใน `apps/api/src/repositories/` เสมอ
- **SQL Security:** ห้ามต่อ String ลงใน SQL เด็ดขาด ต้องใช้ Parameterized Queries (`$1, $2, ...`) ทุกคำสั่ง
- **Migrations:** เก็บเป็นไฟล์ `.sql` เรียงลำดับใน `apps/api/sql/` (เริ่มจากไฟล์ `001_init_schema.sql` ที่แนบมา)

## 3. Core Product Features & Business Logic
1. **Single Account + Multiple Modes (Plan Profiles)**
   - 1 บัญชีผู้ใช้มี `user_base_profiles` ชุดเดียว (วันเกิด, เพศกำเนิด, ส่วนสูง, น้ำหนัก, ระดับกิจกรรม, อาการแพ้อาหาร, ข้อจำกัดการกิน, อาการบาดเจ็บ)
   - สร้างและสลับ `plan_modes` ได้หลายแบบ (เช่น Standard Gym, Busy Week, Travel) พร้อมฟังก์ชัน Duplicate โหมด, Pin บน Dashboard, และตั้ง `schedule_days`
   - `daily_logs` ต้องผูกกับ `user_id` เพื่อให้กราฟน้ำหนักและแนวโน้ม TDEE ต่อเนื่องกันแม้จะสลับ Mode ไปมา
2. **Auth & Lazy Login (Web + iOS App Store Compliant)**
   - รองรับ **Guest / Anonymous Session** เพื่อให้ผู้ใช้กรอก Onboarding และเห็นแผนตัวอย่างก่อนค่อยผูกบัญชี
   - รองรับ **Google Sign-In** (Web & iOS) และ **Sign in with Apple** (จำเป็นสำหรับกฎ iOS App Store Guideline 4.8)
   - API ออก **Access Token (JWT) + Refresh Token** (`Authorization: Bearer <token>`): ฝั่ง Web เก็บใน `HttpOnly` Cookie, ฝั่ง iOS เก็บใน `expo-secure-store` (Keychain)
3. **PDPA & App Store Compliance**
   - บันทึกความยินยอมในตาราง `user_consents` (รองรับ `policy_version` และ `consent_type`)
   - มี Endpoint `GET /api/user/export` (Export ข้อมูลส่วนตัว) และ `DELETE /api/user/account` (ลบบัญชีและ Cascade ข้อมูลทั้งหมดจากในแอปได้ทันที)
4. **Daily Flexibility & Feedback Loop**
   - สลับเมนูอาหาร (Swap) และคำนวณแคลอรี/มาโครมื้อที่เหลือใหม่เมื่อกินนอกแผน (Rebalance)
   - เลื่อนวันซ้อม, ลดเวลา/จำนวนเซตวันเร่งด่วน, และสลับท่าออกกำลังกาย
   - Daily Check-in และ Weekly Review จากค่าเฉลี่ยน้ำหนัก 7 วัน + Adherence Score

## 4. Deployment Target (GitHub → Dokploy)
- สร้าง `Dockerfile` (Multi-stage) สำหรับ `apps/api` และ `apps/web` (Next.js standalone)
- เพิ่ม Endpoint `GET /api/health` คืนค่า `200 OK` สำหรับ Healthcheck ของ Dokploy
- สร้าง `.env.example` และ `.dockerignore` (ห้าม commit `.env` จริง)

## 5. สิ่งที่ต้องการให้ทำตามลำดับ (Deliverables)
กรุณาเริ่มดำเนินการทีละขั้นตอนและสรุปโครงสร้างก่อนเขียนไฟล์จริง:
1. สร้างโครงสร้าง Monorepo (`package.json`, `tsconfig.base.json`, `.gitignore`, `.env.example`, `.dockerignore`)
2. สร้าง `packages/shared-types` และ `packages/health-engine` (พร้อม Unit Test สูตรคำนวณ)
3. สร้าง `apps/api` (Fastify + `db.ts` + Repositories + Routes หลัก + `/api/health` + `Dockerfile`) โดยอ้างอิงจาก `001_init_schema.sql`
4. สร้างโครงเริ่มต้น `apps/web` (Tommy) และ `apps/mobile` (Toby) ที่เชื่อมต่อกับ `apps/api` และ `packages/shared-types` ได้จริง



จากโครงสร้างที่คุณสร้างไว้ ช่วยตรวจสอบและทำให้ส่วน Core ทำงานได้สมบูรณ์ก่อนเริ่มพัฒนา UI:
1. ตรวจสอบว่า `packages/health-engine` มี Unit Test ครอบคลุมทุกสูตร (BMI เกณฑ์เอเชีย, BMR, TDEE, Macros, Rebalance แคลอรี และ Weekly Review) แล้วรัน Test ให้ผ่านทั้งหมด
2. ตรวจสอบ `apps/api` ให้มีครบทั้ง:
   - Auth Endpoints (`/api/auth/guest`, `/api/auth/sso`, `/api/auth/refresh`, `/api/auth/logout`)
   - Profile & Modes (`/api/profile/base`, `/api/modes`, `/api/modes/:id/duplicate`, `/api/modes/:id/activate`)
   - Daily Logs & PDPA (`/api/dashboard`, `/api/logs/meal/rebalance`, `/api/consent`, `/api/user/export`, `/api/user/account`)
3. ยืนยันว่าทุกคำสั่ง SQL ใน `apps/api/src/repositories/` ใช้ Parameterized Query (`$1, $2`) เท่านั้น ไม่มี ORM และไม่ต่อ String
4. รัน `npm run build` / TypeScript typecheck ทั้ง `packages/*` และ `apps/api` พร้อมสรุปปัญหาที่เจอและแก้ไขให้เรียบร้อย


ต่อไปช่วยพัฒนา `apps/web` (Next.js App Router + Tailwind CSS) ให้เชื่อมต่อกับ `apps/api` และ `packages/shared-types` แบบใช้งานได้จริง โดยเน้นความสะอาดและ Responsive:
1. **Onboarding Flow (5 ขั้นตอน):** เก็บข้อมูลร่างกายพื้นฐาน (อายุ/วันเกิด, เพศ, ส่วนสูง, น้ำหนัก), เป้าหมาย, ไลฟ์สไตล์, ข้อจำกัดการกิน/บาดเจ็บ และ Consent PDPA โดยเริ่มด้วย Guest Session ก่อนแล้วแสดงผล BMI/TDEE ทันที
2. **Lazy Login Banner / Modal:** ปุ่มผูกบัญชี Google Sign-In เพื่อบันทึกแผนถาวร
3. **Dashboard & Quick Mode Switcher:** แสดงแคลอรีคงเหลือ, Macros (P/C/F), คิวออกกำลังกายวันนี้ และปุ่มสลับ Mode (Standard / Busy Week / Travel) ด้านบนสุด พร้อมถามยืนยันว่าจะเริ่มใช้ "วันนี้" หรือ "วันจันทร์หน้า"
4. **Mode Management Page:** สร้าง, แก้ไข, Duplicate และปักหมุด (Pin) Mode
5. **Settings & PDPA Page:** แก้ไข Base Profile, ปุ่ม Export ข้อมูล (JSON/CSV) และปุ่มลบบัญชีถาวร


ต่อไปช่วยพัฒนา `apps/mobile` (Expo / React Native + Expo Router สำหรับ iOS เป็นหลัก) ให้เชื่อมต่อกับ `apps/api` และ `packages/shared-types`:
1. **Auth & Secure Storage:** ทำหน้า Login ที่รองรับทั้ง **Google Sign-In** และ **Sign in with Apple** (ตามกฎ App Store Guideline 4.8) เก็บ Access/Refresh Token ใน `expo-secure-store` และรองรับ Auto-refresh token
2. **Tab Navigation หลัก:** Home (Dashboard + Quick Mode Switcher), Workout (ตารางซ้อม + ตัวจับเวลาพักเซต Workout Timer), Nutrition (บันทึกมื้ออาหาร + ปุ่ม Swap/Rebalance), Progress (กราฟน้ำหนักเฉลี่ย 7 วัน) และ Profile (ตั้งค่า + PDPA + ปุ่มลบบัญชีในแอป)
3. **iOS Readiness:** ตรวจสอบการตั้งค่าใน `app.json` ทั้ง Bundle ID, `NSCameraUsageDescription` (เผื่อสแกนอาหาร), และสิทธิ์ HealthKit ในอนาคต


ช่วยเตรียมโปรเจกต์ให้พร้อมสำหรับ Push ขึ้น GitHub และ Deploy บน Dokploy:
1. ตรวจสอบ `Dockerfile` ของทั้ง `apps/api` และ `apps/web` ให้เป็น Multi-stage build และรองรับ Next.js `output: 'standalone'`
2. สร้าง `docker-compose.local.yml` สำหรับรันทดสอบ PostgreSQL 16 + `apps/api` + `apps/web` ในเครื่อง Local พร้อมสคริปต์รัน `001_init_schema.sql`
3. เขียนไฟล์ `DEPLOYMENT.md` สรุปลำดับขั้นตอนการตั้งค่า PostgreSQL (Internal Network), Environment Variables, Google OAuth Redirect URI และ Auto-deploy จาก GitHub บน Dokploy
# Deployment Guide: Healthy APP (GitHub → Dokploy)

คู่มือการทดสอบในเครื่อง Local และการ Deploy โปรเจกต์ **Healthy APP** (PostgreSQL 16 + `apps/api` + `apps/web`) ขึ้น **Dokploy** โดยไม่เปิด Port 5432 ออกสาธารณะ

---

## 1. ทดสอบในเครื่อง Local ด้วย Docker Compose

```bash
# 1. Start PostgreSQL 16 + API + Web (รัน 001_init_schema.sql อัตโนมัติครั้งแรก)
docker compose -f docker-compose.local.yml up --build -d

# 2. ตรวจสอบ Healthcheck ของ API
curl http://localhost:4000/api/health
# คาดหวัง: {"status":"ok","database":"connected","timestamp":"..."}

# 3. เปิดหน้าเว็บ
open http://localhost:3000

# 4. หยุดและล้าง volume (ถ้าต้องการเริ่ม DB ใหม่)
docker compose -f docker-compose.local.yml down -v
```

> สำหรับการรัน migration ซ้ำด้วยมือกับ DB ที่เปิดอยู่:
> ```bash
> psql "postgresql://postgres:local_dev_password@127.0.0.1:5432/healthy_app" \
>   -f apps/api/sql/001_init_schema.sql
> ```

---

## 2. ตั้งค่า PostgreSQL 16 บน Dokploy (Internal Network)

1. ใน Dokploy สร้าง **Database → PostgreSQL** (เวอร์ชัน `16`)
   - ตั้งชื่อ Service เช่น `healthy-db`
   - ตั้งค่า `POSTGRES_DB=healthy_app`, `POSTGRES_USER=postgres` และรหัสผ่านที่ปลอดภัย
2. **ห้ามเปิด External Port `5432` ออกอินเทอร์เน็ต** — ให้เชื่อมต่อผ่าน Internal Docker Network ของ Dokploy เท่านั้น
3. คัดลอก **Internal Connection String** จะได้รูปแบบประมาณ:
   ```env
   DATABASE_URL=postgresql://postgres:<PASSWORD>@healthy-db:5432/healthy_app
   ```
4. รันไฟล์ migration เริ่มต้น `apps/api/sql/001_init_schema.sql` ผ่าน Dokploy Terminal ของ container `healthy-db`:
   ```bash
   psql -U postgres -d healthy_app < 001_init_schema.sql
   ```
   (หรือรันผ่าน SSH tunnel / Dokploy DB query console)

---

## 3. ตั้งค่า `apps/api` บน Dokploy (Auto-deploy จาก GitHub)

1. สร้าง **Application** ใหม่ → เลือก Source เป็น **GitHub Repository** (`main` branch)
2. **Build Type:** `Dockerfile`
   - **Docker Context Path:** `.` *(สำคัญ: ต้องเป็น root ของ monorepo)*
   - **Dockerfile Path:** `apps/api/Dockerfile`
3. **Domain:** ผูกโดเมน เช่น `https://api.yourdomain.com` ชี้ไปที่ **Container Port `4000`** (เปิด HTTPS)
4. **Healthcheck:** `GET /api/health` (Port `4000`, คาดหวัง `200 OK`)
5. **Environment Variables:**
   ```env
   NODE_ENV=production
   API_PORT=4000
   DATABASE_URL=postgresql://postgres:<PASSWORD>@healthy-db:5432/healthy_app
   JWT_ACCESS_SECRET=<random-64-chars>
   JWT_REFRESH_SECRET=<random-64-chars-different>
   CORS_ORIGINS=https://app.yourdomain.com
   GOOGLE_CLIENT_ID_WEB=<xxx>.apps.googleusercontent.com
   GOOGLE_CLIENT_ID_IOS=<xxx>.apps.googleusercontent.com
   APPLE_BUNDLE_ID=com.yourdomain.healthyapp
   ```
   *(สร้าง secret แบบสุ่มได้ด้วย `openssl rand -hex 32`)*
6. เปิด **Auto Deploy** เพื่อให้ Dokploy build & deploy อัตโนมัติเมื่อ push เข้า `main`

---

## 4. ตั้งค่า `apps/web` บน Dokploy (Next.js Standalone)

1. สร้าง **Application** ใหม่ → เลือก GitHub Repository เดียวกัน (`main` branch)
2. **Build Type:** `Dockerfile`
   - **Docker Context Path:** `.` *(root ของ monorepo)*
   - **Dockerfile Path:** `apps/web/Dockerfile`
3. **Domain:** ผูกโดเมน เช่น `https://app.yourdomain.com` ชี้ไปที่ **Container Port `3000`** (เปิด HTTPS)
4. **Build Arguments (`ARG` / Build-time env):**
   ```env
   NEXT_PUBLIC_API_URL=https://api.yourdomain.com
   NEXT_PUBLIC_GOOGLE_CLIENT_ID=<xxx>.apps.googleusercontent.com
   ```
   > `NEXT_PUBLIC_*` จะถูกฝังตอน `next build` ดังนั้นหากเปลี่ยนค่า ต้องสั่ง Rebuild ใหม่
5. เปิด **Auto Deploy** จาก GitHub

---

## 5. ตั้งค่า Google OAuth & Sign in with Apple

### Google Cloud Console (OAuth 2.0 Client IDs)
- **Web Application Client ID:**
  - **Authorized JavaScript origins:**
    - `http://localhost:3000` (สำหรับ dev)
    - `https://app.yourdomain.com` (สำหรับ production)
  - **Authorized redirect URIs:**
    - `http://localhost:3000`
    - `https://app.yourdomain.com`
  - นำ Client ID ไปใส่ทั้ง `GOOGLE_CLIENT_ID_WEB` (API) และ `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (Web)
- **iOS Client ID:**
  - กำหนด Bundle ID ให้ตรงกับ `apps/mobile/app.json` (`com.yourdomain.healthyapp`)
  - นำ Client ID ไปใส่ที่ `GOOGLE_CLIENT_ID_IOS` (API)

### Apple Developer Portal (Sign in with Apple)
- เปิดความสามารถ **Sign in with Apple** บน App ID (`com.yourdomain.healthyapp`)
- ตั้งค่า `APPLE_BUNDLE_ID=com.yourdomain.healthyapp` ใน `apps/api`
- ฝั่ง Mobile (`apps/mobile/app.json`) ตั้งค่า `ios.usesAppleSignIn: true` เรียบร้อยแล้ว

---

## 6. Checklist ก่อน Push ขึ้น GitHub

- [ ] ไม่มีไฟล์ `.env` จริงติดไปใน git (ตรวจด้วย `git status`)
- [ ] ใช้ `JWT_ACCESS_SECRET` และ `JWT_REFRESH_SECRET` คนละค่า และยาวอย่างน้อย 32–64 ตัวอักษร
- [ ] `CORS_ORIGINS` ระบุโดเมนจริงของ `apps/web` (ห้ามใช้ `*` เมื่อเปิด `credentials: true`)
- [ ] ยืนยันว่า Port `5432` ของ PostgreSQL ไม่ถูกเปิดออกสาธารณะบน Dokploy
- [ ] ทดสอบ `GET https://api.yourdomain.com/api/health` ได้ `{"status":"ok","database":"connected"}`

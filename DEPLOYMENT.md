# Deployment Guide: Healthy APP (ฉบับง่าย — Dokploy Compose)

ปรับให้ Deploy ทั้งระบบ (**PostgreSQL 16 + API + Web**) เหลือแค่ **1 Service เดียวบน Dokploy** และ **รัน SQL migration อัตโนมัติตอน API เริ่มทำงาน** (ไม่ต้องเข้า Terminal ไปรัน `psql` เอง และไม่ต้องหา hostname DB เองอีกต่อไป)

---

## วิธีที่แนะนำ: Deploy ก้อนเดียวด้วย `docker-compose.dokploy.yml`

1. ใน Dokploy เข้า Project ของคุณ → กด **Create Service → Compose**
2. **แท็บ General → Provider → เลือก `Git`:**
   - **Repository URL:** `https://github.com/blackjacksanta/healthly-app.git`
   - **Branch:** `main`
   - **Compose Path:** `docker-compose.dokploy.yml`
   - กด **Save**
3. **แท็บ Environment:** วางแค่ **6 บรรทัดนี้** (แก้รหัสผ่านและโดเมนของคุณ):
   ```env
   POSTGRES_PASSWORD=ตั้งรหัสผ่านตัวอักษรกับตัวเลขล้วน
   JWT_ACCESS_SECRET=สุ่มตัวอักษรยาวอย่างน้อย32ตัวชุดที่1
   JWT_REFRESH_SECRET=สุ่มตัวอักษรยาวอย่างน้อย32ตัวชุดที่2
   CORS_ORIGINS=https://app.yourdomain.com
   NEXT_PUBLIC_API_URL=https://api.yourdomain.com
   ```
   *(ค่า `GOOGLE_CLIENT_ID_*` และ `APPLE_BUNDLE_ID` ยังไม่ต้องใส่ก็ได้ จนกว่าจะเปิดล็อกอิน Google/Apple)*
4. **แท็บ Domains:** เพิ่ม 2 โดเมน
   - โดเมน API (เช่น `api.yourdomain.com`) → **Service:** `healthy-api` · **Container Port:** `4000` · เปิด **HTTPS**
   - โดเมน Web (เช่น `app.yourdomain.com`) → **Service:** `healthy-web` · **Container Port:** `3000` · เปิด **HTTPS**
5. กด **Deploy** ครั้งเดียวจบ!
   - `healthy-db` จะเริ่มก่อน (ไม่เปิด Port `5432` ออกสาธารณะ)
   - `healthy-api` จะรัน `apps/api/sql/001_init_schema.sql` ให้อัตโนมัติ แล้วพิมพ์ Log ชัดเจนในแท็บ **Logs**
   - `healthy-web` จะเริ่มหลัง API Healthcheck ผ่าน

### ตรวจสอบหลัง Deploy
- เปิด `https://api.yourdomain.com/api/health` → ต้องขึ้น `{"status":"ok","database":"connected"}`
- เปิด `https://app.yourdomain.com/onboarding` → ลองกรอก 5 ขั้นตอนได้เลย

---

## ทดสอบในเครื่อง Local (Docker Compose)

```bash
docker compose -f docker-compose.local.yml up --build -d
curl http://localhost:4000/api/health
# เปิด http://localhost:3000
```

---

## ตั้งค่า Google OAuth & Sign in with Apple (ทำทีหลังได้)

- **Google Cloud Console:** https://console.cloud.google.com/ → APIs & Services → Credentials → OAuth client ID (`Web application`)
  - Authorized JavaScript origins: `https://app.yourdomain.com` (และ `http://localhost:3000`)
  - นำ Client ID ไปใส่ที่ `GOOGLE_CLIENT_ID_WEB` และ `NEXT_PUBLIC_GOOGLE_CLIENT_ID` แล้วกด Deploy ใหม่
- **Apple Developer Portal (สำหรับแอป iOS):**
  - เปิด **Sign in with Apple** บน App ID ที่ตรงกับ `apps/mobile/app.json` (`ios.bundleIdentifier`)
  - นำค่ามาใส่ที่ `APPLE_BUNDLE_ID`

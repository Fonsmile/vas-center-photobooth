# VAS CENTER™ Photo Booth (Cloudflare Pages Free + Google Drive + iPad Kiosk)

ระบบ Photo Booth สไตล์ **Soft Medical Neumorphism** สำหรับคลินิก **VAS Center (`Vascular & Interventional Specialty`)** รองรับการเปิดใช้งานบน **iPad แบบไร้เจ้าหน้าที่เฝ้าจุดถ่ายภาพ (Self-Service Kiosk)** โดยใช้ **Cloudflare Pages เวอร์ชันฟรี** ในการสร้าง **Instant QR Code (< 0.05 วินาที)** คู่กับการเก็บไฟล์ภาพนิ่ง **JPG (1200×1800 px)** และภาพเคลื่อนไหว **Live Motion 4-Cut GIF (560×840 px)** ถาวรบน **Google Drive**

---

## 1. ขั้นตอนตั้งค่า Google Drive (ใช้เวลา 1 นาที ฟรี 100%)

1. เปิด [https://script.google.com](https://script.google.com) ด้วยบัญชี Google Drive ของคลินิก
2. กด **New project** ลบโค้ดเดิมออก แล้วคัดลอกโค้ดทั้งหมดจากไฟล์ [`scripts/google-drive-bridge.gs`](./scripts/google-drive-bridge.gs) ไปวางและกดบันทึก
3. กดปุ่ม **Deploy** (มุมขวาบน) → **New deployment** → เลือกชนิด **Web app**:
   - **Execute as**: `Me` (บัญชี Google Drive ของคลินิก)
   - **Who has access**: `Anyone`
4. กด **Deploy** (อนุญาตสิทธิ์เข้าถึง Drive ครั้งเดียว) แล้วคัดลอก **Web App URL** (`https://script.google.com/macros/s/.../exec`) เก็บไว้

---

## 2. ขั้นตอนอัปขึ้น Cloudflare Pages (เวอร์ชันฟรี $0/เดือน)

### วิธีที่ A: เชื่อมผ่าน GitHub (แนะนำ — อัปเดตอัตโนมัติ)
1. เข้า [Cloudflare Dashboard](https://dash.cloudflare.com) → เมนู **Workers & Pages** → **Create** → แท็บ **Pages** → **Connect to Git**
2. เลือก Repository นี้ ตั้งค่า Build ดังนี้:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. ไปที่แท็บ **Settings** → **Environment variables** เพิ่มตัวแปร:
   - `GDRIVE_BRIDGE_URL` = *(วาง Web App URL จากข้อ 1)*
4. *(ทางเลือกเสริมเพื่อความเร็วสูงสุดระดับ < 15ms)* ในเมนู **Workers & Pages → KV** กดสร้าง Namespace ฟรีชื่อ `VAS_SESSIONS` แล้วผูกในโปรเจกต์ Pages ที่ **Settings → Bindings → Add → KV Namespace** ตั้งชื่อตัวแปรเป็น `VAS_SESSIONS`

### วิธีที่ B: อัปโหลดตรงด้วยคำสั่ง Wrangler CLI
```bash
npm install
npm run cf:deploy
```

---

## 3. วิธีเปิดโหมดตู้ Kiosk เต็มจอบน iPad (สำหรับตั้งในงานเปิดตัวโดยไม่มีคนเฝ้า)

1. เปิดลิงก์ `https://<ชื่อโปรเจกต์>.pages.dev` บน **Safari ของ iPad**
2. แตะปุ่ม **Share (แชร์)** บนแถบ Safari → เลือก **Add to Home Screen (เพิ่มไปยังหน้าจอโฮม)**
3. เปิดแอป **VAS Booth** จากหน้าจอโฮม (แถบ URL ของ Safari จะหายไปทั้งหมด กลายเป็นแอปเต็มจอ 100%)
4. กดอนุญาตกล้อง (**Allow Camera**) ครั้งแรก และสามารถเปิดโหมด **Guided Access (การเข้าถึงแบบชี้นำ: กดปุ่ม Power 3 ครั้ง)** ของ iPad เพื่อล็อกไม่ให้ผู้ร่วมงานกดออกจากหน้าแอปตลอดงาน

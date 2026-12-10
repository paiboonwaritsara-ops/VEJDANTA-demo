# เวชทันตะ | VEJDANTA · Demo v0.1

เว็บแอปทดลองธีมขาวฟ้า สำหรับ GitHub Pages เปิดบน Android / iPad / PC ได้โดยตรง ไม่ต้อง build และไม่ต้องติดตั้ง dependencies

## วิธีเปิดใช้งาน
- เปิด `index.html` ใน Chrome หรือ Safari หรือผ่าน GitHub Pages
- ในหน้าหลัก กดค้นหา หมวดหมู่ สารานุกรม หรือโปรไฟล์
- รายการโปรดและชื่อเรียกเฉพาะคลินิกเก็บไว้ใน `localStorage` ของเบราว์เซอร์
- หน้า Scan รับภาพและแสดงตัวอย่างภาพได้เท่านั้น **ยังไม่ใช่ AI Vision/OCR จริง**

## อัปโหลด GitHub Pages ผ่านมือถือ
1. สร้าง repository ใหม่ชื่อ `VEJDANTA-demo` (ตั้งเป็น Public ถ้าต้องการใช้ GitHub Pages แบบ Public)
2. ในหน้า repository กด Add file > Upload files และเลือก `index.html` กับ `README.md` (หรือสร้างไฟล์ `index.html` ที่ root แล้ววางโค้ด)
3. กด Commit changes ที่ branch `main`
4. ไปที่ Settings > Pages > Build and deployment > Source: Deploy from a branch, เลือก `main` และ `/(root)` แล้ว Save
5. หลัง deploy สำเร็จ เปิด URL ที่ GitHub แจ้งในหน้า Pages โดยปกติจะเป็น `https://USERNAME.github.io/VEJDANTA-demo/`

## ขอบเขต
- หมวดหลัก 16 หมวดตามแผนแม่บท
- รายการความรู้ตัวอย่าง 28 รายการ (ไม่ใช่ฐานข้อมูลยืนยันผู้ผลิต)
- ค้นชื่อไทย/อังกฤษ ชื่อคลินิก และหมวด
- รายการโปรด / เปลี่ยนชื่อ Userdemo / ส่งออก JSON
- โหมดกล้อง: เลือกรูปและดูรูปประกอบเท่านั้น

**การใช้งานทางคลินิก:** ข้อมูลในเดโมเพื่อการศึกษา ไม่ใช่คำสั่งทำหัตถการ ไม่ใช้แทน IFU หรือการตัดสินใจของทันตแพทย์

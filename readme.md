# LabLend

ระบบ Backend API สำหรับจัดการการยืมและคืนอุปกรณ์ (Equipment Borrowing Management System) พัฒนาด้วย Node.js, Express.js, TypeScript และ PostgreSQL

LabLend ช่วยจัดการข้อมูลผู้ใช้งาน อุปกรณ์ และรายการยืมคืน โดยมีระบบยืนยันตัวตนและกำหนดสิทธิ์ตามบทบาทของผู้ใช้งาน เพื่อควบคุมการเข้าถึง API และรักษาความถูกต้องของข้อมูลจำนวนอุปกรณ์

## Features

- **User Authentication:** สมัครสมาชิกและเข้าสู่ระบบด้วยอีเมลและรหัสผ่าน
- **JWT Authorization:** ใช้ JSON Web Token สำหรับยืนยันตัวตนผ่าน Bearer Token
- **Role-based Access Control:** แบ่งสิทธิ์ผู้ใช้งานเป็น `member` และ `admin`
- **Equipment Management:** แสดงรายการอุปกรณ์และเพิ่มอุปกรณ์ใหม่
- **Borrow Equipment:** บันทึกการยืมและปรับปรุงจำนวนอุปกรณ์ที่พร้อมให้ยืม
- **Return Equipment:** บันทึกการคืนและปรับปรุงจำนวนอุปกรณ์
- **Borrowing Rules:** จำกัดจำนวนรายการยืมที่ยังไม่คืนไม่เกิน 3 รายการต่อผู้ใช้
- **Due Date Validation:** กำหนดวันคืนหลังวันยืมและไม่เกิน 14 วัน
- **Database Transaction:** ใช้ Transaction เพื่อให้การบันทึกรายการยืมคืนและการปรับจำนวนอุปกรณ์สำเร็จหรือย้อนกลับไปพร้อมกัน
- **Concurrency Handling:** ใช้ Database Lock เพื่อป้องกันปัญหาการยืมอุปกรณ์พร้อมกันจนจำนวนคงเหลือผิดพลาด

## Technologies

| Technology | Purpose |
|---|---|
| Node.js | JavaScript Runtime |
| Express.js 5 | Backend Web Framework |
| TypeScript | Static Typing |
| PostgreSQL | Relational Database |
| node-postgres (`pg`) | Database Connection |
| JSON Web Token (`jsonwebtoken`) | Authentication |
| bcryptjs | Password Hashing |
| dotenv | Environment Variables |
| tsx | TypeScript Execution |
| Node.js `node:test` | Automated Testing |
| Node.js `fetch` | HTTP Requests ใน Automated Tests |

### เหตุผลในการเลือกใช้เทคโนโลยี

- **Node.js:** ใช้ JavaScript Runtime สำหรับพัฒนา Backend และรองรับการทำงานแบบ Asynchronous
- **Express.js:** มีโครงสร้างที่เรียบง่าย ยืดหยุ่น และเหมาะสำหรับการพัฒนา REST API โดยสามารถแยกส่วนการทำงานตาม Feature ได้
- **TypeScript:** ช่วยกำหนดชนิดข้อมูลและตรวจสอบข้อผิดพลาดระหว่างพัฒนา ทำให้ดูแลโค้ดได้ง่ายขึ้น
- **PostgreSQL:** เป็น Relational Database ที่รองรับ Foreign Key, Constraint และ Transaction ซึ่งจำเป็นต่อการรักษาความสัมพันธ์และความถูกต้องของข้อมูลการยืมคืน
- **node:test:** เป็น Test Runner ที่มีมาให้ใน Node.js จึงสามารถสร้าง Automated Tests ได้โดยไม่ต้องเพิ่ม Testing Framework ภายนอก

## Project Structure

```text
LabLend/
├── backend/
│   ├── db/
│   │   ├── migrate.ts
│   │   ├── schema.sql
│   │   └── seed.ts
│   ├── src/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   │   ├── login.ts
│   │   │   │   ├── register.ts
│   │   │   │   └── require-user.ts
│   │   │   ├── borrows.ts
│   │   │   └── equipment.ts
│   │   ├── app.ts
│   │   ├── db.ts
│   │   ├── http-error.ts
│   │   └── server.ts
│   ├── tests/
│   │   ├── auth.test.ts
│   │   ├── borrows.test.ts
│   │   ├── equipment.test.ts
│   │   ├── errors.test.ts
│   │   └── setup.ts
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.db.json
│   └── tsconfig.test.json
├── AI_DISCLOSURE.md
└── README.md
```

## Database Design

ระบบประกอบด้วยตารางหลัก 3 ตาราง ได้แก่

- `users` เก็บข้อมูลผู้ใช้งานและบทบาท
- `equipment` เก็บข้อมูลอุปกรณ์และจำนวนที่มี
- `borrow_records` เก็บประวัติการยืมและคืนอุปกรณ์

### Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ BORROW_RECORDS : makes
    EQUIPMENT ||--o{ BORROW_RECORDS : included_in

    USERS {
        BIGINT id PK
        VARCHAR email UK
        VARCHAR password_hash
        VARCHAR name
        VARCHAR role
        TIMESTAMPTZ created_at
    }

    EQUIPMENT {
        BIGINT id PK
        VARCHAR name
        VARCHAR category
        INTEGER total_qty
        INTEGER available_qty
        TIMESTAMPTZ created_at
    }

    BORROW_RECORDS {
        BIGINT id PK
        BIGINT user_id FK
        BIGINT equipment_id FK
        TIMESTAMPTZ borrowed_at
        DATE due_date
        TIMESTAMPTZ returned_at
        VARCHAR status
    }
```

### Database Constraints

- Primary Key ของทุกตารางใช้ `BIGINT GENERATED ALWAYS AS IDENTITY`
- `users.email` ต้องไม่ซ้ำกัน และจัดเก็บในรูปแบบตัวพิมพ์เล็กโดยไม่มีช่องว่างส่วนเกิน
- `users.role` กำหนดได้เฉพาะ `member` หรือ `admin`
- `equipment.total_qty` และ `equipment.available_qty` ต้องไม่ติดลบ
- `equipment.available_qty` ต้องไม่มากกว่า `total_qty`
- `borrow_records.status` กำหนดได้เฉพาะ `borrowed` หรือ `returned`
- รายการที่มีสถานะ `borrowed` ต้องมี `returned_at` เป็น `NULL`
- รายการที่มีสถานะ `returned` ต้องมี `returned_at` ระบุเวลาคืน
- `borrow_records.user_id` และ `borrow_records.equipment_id` อ้างอิง Primary Key ของตารางที่เกี่ยวข้อง โดยใช้ Foreign Key และ `ON DELETE RESTRICT`

## Installation

### 1. Clone Repository

```bash
git clone https://github.com/dewchat/6609700056-LabLend.git
cd 6609700056-LabLend/backend
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

สร้างไฟล์ `.env` จากไฟล์ตัวอย่าง

```bash
cp .env.example .env
```

จากนั้นกำหนดค่าภายในไฟล์ `.env`

```env
PORT=3000

DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=lablend_db
DB_USER=postgres
DB_PASSWORD=your_database_password

JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1h
```

| Variable | Description |
|---|---|
| `PORT` | Port สำหรับรัน API |
| `DB_HOST` | Host ของ PostgreSQL |
| `DB_PORT` | Port ของ PostgreSQL |
| `DB_NAME` | ชื่อฐานข้อมูล |
| `DB_USER` | ชื่อผู้ใช้ฐานข้อมูล |
| `DB_PASSWORD` | รหัสผ่านฐานข้อมูล |
| `JWT_SECRET` | Secret สำหรับลงลายเซ็น JWT |
| `JWT_EXPIRES_IN` | ระยะเวลาหมดอายุของ Token เช่น `1h` |

**หมายเหตุ:** ห้ามเผยแพร่ไฟล์ `.env` หรือ `JWT_SECRET` ใน Repository สาธารณะ ให้ใช้ `.env.example` เป็นไฟล์ตัวอย่างโดยไม่ใส่ค่าความลับจริง

### 4. Setup Database

ตรวจสอบให้แน่ใจว่า PostgreSQL ทำงานอยู่ และค่าการเชื่อมต่อใน `.env` ถูกต้อง จากนั้นรัน

```bash
npm run db:setup
```

คำสั่งนี้จะดำเนินการ 2 ขั้นตอน

1. `npm run migrate` สร้างฐานข้อมูลหากยังไม่มี และนำโครงสร้างตารางจาก `schema.sql` ไปใช้
2. `npm run seed` เพิ่มข้อมูลเริ่มต้นสำหรับบัญชีผู้ใช้และอุปกรณ์ โดยข้ามรายการที่มีอยู่แล้ว

### 5. Start Development Server

```bash
npm run dev
```

เมื่อเชื่อมต่อฐานข้อมูลสำเร็จ จะแสดงข้อความ

```text
PostgreSQL connected successfully
LabLend API is running on port 3000
```

API จะพร้อมใช้งานที่ `http://localhost:3000`

## Available Scripts

รันคำสั่งเหล่านี้จากโฟลเดอร์ `backend`

| Command | Description |
|---|---|
| `npm run dev` | เริ่ม Development Server ด้วย tsx watch |
| `npm run build` | Compile TypeScript |
| `npm start` | เริ่ม Server จากไฟล์ที่ Compile แล้ว |
| `npm run typecheck` | ตรวจสอบ TypeScript ทั้งส่วนหลัก ฐานข้อมูล และ Tests |
| `npm run migrate` | สร้างฐานข้อมูลและนำ Schema ไปใช้ |
| `npm run seed` | เพิ่มข้อมูลเริ่มต้น |
| `npm run db:setup` | รัน Migration และ Seed |
| `npm test` | รัน Automated Tests |

## API Endpoints

Base URL: `http://localhost:3000`

### Authentication

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/auth/register` | สมัครสมาชิก | Public |
| POST | `/api/auth/login` | เข้าสู่ระบบและรับ JWT | Public |

### Equipment

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/equipment` | แสดงรายการอุปกรณ์ | Authenticated |
| POST | `/api/equipment` | เพิ่มอุปกรณ์ | Admin |

การแสดงรายการอุปกรณ์รองรับ Query Parameters สำหรับกรองข้อมูล ได้แก่ `category` และ `available`

ตัวอย่าง:

```http
GET /api/equipment?available=true
```

### Borrowing

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/borrows` | ยืมอุปกรณ์ | Authenticated |
| PATCH | `/api/borrows/:id/return` | คืนอุปกรณ์ | Owner or Admin |

### ตัวอย่าง API Requests

**1. สมัครสมาชิก**

```http
POST /api/auth/register
Content-Type: application/json
```

```json
{
  "name": "Example Member",
  "email": "member@example.test",
  "password": "Member1234!"
}
```

การสมัครสำเร็จจะได้รับ HTTP `201 Created` พร้อมข้อมูลผู้ใช้ โดยไม่มีการส่ง `password_hash` กลับไปยัง Client

**2. เข้าสู่ระบบ**

```http
POST /api/auth/login
Content-Type: application/json
```

```json
{
  "email": "member@example.test",
  "password": "Member1234!"
}
```

เมื่อเข้าสู่ระบบสำเร็จ API จะส่ง JWT กลับมาเพื่อนำไปใช้กับ Endpoint ที่ต้องยืนยันตัวตน

**3. แสดงรายการอุปกรณ์**

```http
GET /api/equipment?available=true
Authorization: Bearer <your_token>
```

**4. ยืมอุปกรณ์**

```http
POST /api/borrows
Authorization: Bearer <your_token>
Content-Type: application/json
```

```json
{
  "equipment_id": 1,
  "due_date": "2026-12-20"
}
```

**5. คืนอุปกรณ์**

```http
PATCH /api/borrows/1/return
Authorization: Bearer <your_token>
```

หมายเหตุ: ตัวอย่าง ID และวันที่เป็นข้อมูลประกอบการใช้งานจริง โดยวันที่ต้องเป็นไปตามเงื่อนไขการยืมที่กำหนดไว้

## Authentication

API ที่ต้องยืนยันตัวตนจะใช้ JWT โดยส่ง Token ผ่าน HTTP Authorization Header ในรูปแบบ

```http
Authorization: Bearer <your_token>
```

ระบบกำหนดบทบาทผู้ใช้งาน 2 ประเภท

- `member` สมาชิกทั่วไป สามารถเรียก API ที่ต้องเข้าสู่ระบบได้ และจัดการรายการยืมของตนเอง
- `admin` ผู้ดูแลระบบ สามารถเพิ่มอุปกรณ์และดำเนินการคืนรายการยืมแทนผู้ใช้ได้

การสมัครสมาชิกจะกำหนด Role เป็น `member` จากฝั่ง Server เสมอ หากส่ง Property `role` เพิ่มเข้ามาใน Request ระบบจะไม่ใช้ค่านั้นในการกำหนดสิทธิ์ และยังสร้างบัญชีเป็น `member` ตามปกติ

## Borrowing Rules

ระบบกำหนดเงื่อนไขการยืมและคืนอุปกรณ์ดังนี้

1. ผู้ใช้สามารถมีรายการยืมที่ยังไม่คืนได้สูงสุด 3 รายการ
2. อุปกรณ์ต้องมี `available_qty` มากกว่า 0 จึงจะสามารถยืมได้
3. วันกำหนดคืนต้องอยู่หลังวันยืม และไม่เกิน 14 วัน
4. เมื่อยืมสำเร็จ จำนวนอุปกรณ์ที่พร้อมให้ยืมจะลดลง 1
5. เมื่อคืนสำเร็จ จำนวนอุปกรณ์ที่พร้อมให้ยืมจะเพิ่มขึ้น 1
6. ผู้ใช้สามารถคืนรายการยืมของตนเองได้ ส่วน Admin สามารถคืนรายการแทนได้
7. ไม่อนุญาตให้คืนรายการที่ถูกคืนไปแล้ว
8. ข้อจำกัดจำนวนรายการยืมที่ยังไม่คืนไม่เกิน 3 รายการ ใช้กับทั้ง `member` และ `admin`

### Due Date Rules

- รูปแบบวันที่ที่รับคือ `YYYY-MM-DD`
- ต้องเป็นวันที่ตามปฏิทินจริง ไม่ใช่เพียงรูปแบบข้อความที่ถูกต้อง
- วันที่ยืมอ้างอิงวันที่ปัจจุบันในเขตเวลา `Asia/Bangkok`
- นับระยะเวลาแบบวันปฏิทิน ไม่ใช่การนับชั่วโมงที่ผ่านไป
- `due_date` ต้องอยู่หลังวันยืมอย่างน้อย 1 วัน และไม่เกิน 14 วันนับจากวันยืม
- หากวันที่ไม่ถูกต้องหรือไม่เป็นไปตามเงื่อนไข จะตอบกลับ HTTP `400 Bad Request`

### Validation Precedence

เมื่อ Request มีข้อผิดพลาดมากกว่าหนึ่งเงื่อนไข ระบบจะตรวจสอบตามลำดับดังนี้

**Borrow Endpoint**

`401 → 400 → 404 → 409`

| Order | Status | Condition |
|---|---|---|
| 1 | 401 | ไม่มี Token หรือ Token ไม่ถูกต้อง |
| 2 | 400 | ข้อมูล Request ไม่ถูกต้อง เช่น ID หรือ `due_date` |
| 3 | 404 | ไม่พบผู้ใช้หรืออุปกรณ์ที่ระบุ |
| 4 | 409 | มีรายการยืมที่ยังไม่คืนครบ 3 รายการ หรืออุปกรณ์ไม่มีจำนวนคงเหลือ |

**Return Endpoint**

`401 → 400 → 404 → 403 → 409`

| Order | Status | Condition |
|---|---|---|
| 1 | 401 | ไม่มี Token หรือ Token ไม่ถูกต้อง |
| 2 | 400 | รูปแบบ ID ไม่ถูกต้อง |
| 3 | 404 | ไม่พบรายการยืม |
| 4 | 403 | ผู้ใช้ไม่มีสิทธิ์คืนรายการของผู้ใช้อื่น |
| 5 | 409 | รายการดังกล่าวถูกคืนไปแล้ว |

การบันทึกรายการยืมและการปรับจำนวนอุปกรณ์ รวมถึงการบันทึกรายการคืนและการปรับจำนวนอุปกรณ์ ใช้ Database Transaction เพื่อรักษาความถูกต้องของข้อมูล โดยใช้ Row-level Lock เพื่อรองรับการทำงานพร้อมกัน

## Assumptions and Design Decisions

1. ผู้ใช้ทั่วไปสามารถสมัครสมาชิกได้ แต่ไม่สามารถกำหนดสิทธิ์ `admin` ให้ตนเองผ่าน Registration API
2. ระบบกำหนดให้วันคืนเป็นวันปฏิทินในเขตเวลา `Asia/Bangkok` เพื่อให้การคำนวณระยะเวลายืมเป็นมาตรฐานเดียวกัน
3. ระยะเวลายืมสูงสุดคือ 14 วัน โดยไม่นับวันยืมเป็นวันที่ 1 ของระยะเวลายืม กล่าวคือวันคืนต้องอยู่หลังวันยืมและไม่เกิน 14 วัน
4. รายการยืมที่ยังไม่คืนจะถูกนับรวมในข้อจำกัดสูงสุด 3 รายการต่อผู้ใช้
5. การคืนอุปกรณ์ทำได้โดยเจ้าของรายการหรือผู้ใช้ที่มีบทบาท `admin`
6. การปรับจำนวนอุปกรณ์และการบันทึกรายการยืมคืนต้องสำเร็จภายใน Transaction เดียวกัน เพื่อป้องกันข้อมูลไม่สอดคล้องกัน
7. ใช้ฐานข้อมูล `lablend_test` แยกจากฐานข้อมูลพัฒนาสำหรับ Automated Tests เพื่อป้องกันการแก้ไขข้อมูลจริงระหว่างทดสอบ

## Seed Data

เมื่อรัน `npm run seed` ระบบจะเพิ่มข้อมูลตัวอย่าง หากยังไม่มีข้อมูลดังกล่าวในฐานข้อมูล

### Sample Accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.test` | `Admin1234!` |
| Member | `member01@example.test` | `Member1234!` |
| Member | `member02@example.test` | `Member1234!` |

### Sample Equipment

| Equipment | Category | Total Quantity |
|---|---|---:|
| Laptop Dell | Computer | 5 |
| Monitor Dell | Computer | 5 |
| Keyboard Logitech | Computer Accessories | 10 |
| Mouse Logitech | Computer Accessories | 10 |
| Projector Epson | Presentation Equipment | 3 |

**คำเตือน:** บัญชีและรหัสผ่านข้างต้นเป็นข้อมูลสำหรับทดสอบเท่านั้น ไม่ควรใช้ในระบบ Production

## Testing

โปรเจกต์ใช้ Node.js `node:test` สำหรับ Automated Testing และใช้ `fetch` ในการส่ง HTTP Requests ไปยัง Express Server ที่เปิดบนพอร์ตชั่วคราว โดยไม่ต้องติดตั้ง Supertest หรือ Testing Framework เพิ่มเติม

รันคำสั่ง:

```bash
npm test
```

คำสั่งนี้จะดำเนินการดังนี้

1. รัน Migration กับฐานข้อมูล `lablend_test`
2. เตรียมข้อมูลทดสอบและ Reset ข้อมูลระหว่างการทดสอบ
3. เปิด Test Server บนพอร์ตชั่วคราว
4. เรียก API ผ่าน HTTP Requests
5. ปิด Test Server และ Database Connection เมื่อทดสอบเสร็จ

### Test Coverage

- Authentication: Registration, Login, Password Validation และ Role Assignment
- Equipment: การแสดงรายการ การกรองข้อมูล และการเพิ่มอุปกรณ์
- Borrowing: การยืมอุปกรณ์ การตรวจสอบวันคืน และจำนวนรายการยืมสูงสุด
- Returning: การคืนอุปกรณ์ การตรวจสอบสิทธิ์ และการป้องกันการคืนซ้ำ
- Validation: การตรวจสอบข้อมูลที่ไม่ถูกต้องและลำดับการตรวจสอบเงื่อนไข
- Error Handling: การจัดการ Invalid JSON, Request Body ที่มีขนาดใหญ่ และ Unknown Route
- Concurrency: การทดสอบการยืมและคืนอุปกรณ์ที่เกิดขึ้นพร้อมกัน

### Latest Test Result

ผลการทดสอบล่าสุด:

```text
tests 33
pass 33
fail 0
cancelled 0
skipped 0
todo 0
```

**Result: 33 Tests Passed**

## Error Handling

API ใช้รูปแบบ JSON สำหรับส่งข้อมูลข้อผิดพลาดกลับไปยัง Client พร้อม HTTP Status Code ที่เหมาะสม

ตัวอย่าง Error Response:

```json
{
  "success": false,
  "message": "Invalid request"
}
```

| Status Code | Description |
|---|---|
| 400 | Bad Request – ข้อมูล Request ไม่ถูกต้อง |
| 401 | Unauthorized – ไม่ได้ยืนยันตัวตนหรือ Token ไม่ถูกต้อง |
| 403 | Forbidden – ไม่มีสิทธิ์ดำเนินการ |
| 404 | Not Found – ไม่พบข้อมูลที่ร้องขอ |
| 409 | Conflict – ข้อมูลขัดแย้งกับเงื่อนไขของระบบ |
| 413 | Payload Too Large – Request Body มีขนาดใหญ่เกินกำหนด |
| 500 | Internal Server Error – เกิดข้อผิดพลาดภายใน Server |

## Project Information

**Project:** LabLend  
**Type:** Backend API  
**Repository:** https://github.com/dewchat/6609700056-LabLend

รายละเอียดการใช้ AI ในการพัฒนาโปรเจกต์สามารถดูเพิ่มเติมได้ที่ [AI_DISCLOSURE.md](AI_DISCLOSURE.md)

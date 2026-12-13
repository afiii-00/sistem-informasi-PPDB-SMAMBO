# Backend Agent Contract — PPDB SMAMBO (`agent.md`)

Dokumen ini adalah kontrak kerja wajib bagi AI Agent atau developer yang membangun dan memelihara backend **PPDB SMA Muhammadiyah Kota Bogor (SMAMBO)**.

---

## 1. Project Identity
- **Nama Proyek:** Backend REST API PPDB SMAMBO
- **Target Konsumen:** Frontend React PPDB SMAMBO (`src/services/applicantData.js`, `src/services/adminData.js`, `src/app/providers/AuthContext.jsx`)
- **Tech Stack:** Node.js + Express.js + MySQL 8+ (`mysql2/promise`) — **Tanpa ORM**
- **Arsitektur:** Modular Layered Architecture (`routes` -> `controllers` -> `services` -> `repositories` -> `mysql2/promise`)

---

## 2. Urutan Prioritas Source of Truth (SOT)
Jika terjadi ambiguitas selama implementasi, ikuti hierarki prioritas berikut (dari tertinggi ke terendah):
1. `sot_backend/database/demoData.sql` — Skema tabel, tipe data, enum, constraint unik, dan seed data MySQL 8+.
2. `sot_backend/docs/API_SPECH.md` — Kontrak endpoint, HTTP method, status code, parameter, dan format JSON.
3. `sot_backend/docs/prd.md` — Aturan bisnis, kebutuhan fungsional (FR), dan non-fungsional (NFR).
4. `sot_backend/docs/implementation_plan.md` — Struktur folder dan batasan ruang lingkup tiap phase.
5. Kode Frontend (`src/mocks/mockDb.js`, `src/services/*.js`) — Referensi perilaku UI dan pemetaan field camelCase <-> snake_case.

---

## 3. Aturan Wajib (Mandatory Rules)
1. **Parameterized Queries:** Setiap query SQL wajib menggunakan placeholder `?` melalui `pool.execute(sql, params)` atau `connection.execute(sql, params)`.
2. **Pemisahan Layer yang Ketat:**
   - **Routes:** Hanya mendefinisikan path, middleware auth/upload, dan memanggil controller.
   - **Controllers:** Hanya membaca `req.params`, `req.query`, `req.body`, `req.user`, memanggil service, dan mengirim response via `sendSuccess()`. Error diteruskan ke `next(err)`.
   - **Services:** Menyimpan seluruh logika bisnis, validasi aturan domain/state machine, manajemen transaksi (`withTransaction`), dan melempar `AppError`. Tidak boleh ada query SQL di sini.
   - **Repositories:** Satu-satunya layer yang boleh menulis SQL dan berinteraksi dengan `mysql2/promise`. Menerima `conn` (opsional, untuk transaksi) atau menggunakan `pool` default.
3. **Transaksi SQL Atomik:** Operasi mutasi multi-tabel (`register`, `submitRegistration`, `approveAllDocuments`, `requestRevision`, `setResult`) wajib dibungkus dalam transaksi (`beginTransaction`, `commit`, `rollback`).
4. **Standard Response Envelope:** Seluruh respons wajib menggunakan format `{ success, message, data, meta }`.
5. **Phase-Gated Execution:** Agent **wajib berhenti** setiap kali menyelesaikan 1 phase, menjalankan verifikasi phase tersebut, melaporkan hasil secara jujur, dan menunggu **approval user** sebelum memulai phase berikutnya.

---

## 4. Larangan Keras (Hard Prohibitions)
- **DILARANG** menggunakan ORM atau query builder (Prisma, Sequelize, TypeORM, Knex, Drizzle, dll.).
- **DILARANG** melakukan string concatenation atau template literal untuk menyisipkan nilai input ke dalam query SQL (`"SELECT * FROM users WHERE id = " + id` atau `` `WHERE email = '${email}'` ``).
- **DILARANG** mengembalikan field `password_hash` dalam respons API mana pun.
- **DILARANG** menggunakan reserved keywords SQL sebagai nama kolom baru jika menambah tabel/kolom.
- **DILARANG** melompati phase atau menulis kode fitur phase selanjutnya sebelum phase saat ini disetujui user.
- **DILARANG** mengeklaim endpoint/fitur berfungsi tanpa menjalankannya dan memverifikasi output aktual.

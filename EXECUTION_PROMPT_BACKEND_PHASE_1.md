# EXECUTION PROMPT — BACKEND PHASE 1 (Project Foundation & Database Setup)

Gunakan prompt ini untuk memulai implementasi **Phase 1 — Project Foundation, Database Pool & Health Check** setelah seluruh dokumen Source of Truth (`sot_backend/`) disetujui.

---

## Prompt Siap Pakai

```text
Kerjakan Phase 1 — Project Foundation, Database Pool & Health Check untuk backend PPDB SMAMBO di dalam folder `backend/` (di root workspace `d:\WEB PPDB SMAMBO`).

### Referensi Wajib (Baca Terlebih Dahulu)
1. `sot_backend/agent.md` (aturan wajib & larangan keras)
2. `sot_backend/docs/implementation_plan.md` (struktur folder & ruang lingkup Phase 1)
3. `sot_backend/docs/prd.md` (NFR & arsitektur)
4. `sot_backend/docs/API_SPECH.md` (Standard Response Envelope & `GET /api/v1/health`)
5. `sot_backend/database/demoData.sql` (skema & seed database `ppdb_smambo`)

### Ruang Lingkup Tugas Phase 1
1. **Inspect Environment & Database:**
   - Periksa ketersediaan Node.js, npm, dan MySQL server di environment lokal.
   - Pastikan folder `backend/` belum memiliki konflik; siapkan struktur folder modular sesuai `sot_backend/docs/implementation_plan.md`:
     `backend/src/{config,middleware,repositories,services,controllers,routes,utils}` dan `backend/uploads/`.
2. **Setup `backend/package.json` & `.env.example`:**
   - Gunakan `"type": "module"` (ESM) agar konsisten dengan gaya modern JS, atau CommonJS secara konsisten.
   - Install dependencies: `express`, `mysql2`, `dotenv`, `cors`, `helmet`, `morgan`, `bcryptjs`, `jsonwebtoken`, `multer`.
   - Buat `backend/.env.example` berisi `PORT`, `NODE_ENV`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=ppdb_smambo`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`.
3. **Konfigurasi Database Pool (`mysql2/promise` tanpa ORM):**
   - Buat `backend/src/config/env.js` untuk membaca & memvalidasi env vars.
   - Buat `backend/src/config/database.js` yang mengekspor `pool` (`mysql.createPool(...)` dengan `waitForConnections: true`, `connectionLimit: 10`), fungsi `testConnection()`, dan helper `withTransaction(callback)`.
4. **Utilitas & Middleware Dasar:**
   - `backend/src/utils/AppError.js`: Custom Error class dengan `statusCode`, `code`, `details`.
   - `backend/src/utils/response.js`: Helper `sendSuccess(res, { statusCode, message, data, meta })` dan `sendError(res, { statusCode, message, meta })` sesuai `{ success, message, data, meta }`.
   - `backend/src/middleware/errorHandler.js`: `notFoundHandler` (404) dan global `errorHandler` yang memetakan `AppError`, error MySQL (`ER_DUP_ENTRY` -> 409), dan error tak terduga (500).
5. **Health Check Endpoint & App Entry:**
   - `backend/src/controllers/healthController.js` & `backend/src/routes/healthRoutes.js` untuk `GET /api/v1/health` yang mengeksekusi `SELECT 1` via `pool.execute('SELECT 1')`.
   - `backend/src/routes/index.js`, `backend/src/app.js` (CORS, Helmet, Morgan, `express.json()`, `/api/v1` router, error handlers), dan `backend/server.js` (listen port + graceful shutdown).

### Checklist Verifikasi Phase 1
- [ ] `sot_backend/database/demoData.sql` berhasil di-import ke MySQL 8+ (jika MySQL lokal tersedia) dan seluruh 7 tabel terisi data seed.
- [ ] `backend/package.json` terinstall tanpa error dan tidak ada ORM di dependencies.
- [ ] Server Express berjalan tanpa syntax/runtime error.
- [ ] Request ke `GET /api/v1/health` mengembalikan HTTP `200 OK` dengan format JSON:
      `{ "success": true, "message": "...", "data": { "status": "ok", "database": "connected", "timestamp": "..." }, "meta": null }`.
- [ ] Request ke route tidak dikenal (mis. `GET /api/v1/unknown`) mengembalikan HTTP `404` dengan envelope `{ success: false, message: ..., data: null, meta: ... }`.

### Stop Condition (Phase Gate)
- **STOP** setelah seluruh checklist Phase 1 terverifikasi.
- **JANGAN** mulai menulis endpoint Phase 2 (`/auth/*`, `/public/*`, `/admin/dashboard`) sebelum melaporkan hasil Phase 1 dan mendapatkan approval eksplisit dari user.
```

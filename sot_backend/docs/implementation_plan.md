# Implementation Plan — Backend PPDB SMAMBO

Dokumen ini merupakan rencana eksekusi bertahap (*phase-gated*) untuk membangun backend **Express.js + MySQL (`mysql2/promise`, tanpa ORM)**. Setiap phase wajib diselesaikan, diverifikasi, dan mendapatkan **approval user** sebelum melangkah ke phase berikutnya.

---

## Arsitektur Folder Modular Backend

Struktur folder backend yang akan dibangun di dalam direktori `backend/` (atau `server/` sesuai kesepakatan di Phase 1):

```text
backend/
├── src/
│   ├── config/
│   │   ├── env.js              # Validasi & ekspos environment variables (.env)
│   │   └── database.js         # Konfigurasi mysql2/promise connection pool & helper transaksi
│   ├── middleware/
│   │   ├── authMiddleware.js   # Verifikasi JWT Bearer & RBAC (authorizeRole)
│   │   ├── errorHandler.js     # Global error handler & notFoundHandler
│   │   ├── uploadMiddleware.js # Konfigurasi multer (PDF/JPG/PNG, max 2MB)
│   │   └── validateRequest.js  # Helper validasi payload request
│   ├── repositories/
│   │   ├── userRepository.js
│   │   ├── applicationRepository.js
│   │   ├── documentRepository.js
│   │   ├── settingsRepository.js
│   │   ├── announcementRepository.js
│   │   ├── whatsappLogRepository.js
│   │   └── auditLogRepository.js
│   ├── services/
│   │   ├── authService.js
│   │   ├── publicService.js
│   │   ├── applicantService.js
│   │   ├── adminApplicantService.js
│   │   ├── reportService.js
│   │   ├── settingsService.js
│   │   ├── announcementService.js
│   │   └── whatsappService.js
│   ├── controllers/
│   │   ├── healthController.js
│   │   ├── authController.js
│   │   ├── publicController.js
│   │   ├── applicantController.js
│   │   ├── adminController.js
│   │   ├── settingsController.js
│   │   ├── announcementController.js
│   │   └── whatsappController.js
│   ├── routes/
│   │   ├── index.js            # Agregasi semua route di bawah /api/v1
│   │   ├── healthRoutes.js
│   │   ├── authRoutes.js
│   │   ├── publicRoutes.js
│   │   ├── applicantRoutes.js
│   │   └── adminRoutes.js
│   ├── utils/
│   │   ├── AppError.js         # Custom operational error class (statusCode, code)
│   │   ├── response.js         # Helper sendSuccess & sendError ({ success, message, data, meta })
│   │   ├── csvSanitizer.js     # Sanitasi CSV formula injection
│   │   └── regNumber.js        # Generator nomor registrasi & kode pesan (REG-YYYY-XXXX, MSG-XXXX)
│   └── app.js                  # Inisialisasi Express app, CORS, helmet, morgan, routes, error handler
├── uploads/                    # Penyimpanan lokal berkas pendaftar (gitignored)
├── .env.example
├── package.json
└── server.js                   # Entry point HTTP server & graceful shutdown pool
```

---

## Rencana Eksekusi Phase-Gated

### Phase 0 — Source of Truth (SOT) & SQL Seed Approval *(Saat Ini)*
- **Deliverables:**
  - `sot_backend/database/demoData.sql`
  - `sot_backend/docs/prd.md`
  - `sot_backend/docs/implementation_plan.md`
  - `sot_backend/docs/API_SPECH.md`
  - `sot_backend/agent.md`
  - `EXECUTION_PROMPT_BACKEND_PHASE_1.md`
- **Gate Criteria:** Seluruh dokumen SOT dan skema SQL disetujui oleh user sebelum penulisan kode aplikasi dimulai.

---

### Phase 1 — Project Foundation, Database Pool & Health Check
- **Tujuan:** Menyiapkan fondasi proyek Express.js, koneksi pool `mysql2/promise`, utilitas respons standar, error handling global, dan endpoint health check.
- **Ruang Lingkup:**
  1. Inisialisasi `backend/package.json` (`express`, `mysql2`, `dotenv`, `cors`, `helmet`, `morgan`, `bcryptjs`, `jsonwebtoken`, `multer`).
  2. Konfigurasi `src/config/env.js` dan `src/config/database.js` (termasuk `withTransaction(callback)`).
  3. Implementasi `src/utils/AppError.js` dan `src/utils/response.js`.
  4. Implementasi `src/middleware/errorHandler.js`.
  5. Implementasi `GET /api/v1/health` yang menguji koneksi MySQL (`SELECT 1`).
- **Verifikasi:** Server berjalan lokal, `GET /api/v1/health` mengembalikan `200 OK` dengan status database `connected`, dan import `demoData.sql` ke MySQL berhasil tanpa error.
- **Gate:** Berhenti dan minta approval user untuk lanjut ke Phase 2.

---

### Phase 2 — Authentication, Public Info & Admin Dashboard
- **Tujuan:** Mengimplementasikan autentikasi JWT, RBAC, informasi PPDB publik, pengumuman, dan ringkasan dashboard admin.
- **Ruang Lingkup:**
  1. `userRepository.js`, `settingsRepository.js`, `announcementRepository.js`.
  2. `authService.js` & `authController.js`: `POST /api/v1/auth/register` (transaksional: `users` + `applications` + 4 `application_documents` + `whatsapp_logs` + `audit_logs`), `POST /api/v1/auth/login`, `GET /api/v1/auth/me`.
  3. `authMiddleware.js`: `authenticate` & `authorizeRole`.
  4. `publicRoutes.js`: `GET /api/v1/public/info`, `GET /api/v1/public/announcements`.
  5. `GET /api/v1/admin/dashboard`: agregasi statistik pendaftar, kuota, pendaftar terbaru, dan log WhatsApp terbaru.
- **Verifikasi:** Login admin & siswa demo berhasil mengembalikan JWT valid; register user baru membuat record di seluruh tabel terkait secara atomik; dashboard mengembalikan statistik sesuai `demoData.sql`.
- **Gate:** Berhenti dan minta approval user untuk lanjut ke Phase 3.

---

### Phase 3 — Applicant Portal & Document Upload
- **Tujuan:** Mengimplementasikan seluruh alur kerja Calon Siswa (lihat status, simpan draf formulir, unggah berkas, ajukan pendaftaran final).
- **Ruang Lingkup:**
  1. `applicationRepository.js` & `documentRepository.js`.
  2. `applicantService.js` & `applicantController.js`:
     - `GET /api/v1/applications/me`
     - `PATCH /api/v1/applications/:registrationNumber` (validasi kepemilikan `user_id` dan status `draft`/`needs_revision`).
     - `POST /api/v1/applications/:registrationNumber/documents/:docType` (upload via `multer`, validasi MIME `pdf/jpeg/png` & ukuran <= 2 MB, update `application_documents` + `audit_logs`).
     - `POST /api/v1/applications/:registrationNumber/submit` (validasi NIK 16 digit, NISN 10 digit, asal sekolah, update status -> `submitted` + `whatsapp_logs` + `audit_logs` dalam transaksi).
- **Verifikasi:** Calon siswa dapat update biodata, upload berkas, dan submit pendaftaran; validasi menolak submit jika data wajib belum lengkap.
- **Gate:** Berhenti dan minta approval user untuk lanjut ke Phase 4.

---

### Phase 4 — Admin Verification, Selection Results & Reports
- **Tujuan:** Mengimplementasikan manajemen pendaftar, verifikasi dokumen, permintaan revisi, penetapan hasil seleksi, dan ekspor laporan CSV.
- **Ruang Lingkup:**
  1. `GET /api/v1/admin/applicants` (search, filter `status`, filter `track`, pagination) & `GET /api/v1/admin/applicants/:registrationNumber`.
  2. `PATCH /api/v1/admin/applicants/:registrationNumber/documents/:docType` (verifikasi satuan `valid`/`invalid`).
  3. `POST /api/v1/admin/applicants/:registrationNumber/approve-documents` (transaksional: semua 4 dokumen -> `valid`, status aplikasi -> `under_review`, `whatsapp_logs`, `audit_logs`).
  4. `POST /api/v1/admin/applicants/:registrationNumber/request-revision` (transaksional: catatan wajib, status -> `needs_revision`, `whatsapp_logs`, `audit_logs`).
  5. `POST /api/v1/admin/applicants/:registrationNumber/result` (transaksional: hanya dari `under_review`, set `accepted`/`rejected`, `whatsapp_logs`, `audit_logs`).
  6. `GET /api/v1/admin/reports` & `GET /api/v1/admin/reports/export` (CSV dengan sanitasi formula injection).
- **Verifikasi:** Seluruh transisi status teruji sesuai state machine, transaksi rollback jika terjadi kegagalan, dan CSV hasil ekspor aman dari formula injection.
- **Gate:** Berhenti dan minta approval user untuk lanjut ke Phase 5.

---

### Phase 5 — Settings, Announcements, WhatsApp Logs & Audit Trail
- **Tujuan:** Melengkapi fitur manajemen pengaturan PPDB, CRUD pengumuman, monitoring & retry WhatsApp log, serta audit log.
- **Ruang Lingkup:**
  1. `GET /api/v1/admin/settings` & `PUT /api/v1/admin/settings` (+ `audit_logs`).
  2. `GET /api/v1/admin/announcements`, `POST /api/v1/admin/announcements`, `PATCH /api/v1/admin/announcements/:id`, `DELETE /api/v1/admin/announcements/:id`.
  3. `GET /api/v1/admin/whatsapp-logs` & `POST /api/v1/admin/whatsapp-logs/:messageCode/retry`.
  4. `GET /api/v1/admin/audit-logs`.
- **Verifikasi:** Perubahan kuota/gelombang tersimpan dan tercatat di `audit_logs`; retry WhatsApp memperbarui status pengiriman.
- **Gate:** Berhenti dan minta approval user untuk lanjut ke Phase 6.

---

### Phase 6 — Final Verification & Integration Readiness
- **Tujuan:** Pengujian menyeluruh *end-to-end* seluruh endpoint API terhadap database `ppdb_smambo`, pemeriksaan keamanan (SQL injection check, RBAC check, payload validation), dan kesiapan integrasi dengan frontend React.
- **Verifikasi:** Semua endpoint di `API_SPECH.md` lolos uji fungsional & negative test.

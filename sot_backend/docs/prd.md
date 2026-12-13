# Product Requirements Document (PRD) — Backend PPDB SMAMBO

## 1. Product Vision
Menyediakan layanan REST API backend yang andal, aman, dan terstruktur untuk **Sistem Informasi Penerimaan Peserta Didik Baru (PPDB) SMA Muhammadiyah Kota Bogor (SMAMBO)** menggunakan **Express.js** dan **MySQL 8+ (`mysql2/promise` tanpa ORM)**. Backend ini menggantikan penyimpanan mock `localStorage` di frontend menjadi sistem persisten relasional yang mendukung alur pendaftaran calon siswa, verifikasi berkas panitia, penetapan hasil seleksi, simulasi/integrasi WhatsApp Gateway, serta pelaporan dan jejak audit secara real-time.

---

## 2. Problem Statement
1. **Ketergantungan Mock Storage:** Frontend saat ini berjalan dengan `localStorage` (`src/mocks/mockDb.js`) yang tidak persisten lintas perangkat dan tidak aman untuk data siswa nyata (NIK, NISN, berkas KK/Akta/SKL).
2. **Kebutuhan Transaksi Atomik:** Proses seperti pendaftaran akun baru, pengajuan berkas final, verifikasi dokumen, dan penetapan hasil kelulusan harus memperbarui tabel `applications`, `application_documents`, `whatsapp_logs`, dan `audit_logs` secara atomik agar tidak terjadi inkonsistensi data.
3. **Kontrol Akses & Validasi Server:** Validasi status alur kerja (state machine), keunikan NIK/NISN per tahun ajaran, dan pemisahan hak akses antara Calon Siswa (`applicant`) dan Panitia (`admin`) wajib ditegakkan di sisi server.

---

## 3. Goals & Non-Goals

### Goals
- Menyediakan REST API `/api/v1/*` yang 100% selaras dengan kontrak data dan kebutuhan UI frontend React (`src/services/applicantData.js`, `src/services/adminData.js`, `src/app/providers/AuthContext.jsx`).
- Menggunakan MySQL 8+ dengan `mysql2/promise` connection pool dan **100% parameterized queries** (tanpa ORM).
- Menjamin integritas transaksi menggunakan `BEGIN / COMMIT / ROLLBACK` pada seluruh mutasi lintas tabel.
- Menyediakan format respons API yang seragam (`{ success, message, data, meta }`).

### Non-Goals
- Tidak membangun UI/frontend baru (menggunakan frontend React yang sudah ada).
- Tidak menggunakan ORM (Prisma, Sequelize, TypeORM, Knex) maupun query builder pihak ketiga.
- Tidak mengintegrasikan provider WhatsApp pihak ketiga berbayar secara langsung pada tahap awal (menggunakan mekanisme logging `whatsapp_logs` dengan status `delivered`/`queued` dan fitur retry yang siap dihubungkan ke gateway eksternal).

---

## 4. Target Consumer & Actor

| Actor | Role Code | Deskripsi & Hak Akses |
| :--- | :--- | :--- |
| **Pengunjung Publik** | `guest` | Melihat informasi PPDB aktif (gelombang, kuota, jadwal, kontak sekolah) dan pengumuman publik. |
| **Calon Siswa** | `applicant` | Registrasi akun, login, mengisi/menyimpan draf formulir biodata, mengunggah 4 berkas wajib (`kk`, `akta`, `skl`, `foto`), mengajukan pendaftaran final, dan memantau status + catatan revisi. |
| **Panitia Admin** | `admin` | Melihat ringkasan dashboard & kuota, mengelola daftar pendaftar, memverifikasi dokumen, meminta revisi berkas, menetapkan hasil seleksi (`accepted`/`rejected`), mengekspor laporan CSV, mengelola pengaturan PPDB & pengumuman, memantau log WhatsApp (+ retry), dan membaca audit trail. |

---

## 5. Database Schema Overview
Mengacu penuh pada [demoData.sql](file:///d:/WEB%20PPDB%20SMAMBO/sot_backend/database/demoData.sql) (MySQL 8+, `InnoDB`, `utf8mb4_unicode_ci`):

1. **`users`**: Menyimpan kredensial login (`email`, `password_hash`, `full_name`, `phone`, `user_role` [`applicant`|`admin`], `is_active`).
2. **`ppdb_settings`**: Konfigurasi tunggal (`id = 1`) berisi `academic_year`, `wave_name`, `quota`, `registration_open`, `start_date`, `end_date`, serta profil sekolah (`school_name`, `school_address`, `school_phone`, `school_email`).
3. **`applications`**: Data utama pendaftaran calon siswa (`user_id`, `registration_number` format `REG-YYYY-XXXX`, biodata diri, data orang tua, asal sekolah, `track` [`MIPA`|`IPS`], `average_score`, `application_status` [`draft`|`submitted`|`under_review`|`needs_revision`|`accepted`|`rejected`], `revision_notes`). Memiliki constraint unik `(academic_year, nik)` dan `(academic_year, nisn)`.
4. **`application_documents`**: Menyimpan status & metadata 4 berkas wajib per pendaftaran (`doc_type` [`kk`|`akta`|`skl`|`foto`], `doc_label`, `original_file_name`, `storage_path`, `doc_status` [`missing`|`pending`|`valid`|`invalid`], `review_notes`, `reviewed_by`).
5. **`announcements`**: Pengumuman resmi panitia (`title`, `body`, `is_pinned`, `is_published`, `published_at`).
6. **`whatsapp_logs`**: Riwayat notifikasi WhatsApp (`message_code` format `MSG-XXXX`, `application_id`, `recipient_phone`, `recipient_name`, `msg_type`, `msg_content`, `delivery_status`, `sent_at`).
7. **`audit_logs`**: Jejak audit seluruh aktivitas sistem & panitia (`actor_user_id`, `actor_label`, `action_description`, `entity_type`, `entity_code`, `details_json`).

---

## 6. Functional Requirements (FR)

- **FR-01: Health Check & System Readiness** — Endpoint `GET /api/v1/health` memverifikasi status server Express dan konektivitas pool MySQL (`SELECT 1`).
- **FR-02: Autentikasi & Manajemen Sesi JWT** — Mendukung `POST /api/v1/auth/register` (otomatis membuat user `applicant`, record `applications` berstatus `draft` dengan nomor `REG-2026-XXXX`, 4 slot `application_documents` berstatus `missing`, log WhatsApp selamat datang, dan audit log dalam 1 transaksi), `POST /api/v1/auth/login` (mendukung email atau nomor registrasi/HP untuk siswa, serta email untuk admin), dan `GET /api/v1/auth/me`.
- **FR-03: Informasi PPDB & Pengumuman Publik** — Endpoint publik untuk membaca ringkasan `ppdb_settings` (status buka/tutup, gelombang, kuota, jadwal) dan daftar `announcements` yang berstatus `is_published = 1`.
- **FR-04: Pengisian & Simpan Draf Formulir Calon Siswa** — Calon siswa dapat membaca (`GET /api/v1/applications/me`) dan memperbarui biodata, data orang tua, asal sekolah, serta peminatan (`MIPA`/`IPS`) pada status `draft` atau `needs_revision`.
- **FR-05: Unggah Berkas Persyaratan** — Calon siswa dapat mengunggah file (`PDF`, `JPG`, `PNG`, maksimal 2 MB) untuk tipe dokumen `kk`, `akta`, `skl`, `foto`. Mengubah `doc_status` menjadi `pending` dan mencatat audit log.
- **FR-06: Pengajuan Pendaftaran Final (`submit`)** — Memvalidasi kelengkapan field wajib (`applicant_name`, `nik` 16 digit, `nisn` 10 digit, `school_origin`) dan mengubah `application_status` dari `draft`/`needs_revision` menjadi `submitted`, mengosongkan `revision_notes`, serta mencatat log WhatsApp & audit log secara atomik.
- **FR-07: Dashboard Statistik Panitia** — Menyediakan ringkasan metrik real-time: total pendaftar, antrean verifikasi (`submitted` + `under_review`), perlu perbaikan (`needs_revision`), diterima (`accepted`), persentase keterisian kuota, pendaftar terbaru, dan aktivitas WhatsApp terbaru.
- **FR-08: Manajemen & Filter Daftar Pendaftar** — Panitia dapat melihat daftar pendaftar dengan pencarian (`search` by nama, `registration_number`, `school_origin`, `phone`), filter `status`, filter `track`, serta pagination.
- **FR-09: Verifikasi Berkas & Permintaan Revisi** — Panitia dapat memverifikasi dokumen satuan (`valid`/`invalid`), menyetujui seluruh berkas sekaligus (`approveAllDocuments` -> status aplikasi menjadi `under_review`), atau meminta perbaikan berkas (`requestRevision` dengan catatan wajib -> status `needs_revision`). Setiap aksi mencatat audit log dan log WhatsApp.
- **FR-10: Penetapan Hasil Seleksi** — Panitia dapat menetapkan status kelulusan (`accepted` atau `rejected`) hanya untuk aplikasi yang berstatus `under_review`, disertai pencatatan audit log dan notifikasi WhatsApp.
- **FR-11: Laporan & Ekspor CSV Ter-sanitasi** — Menyediakan data rekapitulasi berdasarkan filter (`all`, `accepted`, `needs_revision`, `waiting`) serta endpoint ekspor CSV yang melakukan sanitasi karakter awal `=`, `+`, `-`, `@`, `\t`, `\r` untuk mencegah *CSV formula injection*.
- **FR-12: Pengaturan PPDB, Pengumuman, Log WhatsApp & Audit Trail** — Panitia dapat memperbarui `ppdb_settings`, mengelola `announcements`, melihat & melakukan *retry* pengiriman pada `whatsapp_logs`, serta meninjau `audit_logs`.

---

## 7. Non-Functional Requirements (NFR)

1. **Keamanan Query (Zero SQL Injection):** Seluruh query database wajib menggunakan *parameterized queries* (`pool.execute(sql, params)` / `conn.execute(sql, params)`). Dilarang keras melakukan string interpolation atau concatenation pada SQL.
2. **Integritas Transaksi:** Seluruh operasi multi-tabel (`register`, `submit`, `approveAll`, `revision`, `setResult`) wajib dibungkus dalam transaksi `mysql2/promise` (`beginTransaction()`, `commit()`, `rollback()`).
3. **Standardisasi Response Envelope:** Semua respons API (sukses maupun error) wajib mengikuti format `{ success, message, data, meta }` dengan HTTP status code yang tepat (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `422`, `500`).
4. **Keamanan Autentikasi & Otorisasi:** Password di-hash menggunakan `bcryptjs` (cost factor >= 10). Autentikasi menggunakan JWT (`Bearer <token>`) dengan middleware `authenticate` dan `authorizeRole('admin' | 'applicant')`.
5. **Privasi & Sanitasi Data:** Nomor HP pada endpoint monitoring WhatsApp dapat disamarkan sesuai kebutuhan UI, password hash tidak pernah dikembalikan di response JSON, dan ekspor CSV wajib disanitasi dari formula injection.
6. **Centralized Error Handling:** Seluruh error controller diteruskan ke global error middleware (`next(err)`) yang memetakan `AppError` (kode validasi/bisnis) dan error MySQL (`ER_DUP_ENTRY` -> `409 Conflict`) secara konsisten tanpa membocorkan stack trace di mode produksi.

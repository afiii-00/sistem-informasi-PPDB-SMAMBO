-- ============================================================================
-- PPDB SMA Muhammadiyah Kota Bogor (SMAMBO) - Backend MySQL 8+ Schema & Seed
-- Source of Truth: src/mocks/mockDb.js & supabase/migrations/202611110001_initial_schema.sql
-- Engine: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `ppdb_smambo`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `ppdb_smambo`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. Table: users (Akun Autentikasi Calon Siswa & Panitia Admin)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(191) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(30) NOT NULL DEFAULT '',
  `user_role` ENUM('applicant', 'admin') NOT NULL DEFAULT 'applicant',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role` (`user_role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Table: ppdb_settings (Konfigurasi Gelombang & Identitas Sekolah)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `ppdb_settings` (
  `id` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `academic_year` VARCHAR(20) NOT NULL DEFAULT '2026/2027',
  `wave_name` VARCHAR(100) NOT NULL DEFAULT 'Gelombang 1',
  `quota` INT UNSIGNED NOT NULL DEFAULT 200,
  `registration_open` TINYINT(1) NOT NULL DEFAULT 1,
  `start_date` DATE NULL,
  `end_date` DATE NULL,
  `school_name` VARCHAR(150) NOT NULL DEFAULT 'SMA Muhammadiyah Kota Bogor',
  `school_address` TEXT NOT NULL,
  `school_phone` VARCHAR(50) NOT NULL DEFAULT '',
  `school_email` VARCHAR(191) NOT NULL DEFAULT '',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Table: applications (Data Pendaftaran Calon Siswa)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `applications` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `registration_number` VARCHAR(30) NOT NULL,
  `academic_year` VARCHAR(20) NOT NULL DEFAULT '2026/2027',
  `applicant_name` VARCHAR(150) NOT NULL DEFAULT '',
  `phone` VARCHAR(30) NOT NULL DEFAULT '',
  `nik` VARCHAR(16) NULL DEFAULT NULL,
  `nisn` VARCHAR(10) NULL DEFAULT NULL,
  `gender` ENUM('L', 'P') NULL DEFAULT NULL,
  `place_of_birth` VARCHAR(100) NOT NULL DEFAULT '',
  `date_of_birth` DATE NULL DEFAULT NULL,
  `home_address` TEXT NOT NULL,
  `father_name` VARCHAR(150) NOT NULL DEFAULT '',
  `father_job` VARCHAR(100) NOT NULL DEFAULT '',
  `mother_name` VARCHAR(150) NOT NULL DEFAULT '',
  `parent_phone` VARCHAR(30) NOT NULL DEFAULT '',
  `school_origin` VARCHAR(150) NOT NULL DEFAULT '',
  `school_npsn` VARCHAR(8) NULL DEFAULT NULL,
  `graduation_year` SMALLINT UNSIGNED NULL DEFAULT NULL,
  `track` ENUM('MIPA', 'IPS') NOT NULL DEFAULT 'MIPA',
  `average_score` DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  `application_status` ENUM('draft', 'submitted', 'under_review', 'needs_revision', 'accepted', 'rejected') NOT NULL DEFAULT 'draft',
  `revision_notes` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_applications_user_id` (`user_id`),
  UNIQUE KEY `uq_applications_reg_no` (`registration_number`),
  UNIQUE KEY `uq_applications_year_nik` (`academic_year`, `nik`),
  UNIQUE KEY `uq_applications_year_nisn` (`academic_year`, `nisn`),
  KEY `idx_applications_status_created` (`application_status`, `created_at` DESC),
  CONSTRAINT `fk_applications_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Table: application_documents (Berkas Persyaratan Calon Siswa)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `application_documents` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `application_id` BIGINT UNSIGNED NOT NULL,
  `doc_type` ENUM('kk', 'akta', 'skl', 'foto') NOT NULL,
  `doc_label` VARCHAR(100) NOT NULL,
  `is_required` TINYINT(1) NOT NULL DEFAULT 1,
  `original_file_name` VARCHAR(255) NULL DEFAULT NULL,
  `storage_path` VARCHAR(500) NULL DEFAULT NULL,
  `doc_status` ENUM('missing', 'pending', 'valid', 'invalid') NOT NULL DEFAULT 'missing',
  `review_notes` TEXT NOT NULL,
  `uploaded_at` DATETIME NULL DEFAULT NULL,
  `reviewed_at` DATETIME NULL DEFAULT NULL,
  `reviewed_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_app_doc_type` (`application_id`, `doc_type`),
  KEY `idx_documents_status` (`doc_status`),
  CONSTRAINT `fk_documents_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_documents_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Table: announcements (Pengumuman Resmi Panitia PPDB)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `announcements` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(255) NOT NULL,
  `body` TEXT NOT NULL,
  `is_pinned` TINYINT(1) NOT NULL DEFAULT 0,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `published_at` DATETIME NULL DEFAULT NULL,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_announcements_published` (`is_published`, `is_pinned`, `published_at` DESC),
  CONSTRAINT `fk_announcements_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Table: whatsapp_logs (Log Notifikasi WhatsApp Gateway)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `whatsapp_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `message_code` VARCHAR(30) NOT NULL,
  `application_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `recipient_phone` VARCHAR(30) NOT NULL,
  `recipient_name` VARCHAR(150) NOT NULL DEFAULT '',
  `msg_type` VARCHAR(100) NOT NULL,
  `msg_content` TEXT NOT NULL,
  `delivery_status` ENUM('queued', 'sent', 'delivered', 'failed') NOT NULL DEFAULT 'delivered',
  `provider_message_id` VARCHAR(100) NULL DEFAULT NULL,
  `error_message` TEXT NULL DEFAULT NULL,
  `sent_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_whatsapp_message_code` (`message_code`),
  KEY `idx_whatsapp_created` (`created_at` DESC),
  KEY `idx_whatsapp_app` (`application_id`),
  CONSTRAINT `fk_whatsapp_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Table: audit_logs (Jejak Audit Aktivitas Sistem & Panitia)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `actor_user_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `actor_label` VARCHAR(150) NOT NULL,
  `action_description` TEXT NOT NULL,
  `entity_type` VARCHAR(50) NOT NULL DEFAULT 'application',
  `entity_code` VARCHAR(50) NULL DEFAULT NULL,
  `details_json` JSON NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_created` (`created_at` DESC),
  KEY `idx_audit_entity` (`entity_type`, `entity_code`),
  CONSTRAINT `fk_audit_actor` FOREIGN KEY (`actor_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- SEED DATA (Konversi 1:1 dari src/mocks/mockDb.js & ApplicantAnnouncements.jsx)
-- ============================================================================

-- 1. Seed Users
-- Catatan Demo Auth:
--   Admin  : panitia@smambo.sch.id / admin123
--   Siswa  : calon.siswa@demo.id   / siswa123 (dan akun pendaftar lainnya)
--   Hash bcrypt placeholder di bawah merepresentasikan password demo yang akan diverifikasi di service auth.
INSERT INTO `users` (`id`, `email`, `password_hash`, `full_name`, `phone`, `user_role`, `is_active`, `created_at`) VALUES
(1, 'panitia@smambo.sch.id', '$2b$10$DemoHashAdmin123SmamboPpdb2026xxxxxxxxxxxxxxxxxxxxxxxx', 'Panitia PPDB SMAMBO', '081100000001', 'admin', 1, '2026-10-20 08:00:00'),
(2, 'nabila.nurul@gmail.com', '$2b$10$DemoHashSiswa123SmamboPpdb2026xxxxxxxxxxxxxxxxxxxxxxxx', 'Nabila Nurul Aini', '081299887766', 'applicant', 1, '2026-10-23 11:20:00'),
(3, 'rizky.ramadhan@gmail.com', '$2b$10$DemoHashSiswa123SmamboPpdb2026xxxxxxxxxxxxxxxxxxxxxxxx', 'Muhammad Rizky Ramadhan', '085711223344', 'applicant', 1, '2026-10-23 10:10:00'),
(4, 'zahra.kirana@gmail.com', '$2b$10$DemoHashSiswa123SmamboPpdb2026xxxxxxxxxxxxxxxxxxxxxxxx', 'Zahra Putri Kirana', '081344556677', 'applicant', 1, '2026-10-22 13:40:00'),
(5, 'dimas.wicaksono@gmail.com', '$2b$10$DemoHashSiswa123SmamboPpdb2026xxxxxxxxxxxxxxxxxxxxxxxx', 'Dimas Bagus Wicaksono', '087812345678', 'applicant', 1, '2026-10-22 16:30:00'),
(6, 'calon.siswa@demo.id', '$2b$10$DemoHashSiswa123SmamboPpdb2026xxxxxxxxxxxxxxxxxxxxxxxx', 'Ahmad Faiz Pratama', '081234567890', 'applicant', 1, '2026-10-21 09:15:00')
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

-- 2. Seed PPDB Settings
INSERT INTO `ppdb_settings` (`id`, `academic_year`, `wave_name`, `quota`, `registration_open`, `start_date`, `end_date`, `school_name`, `school_address`, `school_phone`, `school_email`) VALUES
(1, '2026/2027', 'Gelombang 1', 200, 1, '2026-01-15', '2026-03-30', 'SMA Muhammadiyah Kota Bogor', 'Jl. Mayor Oking Jaya Atmaja No. 27, Kota Bogor, Jawa Barat', '(0251) 832-1234', 'ppdb@smamuhammadiyahbogor.sch.id')
ON DUPLICATE KEY UPDATE
  `academic_year` = VALUES(`academic_year`),
  `wave_name` = VALUES(`wave_name`),
  `quota` = VALUES(`quota`);

-- 3. Seed Applications (5 Pendaftar Dummy)
INSERT INTO `applications` (
  `id`, `user_id`, `registration_number`, `academic_year`, `applicant_name`, `phone`, `nik`, `nisn`,
  `gender`, `place_of_birth`, `date_of_birth`, `home_address`, `father_name`, `father_job`,
  `mother_name`, `parent_phone`, `school_origin`, `school_npsn`, `graduation_year`,
  `track`, `average_score`, `application_status`, `revision_notes`, `created_at`
) VALUES
(1, 2, 'REG-2026-0042', '2026/2027', 'Nabila Nurul Aini', '081299887766', '3271015405100001', '0105423891',
  'P', 'Bogor', '2010-05-14', 'Jl. Pahlawan No. 45, RT 02/RW 04, Empang, Bogor Selatan', 'Bambang Irawan', 'Karyawan Swasta',
  'Nurul Hidayati', '081299887766', 'SMPN 1 Kota Bogor', '20220451', 2026,
  'MIPA', 91.20, 'under_review', '', '2026-10-23 11:20:00'),
(2, 3, 'REG-2026-0041', '2026/2027', 'Muhammad Rizky Ramadhan', '085711223344', '3271022209100002', '0109283741',
  'L', 'Bogor', '2010-09-22', 'Kp. Muara RT 03/RW 01, Pasir Jaya, Bogor Barat', 'Ahmad Ramadhan', 'Wiraswasta',
  'Siti Maryam', '085711223344', 'MTs Muhammadiyah Bogor', '20278192', 2026,
  'MIPA', 92.50, 'accepted', '', '2026-10-23 10:10:00'),
(3, 4, 'REG-2026-0040', '2026/2027', 'Zahra Putri Kirana', '081344556677', '3271031803100003', '0103182940',
  'P', 'Jakarta', '2010-03-18', 'Jl. Merdeka No. 12, Ciwaringin, Bogor Tengah', 'Hendra Kirana', 'PNS',
  'Ratna Dewi', '081344556677', 'SMPN 4 Bogor', '20220454', 2026,
  'IPS', 84.00, 'needs_revision', 'File scan Kartu Keluarga buram dan tidak terbaca jelas. Harap unggah ulang dokumen yang tajam/asli.', '2026-10-22 13:40:00'),
(4, 5, 'REG-2026-0039', '2026/2027', 'Dimas Bagus Wicaksono', '087812345678', '3271040907100004', '0107094821',
  'L', 'Bogor', '2010-07-09', 'Perum Yasmin Sektor 3 No. 18, Curugmekar, Bogor Barat', 'Bagus Wicaksono', 'Karyawan BUMN',
  'Endang Lestari', '087812345678', 'SMP IT Al-Madinah', '20271092', 2026,
  'IPS', 88.50, 'submitted', '', '2026-10-22 16:30:00'),
(5, 6, 'REG-2026-0038', '2026/2027', 'Ahmad Faiz Pratama', '081234567890', '3271051501100005', '0101158293',
  'L', 'Bogor', '2010-01-15', 'Jl. Pemuda No. 22, Tanah Sareal, Kota Bogor', 'Ir. Pratama Kusuma', 'Wiraswasta',
  'Dra. Fatimah Zahra', '081234567890', 'SMPN 2 Kota Bogor', '20220452', 2026,
  'MIPA', 89.00, 'draft', '', '2026-10-21 09:15:00')
ON DUPLICATE KEY UPDATE `applicant_name` = VALUES(`applicant_name`);

-- 4. Seed Application Documents (20 Dokumen untuk 5 Pendaftar)
INSERT INTO `application_documents` (
  `application_id`, `doc_type`, `doc_label`, `is_required`, `original_file_name`, `storage_path`, `doc_status`, `review_notes`, `uploaded_at`
) VALUES
-- REG-2026-0042 (Nabila)
(1, 'kk', 'Kartu Keluarga', 1, 'scan_kk_nabila.pdf', 'uploads/REG-2026-0042/kk/scan_kk_nabila.pdf', 'valid', '', '2026-10-23 11:25:00'),
(1, 'akta', 'Akta Kelahiran', 1, 'akta_nabila.pdf', 'uploads/REG-2026-0042/akta/akta_nabila.pdf', 'valid', '', '2026-10-23 11:26:00'),
(1, 'skl', 'Ijazah / SKL SMP', 1, 'skl_smpn1_nabila.pdf', 'uploads/REG-2026-0042/skl/skl_smpn1_nabila.pdf', 'pending', '', '2026-10-23 11:28:00'),
(1, 'foto', 'Pas Foto 3x4', 1, 'foto_nabila_formal.jpg', 'uploads/REG-2026-0042/foto/foto_nabila_formal.jpg', 'valid', '', '2026-10-23 11:24:00'),
-- REG-2026-0041 (Rizky)
(2, 'kk', 'Kartu Keluarga', 1, 'kk_rizky.pdf', 'uploads/REG-2026-0041/kk/kk_rizky.pdf', 'valid', '', '2026-10-23 10:12:00'),
(2, 'akta', 'Akta Kelahiran', 1, 'akta_rizky.pdf', 'uploads/REG-2026-0041/akta/akta_rizky.pdf', 'valid', '', '2026-10-23 10:13:00'),
(2, 'skl', 'Ijazah / SKL SMP', 1, 'skl_mts_muhammadiyah.pdf', 'uploads/REG-2026-0041/skl/skl_mts_muhammadiyah.pdf', 'valid', '', '2026-10-23 10:14:00'),
(2, 'foto', 'Pas Foto 3x4', 1, 'foto_rizky.jpg', 'uploads/REG-2026-0041/foto/foto_rizky.jpg', 'valid', '', '2026-10-23 10:11:00'),
-- REG-2026-0040 (Zahra)
(3, 'kk', 'Kartu Keluarga', 1, 'scan_kk_buram.jpg', 'uploads/REG-2026-0040/kk/scan_kk_buram.jpg', 'invalid', 'File scan Kartu Keluarga buram dan tidak terbaca jelas.', '2026-10-22 13:45:00'),
(3, 'akta', 'Akta Kelahiran', 1, 'akta_zahra.pdf', 'uploads/REG-2026-0040/akta/akta_zahra.pdf', 'valid', '', '2026-10-22 13:46:00'),
(3, 'skl', 'Ijazah / SKL SMP', 1, 'skl_zahra.pdf', 'uploads/REG-2026-0040/skl/skl_zahra.pdf', 'valid', '', '2026-10-22 13:47:00'),
(3, 'foto', 'Pas Foto 3x4', 1, 'foto_zahra.jpg', 'uploads/REG-2026-0040/foto/foto_zahra.jpg', 'valid', '', '2026-10-22 13:44:00'),
-- REG-2026-0039 (Dimas)
(4, 'kk', 'Kartu Keluarga', 1, 'kk_dimas.pdf', 'uploads/REG-2026-0039/kk/kk_dimas.pdf', 'pending', '', '2026-10-22 16:35:00'),
(4, 'akta', 'Akta Kelahiran', 1, 'akta_dimas.pdf', 'uploads/REG-2026-0039/akta/akta_dimas.pdf', 'pending', '', '2026-10-22 16:36:00'),
(4, 'skl', 'Ijazah / SKL SMP', 1, 'skl_dimas.pdf', 'uploads/REG-2026-0039/skl/skl_dimas.pdf', 'pending', '', '2026-10-22 16:37:00'),
(4, 'foto', 'Pas Foto 3x4', 1, 'pasfoto_dimas.jpg', 'uploads/REG-2026-0039/foto/pasfoto_dimas.jpg', 'pending', '', '2026-10-22 16:34:00'),
-- REG-2026-0038 (Ahmad Faiz)
(5, 'kk', 'Kartu Keluarga', 1, 'scan_kk_asli.pdf', 'uploads/REG-2026-0038/kk/scan_kk_asli.pdf', 'valid', '', '2026-10-21 09:20:00'),
(5, 'akta', 'Akta Kelahiran', 1, 'akta_kelahiran.pdf', 'uploads/REG-2026-0038/akta/akta_kelahiran.pdf', 'valid', '', '2026-10-21 09:22:00'),
(5, 'skl', 'Ijazah / SKL SMP', 1, NULL, NULL, 'missing', '', NULL),
(5, 'foto', 'Pas Foto 3x4', 1, 'pas_foto_formal.jpg', 'uploads/REG-2026-0038/foto/pas_foto_formal.jpg', 'valid', '', '2026-10-21 09:18:00')
ON DUPLICATE KEY UPDATE `doc_status` = VALUES(`doc_status`);

-- 5. Seed Announcements (3 Pengumuman dari ApplicantAnnouncements.jsx)
INSERT INTO `announcements` (`id`, `title`, `body`, `is_pinned`, `is_published`, `published_at`, `created_by`) VALUES
(1, 'Pembukaan Pendaftaran PPDB Gelombang 1 TP. 2026/2027', 'Pendaftaran gelombang 1 dibuka secara online untuk seluruh calon peserta didik baru. Dapatkan keringanan biaya pendaftaran bagi 50 pendaftar pertama.', 1, 1, '2026-01-15 08:00:00', 1),
(2, 'Ketentuan dan Panduan Scan Berkas Dokumen', 'Pastikan dokumen yang diunggah terbaca dengan jelas dan tidak buram untuk mempercepat proses verifikasi oleh tim panitia.', 0, 1, '2026-01-20 09:00:00', 1),
(3, 'Layanan Bantuan dan Helpdesk WhatsApp PPDB', 'Jika mengalami kendala pengisian formulir, silakan hubungi tim helpdesk panitia melalui nomor WhatsApp resmi pada hari kerja pukul 08:00 - 15:00 WIB.', 0, 1, '2026-01-25 10:00:00', 1)
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

-- 6. Seed WhatsApp Logs (4 Log dari mockDb.js)
INSERT INTO `whatsapp_logs` (
  `id`, `message_code`, `application_id`, `recipient_phone`, `recipient_name`, `msg_type`, `msg_content`, `delivery_status`, `sent_at`, `created_at`
) VALUES
(1, 'MSG-0092', 1, '081299887766', 'Nabila Nurul Aini', 'Konfirmasi Pendaftaran', 'Terima kasih telah mendaftar di SMA Muhammadiyah Bogor. No. Pendaftaran: REG-2026-0042.', 'delivered', '2026-10-23 11:21:00', '2026-10-23 11:21:00'),
(2, 'MSG-0091', 2, '085711223344', 'Muhammad Rizky Ramadhan', 'Notifikasi Hasil Seleksi', 'Selamat! Berdasarkan hasil seleksi, Anda dinyatakan DITERIMA di SMA Muhammadiyah Kota Bogor.', 'delivered', '2026-10-23 10:15:00', '2026-10-23 10:15:00'),
(3, 'MSG-0090', 3, '081344556677', 'Zahra Putri Kirana', 'Permintaan Perbaikan Berkas', 'Pemberitahuan: Scan Kartu Keluarga Anda tidak terbaca. Harap lakukan upload ulang berkas melalui portal.', 'delivered', '2026-10-22 14:00:00', '2026-10-22 14:00:00'),
(4, 'MSG-0089', 4, '087812345678', 'Dimas Bagus Wicaksono', 'Konfirmasi Pengajuan Berkas', 'Berkas pendaftaran Anda telah berhasil diserahkan ke panitia untuk tahap verifikasi dokumen.', 'delivered', '2026-10-22 16:38:00', '2026-10-22 16:38:00')
ON DUPLICATE KEY UPDATE `delivery_status` = VALUES(`delivery_status`);

-- 7. Seed Audit Logs (3 Log dari mockDb.js)
INSERT INTO `audit_logs` (`id`, `actor_user_id`, `actor_label`, `action_description`, `entity_type`, `entity_code`, `created_at`) VALUES
(1, 1, 'Panitia PPDB (adm_01)', 'Menetapkan hasil seleksi REG-2026-0041 menjadi DITERIMA', 'application', 'REG-2026-0041', '2026-10-23 10:15:00'),
(2, 1, 'Panitia PPDB (adm_01)', 'Mengirim catatan revisi berkas ke REG-2026-0040', 'application', 'REG-2026-0040', '2026-10-22 14:00:00'),
(3, NULL, 'Sistem', 'Nomor registrasi REG-2026-0042 diterbitkan untuk Nabila Nurul Aini', 'application', 'REG-2026-0042', '2026-10-23 11:20:00')
ON DUPLICATE KEY UPDATE `action_description` = VALUES(`action_description`);

SET FOREIGN_KEY_CHECKS = 1;

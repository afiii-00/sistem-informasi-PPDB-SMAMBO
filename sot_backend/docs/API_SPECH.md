,m            

# REST API Specification — Backend PPDB SMAMBO (`API_SPECH.md`)

**Base URL:** `http://localhost:5000/api/v1`
**Content-Type:** `application/json` (kecuali endpoint unggah berkas: `multipart/form-data`, dan ekspor CSV: `text/csv`)
**Autentikasi:** `Authorization: Bearer <jwt_token>`

---

## 1. Standard Response Envelope

Seluruh endpoint JSON wajib mengembalikan struktur envelope berikut:

### Success Response

```json
{
  "success": true,
  "message": "Data pendaftar berhasil diambil",
  "data": {},
  "meta": null
}
```

### Error Response

```json
{
  "success": false,
  "message": "Catatan revisi wajib diisi",
  "data": null,
  "meta": {
    "code": "VALIDATION_ERROR",
    "errors": [
      { "field": "notes", "message": "Catatan revisi minimal 5 karakter" }
    ]
  }
}
```

### HTTP Status Codes

| Code    | Makna                 | Penggunaan                                                  |
| :------ | :-------------------- | :---------------------------------------------------------- |
| `200` | OK                    | Request GET/PATCH/POST aksi bisnis berhasil                 |
| `201` | Created               | Registrasi akun atau pembuatan resource baru berhasil       |
| `400` | Bad Request           | Format request / parameter tidak valid                      |
| `401` | Unauthorized          | Token tidak ada, kadaluarsa, atau kredensial salah          |
| `403` | Forbidden             | Role tidak diizinkan atau mengakses data milik user lain    |
| `404` | Not Found             | Resource (registrasi/dokumen/pesan) tidak ditemukan         |
| `409` | Conflict              | Duplikasi data unik (Email, NIK, atau NISN sudah terdaftar) |
| `422` | Unprocessable Entity  | Pelanggaran aturan bisnis / transisi status tidak valid     |
| `500` | Internal Server Error | Kesalahan server atau kegagalan database tak terduga        |

---

## 2. Health Check

### `GET /api/v1/health`

Memeriksa status aplikasi Express dan konektivitas pool MySQL. *(Publik)*

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "PPDB SMAMBO Backend is healthy",
  "data": {
    "status": "ok",
    "database": "connected",
    "timestamp": "2026-10-23T12:00:00.000Z"
  },
  "meta": null
}
```

---

## 3. Authentication (`/auth`)

### `POST /api/v1/auth/register`

Registrasi akun calon siswa baru. Secara atomik membuat `users`, `applications` (`draft`, nomor `REG-YYYY-XXXX`), 4 slot `application_documents` (`missing`), log WhatsApp selamat datang, dan `audit_logs`.

**Request Body:**

```json
{
  "name": "Ahmad Faiz Pratama",
  "email": "calon.siswa@demo.id",
  "phone": "081234567890",
  "password": "Password123!"
}
```

**Response `201 Created`:**

```json
{
  "success": true,
  "message": "Registrasi akun berhasil",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 6,
      "name": "Ahmad Faiz Pratama",
      "email": "calon.siswa@demo.id",
      "phone": "081234567890",
      "role": "applicant",
      "registrationNumber": "REG-2026-0038",
      "status": "draft"
    }
  },
  "meta": null
}
```

### `POST /api/v1/auth/login`

Login untuk **Calon Siswa** (`role: "applicant"`, identifier dapat berupa `email`, `phone`, atau `registrationNumber`) maupun **Panitia Admin** (`role: "admin"`, identifier berupa `email`).

**Request Body:**

```json
{
  "role": "applicant",
  "identifier": "nabila.nurul@gmail.com",
  "password": "siswa123"
}
```

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Login berhasil",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 2,
      "name": "Nabila Nurul Aini",
      "email": "nabila.nurul@gmail.com",
      "phone": "081299887766",
      "role": "applicant",
      "registrationNumber": "REG-2026-0042",
      "status": "under_review"
    }
  },
  "meta": null
}
```

### `GET /api/v1/auth/me`

Mengambil profil user yang sedang login. *(Auth: Bearer JWT)*

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Profil pengguna berhasil diambil",
  "data": {
    "id": 1,
    "name": "Panitia PPDB SMAMBO",
    "email": "panitia@smambo.sch.id",
    "phone": "081100000001",
    "role": "admin"
  },
  "meta": null
}
```

---

## 4. Public Endpoints (`/public`)

### `GET /api/v1/public/info`

Mengambil konfigurasi PPDB aktif untuk halaman Landing & Info Publik.

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Informasi PPDB berhasil diambil",
  "data": {
    "academicYear": "2026/2027",
    "waveName": "Gelombang 1",
    "quota": 200,
    "registrationOpen": true,
    "startDate": "2026-01-15",
    "endDate": "2026-03-30",
    "schoolName": "SMA Muhammadiyah Kota Bogor",
    "schoolAddress": "Jl. Mayor Oking Jaya Atmaja No. 27, Kota Bogor, Jawa Barat",
    "schoolPhone": "(0251) 832-1234",
    "schoolEmail": "ppdb@smamuhammadiyahbogor.sch.id"
  },
  "meta": null
}
```

### `GET /api/v1/public/announcements`

Mengambil daftar pengumuman yang berstatus `is_published = 1` (diurutkan `is_pinned DESC, published_at DESC`).

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Daftar pengumuman berhasil diambil",
  "data": [
    {
      "id": 1,
      "title": "Pembukaan Pendaftaran PPDB Gelombang 1 TP. 2026/2027",
      "body": "Pendaftaran gelombang 1 dibuka secara online untuk seluruh calon peserta didik baru. Dapatkan keringanan biaya pendaftaran bagi 50 pendaftar pertama.",
      "isPinned": true,
      "publishedAt": "2026-01-15T08:00:00.000Z"
    }
  ],
  "meta": { "total": 3 }
}
```

---

## 5. Applicant Portal (`/applications`) — *Role: `applicant`*

### `GET /api/v1/applications/me`

Mengambil data pendaftaran lengkap beserta 4 status dokumen milik calon siswa yang sedang login.

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Data pendaftaran berhasil diambil",
  "data": {
    "id": "REG-2026-0042",
    "registrationNumber": "REG-2026-0042",
    "name": "Nabila Nurul Aini",
    "email": "nabila.nurul@gmail.com",
    "phone": "081299887766",
    "gender": "P",
    "pob": "Bogor",
    "dob": "2010-05-14",
    "nik": "3271015405100001",
    "nisn": "0105423891",
    "address": "Jl. Pahlawan No. 45, RT 02/RW 04, Empang, Bogor Selatan",
    "fatherName": "Bambang Irawan",
    "fatherJob": "Karyawan Swasta",
    "motherName": "Nurul Hidayati",
    "parentPhone": "081299887766",
    "schoolOrigin": "SMPN 1 Kota Bogor",
    "schoolNpsn": "20220451",
    "gradYear": "2026",
    "track": "MIPA",
    "avgScore": 91.2,
    "status": "under_review",
    "revisionNotes": "",
    "createdAt": "2026-10-23T11:20:00.000Z",
    "documents": [
      {
        "id": "kk",
        "name": "Kartu Keluarga",
        "required": true,
        "fileName": "scan_kk_nabila.pdf",
        "status": "valid",
        "uploadedAt": "2026-10-23T11:25:00.000Z",
        "revisionNotes": ""
      },
      {
        "id": "skl",
        "name": "Ijazah / SKL SMP",
        "required": true,
        "fileName": "skl_smpn1_nabila.pdf",
        "status": "pending",
        "uploadedAt": "2026-10-23T11:28:00.000Z",
        "revisionNotes": ""
      }
    ]
  },
  "meta": null
}
```

### `PATCH /api/v1/applications/:registrationNumber`

Menyimpan draf/pembaruan formulir biodata calon siswa. Hanya diizinkan jika `status` masih `draft` atau `needs_revision`.

**Request Body:**

```json
{
  "name": "Ahmad Faiz Pratama",
  "nik": "3271051501100005",
  "nisn": "0101158293",
  "gender": "L",
  "pob": "Bogor",
  "dob": "2010-01-15",
  "address": "Jl. Pemuda No. 22, Tanah Sareal, Kota Bogor",
  "fatherName": "Ir. Pratama Kusuma",
  "fatherJob": "Wiraswasta",
  "motherName": "Dra. Fatimah Zahra",
  "parentPhone": "081234567890",
  "schoolOrigin": "SMPN 2 Kota Bogor",
  "schoolNpsn": "20220452",
  "gradYear": "2026",
  "track": "MIPA"
}
```

**Response `200 OK`:** Mengembalikan objek aplikasi yang telah diperbarui (format sama dengan `GET /applications/me`).

### `POST /api/v1/applications/:registrationNumber/documents/:docType`

Mengunggah berkas persyaratan (`docType`: `kk` | `akta` | `skl` | `foto`). Format `multipart/form-data` dengan field `file` (PDF/JPG/PNG, maks 2 MB). Mengubah `doc_status` menjadi `pending`.

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Dokumen Ijazah / SKL SMP berhasil diunggah",
  "data": {
    "id": "skl",
    "name": "Ijazah / SKL SMP",
    "fileName": "skl_ahmad_faiz.pdf",
    "status": "pending",
    "uploadedAt": "2026-10-24T09:00:00.000Z"
  },
  "meta": null
}
```

### `POST /api/v1/applications/:registrationNumber/submit`

Mengajukan formulir pendaftaran secara final (`draft` / `needs_revision` -> `submitted`). Memvalidasi kelengkapan `name`, `nik` (16 digit), `nisn` (10 digit), `schoolOrigin`, dan membuat log WhatsApp + Audit Log.

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Pendaftaran berhasil diajukan ke panitia PPDB",
  "data": {
    "registrationNumber": "REG-2026-0038",
    "status": "submitted"
  },
  "meta": null
}
```

---

## 6. Admin Portal (`/admin`) — *Role: `admin`*

### `GET /api/v1/admin/dashboard`

Mengambil ringkasan statistik dashboard panitia.

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Ringkasan dashboard berhasil diambil",
  "data": {
    "stats": {
      "totalApplicants": 5,
      "waitingVerification": 2,
      "needsRevision": 1,
      "accepted": 1,
      "quota": 200,
      "quotaPercent": 3
    },
    "recentApplicants": [],
    "recentWhatsAppLogs": []
  },
  "meta": null
}
```

### `GET /api/v1/admin/applicants`

Mengambil daftar pendaftar dengan dukungan pencarian & filter.

- **Query Params:** `search` (nama, No. REG, asal sekolah, HP), `status` (`draft`|`submitted`|`under_review`|`needs_revision`|`accepted`|`rejected`), `track` (`MIPA`|`IPS`), `page` (default `1`), `limit` (default `20`).

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Daftar pendaftar berhasil diambil",
  "data": [
    {
      "id": "REG-2026-0042",
      "name": "Nabila Nurul Aini",
      "email": "nabila.nurul@gmail.com",
      "phone": "081299887766",
      "schoolOrigin": "SMPN 1 Kota Bogor",
      "track": "MIPA",
      "avgScore": 91.2,
      "status": "under_review",
      "createdAt": "2026-10-23T11:20:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 5,
    "totalPages": 1
  }
}
```

### `GET /api/v1/admin/applicants/:registrationNumber`

Mengambil detail lengkap pendaftar beserta seluruh dokumennya.

### `PATCH /api/v1/admin/applicants/:registrationNumber/documents/:docType`

Memverifikasi satu dokumen tertentu (`valid` atau `invalid`).

**Request Body:**

```json
{
  "status": "invalid",
  "reviewNotes": "Scan Kartu Keluarga buram dan terpotong."
}
```

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Status dokumen berhasil diperbarui",
  "data": {
    "id": "kk",
    "status": "invalid",
    "reviewNotes": "Scan Kartu Keluarga buram dan terpotong."
  },
  "meta": null
}
```

### `POST /api/v1/admin/applicants/:registrationNumber/approve-documents`

Menyetujui seluruh dokumen (`valid`) dan mengubah status pendaftaran menjadi `under_review` (hanya jika 4 dokumen wajib sudah terunggah). Otomatis mencatat `whatsapp_logs` dan `audit_logs`.

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Seluruh dokumen ditandai valid dan masuk tahap review akhir",
  "data": {
    "registrationNumber": "REG-2026-0039",
    "status": "under_review"
  },
  "meta": null
}
```

### `POST /api/v1/admin/applicants/:registrationNumber/request-revision`

Mengembalikan berkas ke calon siswa (`needs_revision`) dengan catatan wajib.

**Request Body:**

```json
{
  "notes": "File scan Kartu Keluarga buram dan tidak terbaca jelas. Harap unggah ulang dokumen yang tajam/asli."
}
```

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Permintaan revisi berkas berhasil dikirim",
  "data": {
    "registrationNumber": "REG-2026-0040",
    "status": "needs_revision",
    "revisionNotes": "File scan Kartu Keluarga buram dan tidak terbaca jelas. Harap unggah ulang dokumen yang tajam/asli."
  },
  "meta": null
}
```

### `POST /api/v1/admin/applicants/:registrationNumber/result`

Menetapkan hasil seleksi akhir (`accepted` atau `rejected`). Hanya diizinkan jika status saat ini `under_review`.

**Request Body:**

```json
{
  "result": "accepted"
}
```

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Hasil seleksi berhasil ditetapkan: DITERIMA",
  "data": {
    "registrationNumber": "REG-2026-0041",
    "status": "accepted"
  },
  "meta": null
}
```

---

## 7. Reports, Settings, WhatsApp & Audit Logs (`/admin`)

### `GET /api/v1/admin/reports`

Mengambil rekap data laporan pendaftar berdasarkan query `?type=all|accepted|needs_revision|waiting`.

### `GET /api/v1/admin/reports/export`

Mengunduh file CSV (`Content-Type: text/csv; charset=utf-8`) berdasarkan `?type=all|accepted|needs_revision|waiting` dengan sanitasi *CSV formula injection* (menambahkan prefix `'` jika sel diawali `=`, `+`, `-`, `@`, `\t`, `\r`).

### `GET /api/v1/admin/settings` & `PUT /api/v1/admin/settings`

Membaca atau memperbarui konfigurasi `ppdb_settings` (kuota, gelombang, status buka/tutup, tanggal, kontak sekolah).

**Request Body (`PUT`):**

```json
{
  "academicYear": "2026/2027",
  "waveName": "Gelombang 1",
  "quota": 200,
  "registrationOpen": true,
  "startDate": "2026-01-15",
  "endDate": "2026-03-30",
  "schoolName": "SMA Muhammadiyah Kota Bogor",
  "schoolAddress": "Jl. Mayor Oking Jaya Atmaja No. 27, Kota Bogor, Jawa Barat",
  "schoolPhone": "(0251) 832-1234",
  "schoolEmail": "ppdb@smamuhammadiyahbogor.sch.id"
}
```

### `GET /api/v1/admin/whatsapp-logs`

Mengambil daftar log pesan WhatsApp Gateway (mendukung `?status=delivered|failed|queued`).

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Log WhatsApp berhasil diambil",
  "data": [
    {
      "id": "MSG-0092",
      "applicantId": "REG-2026-0042",
      "recipient": "081299887766",
      "name": "Nabila Nurul Aini",
      "type": "Konfirmasi Pendaftaran",
      "content": "Terima kasih telah mendaftar di SMA Muhammadiyah Bogor. No. Pendaftaran: REG-2026-0042.",
      "status": "delivered",
      "createdAt": "2026-10-23T11:21:00.000Z"
    }
  ],
  "meta": { "total": 4 }
}
```

### `POST /api/v1/admin/whatsapp-logs/:messageCode/retry`

Mengirim ulang pesan WhatsApp yang gagal/tertunda (`MSG-0092`, dll) dan mengubah status menjadi `delivered`.

### `GET /api/v1/admin/audit-logs`

Mengambil jejak audit aktivitas sistem dan panitia (terbaru lebih dulu, default limit 100).

**Response `200 OK`:**

```json
{
  "success": true,
  "message": "Audit log berhasil diambil",
  "data": [
    {
      "id": 1,
      "actor": "Panitia PPDB (adm_01)",
      "action": "Menetapkan hasil seleksi REG-2026-0041 menjadi DITERIMA",
      "entityType": "application",
      "entityCode": "REG-2026-0041",
      "createdAt": "2026-10-23T10:15:00.000Z"
    }
  ],
  "meta": { "total": 3 }
}
```

### `GET /api/v1/admin/announcements`, `POST`, `PATCH /:id`, `DELETE /:id`

CRUD pengumuman resmi panitia PPDB (`title`, `body`, `isPinned`, `isPublished`).

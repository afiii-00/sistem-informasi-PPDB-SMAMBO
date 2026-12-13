import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { CheckCircle2, Clock, ArrowRight, Printer } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthContext';
import { applicantData } from '../../services/applicantData';
import { Link } from 'react-router-dom';

export function ApplicantStatus() {
  const { user } = useAuth();
  const [applicant, setApplicant] = useState(null);
  const [dataError, setDataError] = useState('');

  useEffect(() => {
    let active = true;
    if (user?.registrationNumber) {
      applicantData.getApplicantById(user.registrationNumber).then((data) => {
        if (active) setApplicant(data);
      }).catch(() => {
        if (active) setDataError('Status pendaftaran gagal dimuat. Muat ulang halaman untuk mencoba kembali.');
      });
    }
    return () => { active = false; };
  }, [user]);

  const status = applicant?.status || user?.status || 'draft';
  const regNo = applicant?.id || user?.registrationNumber || 'REG-2026-0001';

  const isDraft = status === 'draft';
  const isSubmitted = status === 'submitted';
  const isUnderReview = status === 'under_review';
  const isRevision = status === 'needs_revision';
  const isAccepted = status === 'accepted';
  const isRejected = status === 'rejected';

  const escapeHtml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const handlePrintProof = () => {
    const statusLabels = {
      draft: 'Draf Formulir',
      submitted: 'Menunggu Verifikasi Panitia',
      under_review: 'Berkas Valid (Dalam Seleksi)',
      needs_revision: 'Perlu Perbaikan Berkas',
      accepted: 'DITERIMA',
      rejected: 'TIDAK DITERIMA',
    };
    const docStatusLabels = {
      missing: 'Belum Diunggah',
      pending: 'Menunggu Verifikasi',
      valid: 'Valid',
      invalid: 'Perlu Perbaikan',
    };

    const docRowsHtml = (applicant?.documents || [])
      .map(
        (doc) => `
          <tr>
            <td>${escapeHtml(doc.name)}</td>
            <td>${escapeHtml(doc.fileName || '-')}</td>
            <td>${escapeHtml(docStatusLabels[doc.status] || doc.status)}</td>
          </tr>
        `,
      )
      .join('');

    const printedAt = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short' }).format(new Date());
    const proofTitle = isAccepted ? 'BUKTI KELULUSAN SELEKSI PPDB' : 'BUKTI PENDAFTARAN PESERTA DIDIK BARU';

    const printWindow = window.open('', '_blank', 'width=860,height=720');
    if (!printWindow) {
      alert('Izinkan pop-up browser untuk mencetak bukti pendaftaran.');
      return;
    }

    printWindow.document.write(`
      <!doctype html>
      <html lang="id">
        <head>
          <meta charset="utf-8" />
          <title>${escapeHtml(proofTitle)} - ${escapeHtml(regNo)}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; }
            .header { border-bottom: 3px double #0b1f46; padding-bottom: 14px; margin-bottom: 20px; text-align: center; }
            .header h1 { margin: 0; font-size: 18px; color: #0b1f46; }
            .header p { margin: 4px 0 0; font-size: 12px; color: #475569; }
            .doc-title { text-align: center; font-size: 15px; font-weight: 700; margin: 18px 0; text-decoration: underline; }
            .reg-box { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 12px 16px; border-radius: 6px; margin-bottom: 18px; display: flex; justify-content: space-between; font-size: 13px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
            th { background: #f8fafc; width: 32%; }
            .footer { margin-top: 28px; display: flex; justify-content: space-between; font-size: 12px; color: #475569; }
            .sign { text-align: center; width: 220px; }
            .sign-space { height: 64px; }
            @media print { body { margin: 16px; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>SMA MUHAMMADIYAH KOTA BOGOR (SMAMBO)</h1>
            <p>Jl. Mayor Oking Jaya Atmaja No. 27, Kota Bogor · Telp: (0251) 832-1234 · Tahun Pelajaran 2026/2027</p>
          </div>
          <div class="doc-title">${escapeHtml(proofTitle)}</div>
          <div class="reg-box">
            <div><strong>No. Registrasi:</strong> ${escapeHtml(regNo)}</div>
            <div><strong>Status:</strong> ${escapeHtml(statusLabels[status] || status)}</div>
          </div>
          <table>
            <tr><th>Nama Lengkap</th><td>${escapeHtml(applicant?.name || user?.name || '-')}</td></tr>
            <tr><th>NIK / NISN</th><td>${escapeHtml(applicant?.nik || '-')} / ${escapeHtml(applicant?.nisn || '-')}</td></tr>
            <tr><th>Tempat, Tanggal Lahir</th><td>${escapeHtml(applicant?.pob || '-')}, ${escapeHtml(applicant?.dob || '-')}</td></tr>
            <tr><th>Asal Sekolah</th><td>${escapeHtml(applicant?.schoolOrigin || '-')}</td></tr>
            <tr><th>Peminatan</th><td>${escapeHtml(applicant?.track || '-')}</td></tr>
            <tr><th>No. HP / WhatsApp</th><td>${escapeHtml(applicant?.phone || user?.phone || '-')}</td></tr>
            <tr><th>Alamat</th><td>${escapeHtml(applicant?.address || '-')}</td></tr>
          </table>
          <table>
            <thead>
              <tr><th>Dokumen Persyaratan</th><th>Nama File</th><th>Status</th></tr>
            </thead>
            <tbody>${docRowsHtml}</tbody>
          </table>
          <div class="footer">
            <div>Dicetak pada: ${escapeHtml(printedAt)}</div>
            <div class="sign">
              <div>Panitia PPDB SMAMBO</div>
              <div class="sign-space"></div>
              <div><strong>Sekretariat PPDB</strong></div>
            </div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const timeline = [
    {
      title: 'Pembuatan Akun PPDB',
      date: '23 Oktober 2026',
      done: true,
      desc: 'Akun pendaftar berhasil dibuat dan diverifikasi.',
    },
    {
      title: 'Pengisian Formulir Biodata',
      date: isDraft ? 'Belum Selesai' : 'Selesai Diajukan',
      done: !isDraft,
      desc: isDraft ? 'Silakan lengkapi formulir pendaftaran.' : 'Data calon siswa dan asal sekolah telah tercatat.',
    },
    {
      title: 'Unggah Berkas Persyaratan',
      date: isDraft ? 'Menunggu' : 'Lengkap',
      done: !isDraft,
      desc: 'Berkas Kartu Keluarga, Akta Kelahiran, dan dokumen wajib.',
    },
    {
      title: 'Verifikasi Berkas oleh Panitia',
      date: isUnderReview || isAccepted || isRejected ? 'Selesai Diverifikasi' : isRevision ? 'Perlu Perbaikan' : 'Dalam Antrean',
      done: isUnderReview || isAccepted || isRejected,
      warning: isRevision,
      desc: isRevision ? `Catatan Panitia: ${applicant?.revisionNotes || 'Harap periksa berkas'}` : 'Pemeriksaan kesesuaian dokumen resmi.',
    },
    {
      title: 'Penetapan Hasil Seleksi',
      date: isAccepted ? 'Diterima' : isRejected ? 'Belum Lolos' : 'Menunggu Jadwal Pengumuman',
      done: isAccepted || isRejected,
      desc: isAccepted
        ? 'Selamat! Anda dinyatakan DITERIMA di SMA Muhammadiyah Kota Bogor.'
        : isRejected
        ? 'Terima kasih atas partisipasi Anda.'
        : 'Pengumuman resmi sesuai jadwal kalender PPDB.',
    },
  ];

  return (
    <div>
      {dataError && <Alert variant="danger" style={{ marginBottom: '20px' }}>{dataError}</Alert>}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'var(--color-brand-950)', margin: 0 }}>
          Pelacakan Status Resmi Pendaftaran
        </h1>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginTop: '4px' }}>
          Pantau proses verifikasi dokumen dan pengumuman hasil seleksi peserta didik baru.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
        {/* Status Card Summary */}
        <Card title="Status Pendaftaran Terkini">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Nomor Registrasi:</span>
              <span style={{ fontSize: '1.05rem', fontWeight: '800', color: 'var(--color-brand-700)' }}>{regNo}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Tahapan Saat Ini:</span>
              <StatusBadge status={status} />
            </div>

            {!isDraft && (
              <div style={{ paddingTop: '8px' }}>
                <Button variant="outline" size="sm" icon={Printer} onClick={handlePrintProof} style={{ width: '100%' }}>
                  {isAccepted ? 'Cetak Bukti Kelulusan' : 'Cetak Bukti Pendaftaran'}
                </Button>
              </div>
            )}
          </div>

          <div style={{ marginTop: '24px' }}>
            {isDraft && (
              <Alert variant="warning" title="Pendaftaran Belum Diajukan">
                Formulir Anda masih berstatus draf. Silakan selesaikan pengisian dan ajukan formulir agar masuk antrean verifikasi.
                <div style={{ marginTop: '12px' }}>
                  <Link to="/applicant/registration">
                    <Button variant="primary" size="sm" icon={ArrowRight}>
                      Lanjutkan Formulir
                    </Button>
                  </Link>
                </div>
              </Alert>
            )}

            {isSubmitted && (
              <Alert variant="info" title="Menunggu Pemeriksaan Panitia">
                Formulir Anda telah terkirim. Panitia PPDB sedang menjadwalkan pemeriksaan keabsahan dokumen persyaratan.
              </Alert>
            )}

            {isUnderReview && (
              <Alert variant="info" title="Sedang Diverifikasi">
                Seluruh dokumen persyaratan Anda telah diverifikasi valid. Anda tinggal menunggu penetapan hasil seleksi.
              </Alert>
            )}

            {isRevision && (
              <Alert variant="danger" title="Tindakan Diperlukan: Perbaikan Berkas">
                Panitia meminta Anda memperbaiki dokumen dengan catatan:{' '}
                <strong>"{applicant?.revisionNotes}"</strong>
                <div style={{ marginTop: '12px' }}>
                  <Link to="/applicant/documents">
                    <Button variant="destructive" size="sm" icon={ArrowRight}>
                      Perbaiki Berkas Sekarang
                    </Button>
                  </Link>
                </div>
              </Alert>
            )}

            {isAccepted && (
              <Alert variant="success" title="Selamat! Anda Dinyatakan Diterima">
                Calon peserta didik dinyatakan <strong>DITERIMA</strong> pada Program Peminatan {applicant?.track || 'MIPA'} SMA Muhammadiyah Kota Bogor TP. 2026/2027. Silakan hubungi sekretariat PPDB atau datang ke sekolah untuk daftar ulang.
              </Alert>
            )}

            {isRejected && (
              <Alert variant="danger" title="Hasil Seleksi">
                Mohon maaf, berdasarkan kuota daya tampung dan hasil seleksi, Anda belum dapat kami terima di gelombang ini.
              </Alert>
            )}
          </div>
        </Card>

        {/* Timeline Progression */}
        <Card title="Riwayat Aktivitas & Alur Pendaftaran">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '16px' }}>
            {timeline.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <div
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: item.done
                      ? 'var(--color-success)'
                      : item.warning
                      ? 'var(--color-warning)'
                      : 'var(--color-border)',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: '2px',
                  }}
                >
                  {item.done ? (
                    <CheckCircle2 size={16} />
                  ) : item.warning ? (
                    <AlertTriangle size={16} />
                  ) : (
                    <Clock size={16} />
                  )}
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <h4 style={{ fontSize: '0.925rem', fontWeight: '700', color: item.done || item.warning ? 'var(--color-text)' : 'var(--color-text-muted)', margin: 0 }}>
                      {item.title}
                    </h4>
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                      {item.date}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.825rem', color: 'var(--color-text-secondary)', marginTop: '3px', marginBottom: 0, lineHeight: 1.4 }}>
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { Textarea } from '../../components/ui/FormField';
import { Alert } from '../../components/ui/Alert';
import { AlertTriangle, Eye, CheckCircle, Download } from 'lucide-react';
import { adminData } from '../../services/adminData';

export function AdminVerification() {
  const [applicants, setApplicants] = useState([]);
  const [selectedApplicant, setSelectedApplicant] = useState(null);
  const [revisionModalOpen, setRevisionModalOpen] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [dataError, setDataError] = useState('');

  const [previewState, setPreviewState] = useState({
    open: false,
    title: '',
    fileName: '',
    url: '',
    mimeType: '',
    regNo: '',
    docId: '',
    loading: false,
  });

  const loadData = async () => {
    const all = await adminData.getApplicants();
    setApplicants(all.filter((a) => ['submitted', 'under_review', 'needs_revision'].includes(a.status)));
  };

  useEffect(() => {
    let active = true;
    loadData().catch((error) => {
      if (active) setDataError(error.message || 'Data verifikasi gagal dimuat.');
    });
    return () => {
      active = false;
    };
  }, []);

  const closePreview = () => {
    if (previewState.url) {
      URL.revokeObjectURL(previewState.url);
    }
    setPreviewState({
      open: false,
      title: '',
      fileName: '',
      url: '',
      mimeType: '',
      regNo: '',
      docId: '',
      loading: false,
    });
  };

  const handlePreviewDocument = async (app, doc) => {
    setDataError('');
    setPreviewState({
      open: true,
      title: `${doc.name} — ${app.name}`,
      fileName: doc.fileName || doc.name,
      url: '',
      mimeType: '',
      regNo: app.id,
      docId: doc.id,
      loading: true,
    });

    try {
      const blob = await adminData.getDocumentFileBlob(app.id, doc.id);
      const objectUrl = URL.createObjectURL(blob);
      setPreviewState((prev) => ({
        ...prev,
        url: objectUrl,
        mimeType: blob.type || '',
        loading: false,
      }));
    } catch (error) {
      closePreview();
      setDataError(error.message || 'Gagal memuat preview berkas.');
    }
  };

  const handleDownloadPreview = () => {
    if (!previewState.url) return;
    const link = document.createElement('a');
    link.href = previewState.url;
    link.download = previewState.fileName || 'dokumen';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleApprove = async (app) => {
    try {
      setDataError('');
      await adminData.approveAllDocuments(app.id);
      await loadData();
      setActionNotice(
        `Berkas ${app.name} (${app.id}) berhasil diverifikasi lengkap! Status berubah menjadi Dalam Verifikasi.`,
      );
      setTimeout(() => setActionNotice(''), 4000);
    } catch (error) {
      setDataError(error.message || 'Verifikasi gagal disimpan.');
    }
  };

  const handleOpenRevision = (app) => {
    setSelectedApplicant(app);
    setRevisionNotes(app.revisionNotes || '');
    setRevisionModalOpen(true);
  };

  const handleConfirmRevision = async () => {
    if (!revisionNotes || revisionNotes.trim().length < 5) {
      alert('Harap tuliskan catatan dokumen yang perlu diperbaiki (minimal 5 karakter).');
      return;
    }
    try {
      setDataError('');
      await adminData.requestRevision(selectedApplicant.id, revisionNotes);
      await loadData();
      setRevisionModalOpen(false);
      setActionNotice(`Permintaan perbaikan berkas untuk ${selectedApplicant.name} telah dicatat.`);
      setTimeout(() => setActionNotice(''), 4000);
    } catch (error) {
      setDataError(error.message || 'Permintaan revisi gagal disimpan.');
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'var(--color-brand-950)', margin: 0 }}>
          Verifikasi Dokumen Persyaratan
        </h1>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginTop: '4px' }}>
          Terdapat {applicants.length} berkas calon siswa yang siap ditinjau dan diverifikasi panitia.
        </p>
      </div>

      {dataError && (
        <Alert variant="danger" style={{ marginBottom: '20px' }}>
          {dataError}
        </Alert>
      )}

      {actionNotice && (
        <Alert variant="success" style={{ marginBottom: '20px' }}>
          {actionNotice}
        </Alert>
      )}

      {applicants.length === 0 ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--color-text-muted)' }}>
            Belum ada antrean berkas pendaftar baru yang memerlukan verifikasi.
          </div>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {applicants.map((app) => (
            <Card key={app.id}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: '16px',
                  marginBottom: '16px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span
                      style={{
                        fontSize: '0.85rem',
                        fontWeight: '800',
                        color: 'var(--color-brand-700)',
                        backgroundColor: 'var(--color-brand-50)',
                        padding: '2px 8px',
                        borderRadius: 'var(--radius-sm)',
                      }}
                    >
                      {app.id}
                    </span>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--color-brand-950)', margin: 0 }}>
                      {app.name}
                    </h3>
                    <StatusBadge status={app.status} size="sm" />
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                    {app.schoolOrigin} · No. WhatsApp: {app.phone} · Peminatan: {app.track}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={AlertTriangle}
                    onClick={() => handleOpenRevision(app)}
                    style={{ color: 'var(--color-warning)', borderColor: 'var(--color-warning-border)' }}
                  >
                    Minta Revisi Berkas
                  </Button>
                  <Button variant="primary" size="sm" icon={CheckCircle} onClick={() => handleApprove(app)}>
                    Verifikasi Lengkap
                  </Button>
                </div>
              </div>

              {/* Document items grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                {app.documents?.map((d) => (
                  <div
                    key={d.id}
                    style={{
                      padding: '12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-surface-hover)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.875rem', fontWeight: '700', color: 'var(--color-text)' }}>
                          {d.name}
                        </div>
                        <div
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--color-text-muted)',
                            marginTop: '2px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={d.fileName || ''}
                        >
                          {d.fileName ? d.fileName : 'Belum diunggah'}
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: '700',
                          padding: '2px 6px',
                          borderRadius: 'var(--radius-xs)',
                          flexShrink: 0,
                          backgroundColor: d.fileName ? 'var(--color-success-bg)' : '#FEE2E2',
                          color: d.fileName ? 'var(--color-success)' : '#DC2626',
                        }}
                      >
                        {d.fileName ? 'Ada File' : 'Kosong'}
                      </span>
                    </div>

                    {d.fileName && (
                      <Button
                        variant="outline"
                        size="sm"
                        icon={Eye}
                        onClick={() => handlePreviewDocument(app, d)}
                        style={{ width: '100%' }}
                      >
                        Lihat Berkas
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Revision Modal */}
      <Modal
        isOpen={revisionModalOpen}
        onClose={() => setRevisionModalOpen(false)}
        title={`Catatan Perbaikan Berkas — ${selectedApplicant?.name}`}
        confirmText="Kirim Catatan Revisi & Alert WA"
        confirmVariant="primary"
        onConfirm={handleConfirmRevision}
      >
        <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '12px' }}>
          Tuliskan bagian berkas yang belum jelas atau perlu diunggah ulang oleh calon siswa:
        </p>
        <Textarea
          placeholder="Contoh: File scan Akta Kelahiran buram. Harap lakukan upload ulang."
          rows={4}
          value={revisionNotes}
          onChange={(e) => setRevisionNotes(e.target.value)}
        />
      </Modal>

      {/* Document Preview Modal */}
      <Modal
        isOpen={previewState.open}
        onClose={closePreview}
        title={previewState.title}
        confirmText="Unduh Berkas"
        confirmVariant="primary"
        onConfirm={handleDownloadPreview}
      >
        {previewState.loading ? (
          <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            Memuat pratinjau berkas...
          </div>
        ) : previewState.mimeType.startsWith('image/') ? (
          <div style={{ textAlign: 'center' }}>
            <img
              src={previewState.url}
              alt={previewState.fileName}
              style={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: 'var(--radius-md)' }}
            />
          </div>
        ) : previewState.mimeType === 'application/pdf' ? (
          <iframe
            src={previewState.url}
            title={previewState.fileName}
            style={{ width: '100%', height: '60vh', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)' }}
          />
        ) : (
          <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            <Download size={28} style={{ marginBottom: '8px' }} />
            <div>Pratinjau tidak tersedia untuk format ini. Klik &ldquo;Unduh Berkas&rdquo; untuk membuka file.</div>
          </div>
        )}
      </Modal>
    </div>
  );
}

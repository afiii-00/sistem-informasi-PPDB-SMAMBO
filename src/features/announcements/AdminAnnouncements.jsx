import React, { useEffect, useState } from 'react';
import { Megaphone, Pin, Plus, Pencil, Trash2 } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { Input, Textarea } from '../../components/ui/FormField';
import { adminData } from '../../services/adminData';

const INITIAL_FORM = {
  title: '',
  body: '',
  isPinned: false,
  isPublished: true,
};

export function AdminAnnouncements() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);

  const loadAnnouncements = async () => {
    setLoading(true);
    try {
      const data = await adminData.getAnnouncements();
      setItems(data);
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar pengumuman.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      body: item.body,
      isPinned: Boolean(item.isPinned),
      isPublished: Boolean(item.isPublished),
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.body.trim()) {
      setError('Judul dan isi pengumuman wajib diisi.');
      return;
    }

    try {
      setError('');
      if (editingId) {
        await adminData.updateAnnouncement(editingId, form);
        setNotice('Pengumuman berhasil diperbarui.');
      } else {
        await adminData.createAnnouncement(form);
        setNotice('Pengumuman baru berhasil dipublikasikan.');
      }
      setModalOpen(false);
      await loadAnnouncements();
      setTimeout(() => setNotice(''), 4000);
    } catch (err) {
      setError(err.message || 'Gagal menyimpan pengumuman.');
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Hapus pengumuman "${item.title}"?`)) return;
    try {
      setError('');
      await adminData.deleteAnnouncement(item.id);
      await loadAnnouncements();
      setNotice('Pengumuman berhasil dihapus.');
      setTimeout(() => setNotice(''), 4000);
    } catch (err) {
      setError(err.message || 'Gagal menghapus pengumuman.');
    }
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'var(--color-brand-950)', margin: 0 }}>
            Pengumuman Resmi PPDB
          </h1>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginTop: '4px' }}>
            Kelola informasi dan pengumuman yang tampil di portal publik dan halaman calon siswa.
          </p>
        </div>

        <Button variant="primary" icon={Plus} onClick={openCreateModal}>
          Buat Pengumuman
        </Button>
      </div>

      {error && (
        <Alert variant="danger" style={{ marginBottom: '20px' }}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert variant="success" style={{ marginBottom: '20px' }}>
          {notice}
        </Alert>
      )}

      {loading ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--color-text-muted)' }}>
            Memuat pengumuman...
          </div>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--color-text-muted)' }}>
            Belum ada pengumuman. Klik &ldquo;Buat Pengumuman&rdquo; untuk menambahkan.
          </div>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {items.map((item) => (
            <Card key={item.id}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '16px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: '240px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    <Megaphone size={16} color="var(--color-brand-700)" />
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '700', color: 'var(--color-brand-950)' }}>
                      {item.title}
                    </h3>
                    {item.isPinned && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.72rem',
                          fontWeight: '700',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          backgroundColor: '#FEF3C7',
                          color: '#B45309',
                        }}
                      >
                        <Pin size={12} /> Disematkan
                      </span>
                    )}
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: '700',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        backgroundColor: item.isPublished ? 'var(--color-success-bg)' : '#E2E8F0',
                        color: item.isPublished ? 'var(--color-success)' : '#475569',
                      }}
                    >
                      {item.isPublished ? 'Tayang' : 'Draf'}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--color-text-muted)', lineHeight: 1.55 }}>
                    {item.body}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <Button variant="outline" size="sm" icon={Pencil} onClick={() => openEditModal(item)}>
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Trash2}
                    onClick={() => handleDelete(item)}
                    style={{ color: '#DC2626', borderColor: '#FECACA' }}
                  >
                    Hapus
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Pengumuman' : 'Buat Pengumuman Baru'}
        confirmText="Simpan Pengumuman"
        confirmVariant="primary"
        onConfirm={handleSave}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '6px' }}>
              Judul Pengumuman
            </label>
            <Input
              placeholder="Contoh: Jadwal Daftar Ulang Gelombang 1"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '6px' }}>
              Isi Pengumuman
            </label>
            <Textarea
              rows={4}
              placeholder="Tuliskan detail pengumuman..."
              value={form.body}
              onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
            />
          </div>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.875rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.isPinned}
                onChange={(e) => setForm((prev) => ({ ...prev, isPinned: e.target.checked }))}
              />
              Sematkan di paling atas
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.875rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm((prev) => ({ ...prev, isPublished: e.target.checked }))}
              />
              Tayangkan ke publik
            </label>
          </div>
        </div>
      </Modal>
    </div>
  );
}

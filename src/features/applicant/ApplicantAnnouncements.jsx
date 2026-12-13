import React, { useEffect, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingState';
import { EmptyState } from '../../components/ui/EmptyState';
import { Bell, Calendar } from 'lucide-react';
import { publicData } from '../../services/publicData';

function formatAnnouncementDate(dateValue) {
  if (!dateValue) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(dateValue));
}

export function ApplicantAnnouncements() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    publicData
      .getAnnouncements()
      .then((data) => {
        if (active) setAnnouncements(data || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Gagal memuat daftar pengumuman.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'var(--color-brand-950)', margin: 0 }}>
          Pengumuman & Informasi PPDB
        </h1>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginTop: '4px' }}>
          Informasi penting dan update berkala dari Panitia PPDB SMA Muhammadiyah Kota Bogor.
        </p>
      </div>

      {error && (
        <Alert variant="danger" style={{ marginBottom: '20px' }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <LoadingSpinner message="Memuat pengumuman resmi PPDB..." />
      ) : announcements.length === 0 ? (
        <EmptyState
          title="Belum Ada Pengumuman"
          description="Panitia PPDB belum mempublikasikan pengumuman terbaru."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {announcements.map((item) => (
            <Card key={item.id} hoverable>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-brand-50)',
                    color: 'var(--color-brand-600)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Bell size={16} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Calendar size={14} />
                    {formatAnnouncementDate(item.publishedAt || item.createdAt)}
                  </span>
                  {item.isPinned && (
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: '700',
                        backgroundColor: 'var(--color-brand-100)',
                        color: 'var(--color-brand-800)',
                        padding: '2px 8px',
                        borderRadius: 'var(--radius-full)',
                      }}
                    >
                      Penting
                    </span>
                  )}
                </div>
              </div>

              <h3 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--color-brand-950)', marginBottom: '8px' }}>
                {item.title}
              </h3>

              <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: 0 }}>
                {item.body}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

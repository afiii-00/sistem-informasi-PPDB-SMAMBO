import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';
import { SchoolLogo } from '../ui/SchoolLogo';

/**
 * Full-screen blurred backdrop with centered pop-up card for authentication pages
 * (/login, /register, /admin/login). Keeps focus strictly on auth with no navbar/footer.
 */
export function AuthModalShell({
  title,
  subtitle = 'SMA Muhammadiyah Kota Bogor TP. 2026/2027',
  badge = null,
  maxWidth = '440px',
  children,
}) {
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') navigate('/');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  return (
    <div
      style={{
        position: 'relative',
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        overflow: 'hidden',
      }}
    >
      {/* Blurred school background layer */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: '-20px',
          backgroundImage: 'url("/smambo-school.jpg")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: 'blur(14px) brightness(0.55)',
          transform: 'scale(1.06)',
          zIndex: 0,
        }}
      />

      {/* Dark translucent scrim (clicking outside returns to Beranda) */}
      <div
        aria-hidden="true"
        onClick={() => navigate('/')}
        style={{
          position: 'fixed',
          inset: 0,
          background:
            'radial-gradient(circle at 20% 20%, rgba(11, 31, 68, 0.55), rgba(4, 15, 36, 0.78))',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          zIndex: 1,
        }}
      />

      {/* Centered pop-up card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth,
          backgroundColor: '#FFFFFF',
          borderRadius: '18px',
          boxShadow: '0 24px 60px rgba(2, 12, 32, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.14)',
          padding: '28px 28px 24px',
          maxHeight: 'calc(100vh - 32px)',
          overflowY: 'auto',
        }}
      >
        {/* Top bar inside modal: back button & close icon */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '12px',
          }}
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'none',
              border: 'none',
              padding: '4px 0',
              fontSize: '0.82rem',
              fontWeight: '600',
              color: 'var(--color-text-muted)',
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={15} />
            <span>Beranda</span>
          </button>

          <button
            type="button"
            aria-label="Tutup dan kembali ke Beranda"
            onClick={() => navigate('/')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              border: '1px solid var(--color-border-subtle)',
              backgroundColor: 'var(--color-surface-hover)',
              color: 'var(--color-text-muted)',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Header: logo + optional badge + title */}
        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <SchoolLogo
            size={56}
            style={{ margin: '0 auto 12px', boxShadow: '0 4px 14px rgba(15, 23, 42, 0.14)' }}
          />
          {badge && (
            <div style={{ marginBottom: '8px' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '0.74rem',
                  fontWeight: '700',
                  letterSpacing: '0.02em',
                  backgroundColor: 'var(--color-brand-50)',
                  color: 'var(--color-brand-700)',
                  border: '1px solid var(--color-brand-200)',
                }}
              >
                {badge}
              </span>
            </div>
          )}
          <h1
            style={{
              fontSize: '1.45rem',
              fontWeight: '800',
              color: 'var(--color-brand-950)',
              margin: 0,
            }}
          >
            {title}
          </h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginTop: '6px', marginBottom: 0 }}>
            {subtitle}
          </p>
        </div>

        {children}
      </div>
    </div>
  );
}

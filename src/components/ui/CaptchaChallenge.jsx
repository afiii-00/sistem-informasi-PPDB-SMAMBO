import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ShieldCheck, CheckCircle2, RefreshCw, Lock, Loader2 } from 'lucide-react';
import { env } from '../../lib/env';

/**
 * Universal Anti-Spam CAPTCHA Component
 * Supports:
 * 1. Cloudflare Turnstile (when VITE_CAPTCHA_SITE_KEY is provided and provider='turnstile')
 * 2. Google reCAPTCHA v2 (when VITE_CAPTCHA_SITE_KEY is provided and provider='recaptcha')
 * 3. Interactive Built-in Fallback/Demo Verification (when no sitekey is set, ideal for local demo & offline)
 */
export function CaptchaChallenge({
  onVerify,
  onExpire,
  provider = env.CAPTCHA_PROVIDER || 'turnstile',
  siteKey = env.CAPTCHA_SITE_KEY || '',
  style = {},
  className = '',
}) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'verifying' | 'verified' | 'error'
  const [token, setToken] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);

  const handleVerify = useCallback((verifiedToken) => {
    setStatus('verified');
    setToken(verifiedToken);
    setErrorMessage('');
    if (typeof onVerify === 'function') {
      onVerify(verifiedToken);
    }
  }, [onVerify]);

  const handleExpire = useCallback(() => {
    setStatus('idle');
    setToken('');
    if (typeof onExpire === 'function') {
      onExpire();
    }
  }, [onExpire]);

  // Load Cloudflare Turnstile or Google reCAPTCHA if siteKey is available
  useEffect(() => {
    if (!siteKey || !containerRef.current) return;

    let isMounted = true;

    if (provider === 'turnstile') {
      const scriptId = 'cloudflare-turnstile-script';
      const existingScript = document.getElementById(scriptId);

      const renderWidget = () => {
        if (!isMounted || !window.turnstile || !containerRef.current) return;
        try {
          if (widgetIdRef.current !== null) {
            window.turnstile.remove(widgetIdRef.current);
          }
          widgetIdRef.current = window.turnstile.render(containerRef.current, {
            sitekey: siteKey,
            callback: (resToken) => handleVerify(resToken),
            'expired-callback': () => handleExpire(),
            'error-callback': () => {
              setStatus('error');
              setErrorMessage('Gagal memverifikasi Turnstile. Silakan coba kembali.');
            },
            theme: 'light',
          });
        } catch {
          // If Turnstile rendering fails, fallback to interactive mode
          setStatus('idle');
        }
      };

      if (!existingScript) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.onload = renderWidget;
        document.head.appendChild(script);
      } else if (window.turnstile) {
        renderWidget();
      }

      return () => {
        isMounted = false;
        if (window.turnstile && widgetIdRef.current !== null) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // ignore cleanup errors
          }
        }
      };
    }

    if (provider === 'recaptcha') {
      const scriptId = 'google-recaptcha-script';
      const existingScript = document.getElementById(scriptId);

      const renderWidget = () => {
        if (!isMounted || !window.grecaptcha || !containerRef.current) return;
        try {
          window.grecaptcha.ready(() => {
            if (!isMounted || !containerRef.current) return;
            widgetIdRef.current = window.grecaptcha.render(containerRef.current, {
              sitekey: siteKey,
              callback: (resToken) => handleVerify(resToken),
              'expired-callback': () => handleExpire(),
            });
          });
        } catch {
          setStatus('idle');
        }
      };

      if (!existingScript) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.onload = renderWidget;
        document.head.appendChild(script);
      } else if (window.grecaptcha) {
        renderWidget();
      }

      return () => {
        isMounted = false;
      };
    }
  }, [siteKey, provider, handleVerify, handleExpire]);

  // Interactive local verification trigger (when siteKey is not configured)
  const handleSimulatedVerify = () => {
    if (status === 'verifying' || status === 'verified') return;
    setStatus('verifying');
    setErrorMessage('');

    setTimeout(() => {
      const generatedToken = `tok_verified_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      handleVerify(generatedToken);
    }, 700);
  };

  const handleReset = (e) => {
    e.stopPropagation();
    handleExpire();
  };

  return (
    <div
      className={className}
      style={{
        margin: '16px 0',
        padding: '14px 16px',
        backgroundColor: '#f8fafc',
        borderRadius: 'var(--radius-md, 8px)',
        border: status === 'verified' ? '1px solid #86efac' : '1px solid var(--color-border, #e2e8f0)',
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
        maxWidth: '380px',
        userSelect: 'none',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <ShieldCheck size={16} color="var(--color-brand-600, #2563eb)" />
          <span style={{ fontSize: '0.78rem', fontWeight: '700', color: 'var(--color-brand-900, #1e3a8a)', letterSpacing: '0.02em', textTransform: 'uppercase' }}>
            Proteksi Anti-Spam PPDB
          </span>
        </div>
        <span style={{ fontSize: '0.7rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Lock size={11} /> {siteKey ? (provider === 'turnstile' ? 'Cloudflare Turnstile' : 'Google reCAPTCHA') : 'CAPTCHA Guard'}
        </span>
      </div>

      {siteKey ? (
        // Real Cloudflare Turnstile / Google reCAPTCHA mount container
        <div ref={containerRef} style={{ minHeight: '65px' }} />
      ) : (
        // Interactive simulated challenge UI
        <div
          onClick={handleSimulatedVerify}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleSimulatedVerify();
            }
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 14px',
            backgroundColor: '#ffffff',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            cursor: status === 'verified' ? 'default' : 'pointer',
            transition: 'background-color 0.15s ease, border-color 0.15s ease',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '24px',
                height: '24px',
                borderRadius: '4px',
                border: status === 'verified' ? '2px solid #16a34a' : '2px solid #94a3b8',
                backgroundColor: status === 'verified' ? '#22c55e' : '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s ease',
              }}
            >
              {status === 'verifying' && (
                <Loader2 size={16} className="animate-spin" color="#2563eb" style={{ animation: 'spin 1s linear infinite' }} />
              )}
              {status === 'verified' && (
                <CheckCircle2 size={18} color="#ffffff" strokeWidth={3} />
              )}
            </div>

            <div>
              <span
                style={{
                  fontSize: '0.875rem',
                  fontWeight: '600',
                  color: status === 'verified' ? '#15803d' : '#1e293b',
                  display: 'block',
                }}
              >
                {status === 'verifying' && 'Memverifikasi keamanan...'}
                {status === 'verified' && 'Saya bukan robot (Terverifikasi)'}
                {status === 'idle' && 'Saya bukan robot / Verifikasi Keamanan'}
                {status === 'error' && 'Verifikasi gagal. Klik untuk coba lagi.'}
              </span>
              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                {status === 'verified' ? `Token: ${token.substring(0, 16)}...` : 'Klik kotak untuk memastikan pendaftar manusia'}
              </span>
            </div>
          </div>

          {status === 'verified' ? (
            <button
              type="button"
              onClick={handleReset}
              title="Perbarui verifikasi"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '4px',
                color: '#64748b',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <RefreshCw size={14} />
            </button>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: 0.6 }}>
              <ShieldCheck size={20} color="#2563eb" />
              <span style={{ fontSize: '0.62rem', color: '#64748b', marginTop: '2px' }}>Security</span>
            </div>
          )}
        </div>
      )}

      {errorMessage && (
        <div style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '6px' }}>
          {errorMessage}
        </div>
      )}
    </div>
  );
}

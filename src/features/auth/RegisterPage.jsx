import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { FormField, Input } from '../../components/ui/FormField';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Alert } from '../../components/ui/Alert';
import { useAuth } from '../../app/providers/AuthContext';
import { isValidEmail, isValidIndonesianPhone } from '../../lib/validators';
import { SchoolLogo } from '../../components/ui/SchoolLogo';
import { CaptchaChallenge } from '../../components/ui/CaptchaChallenge';

export function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (!fullName || !email || !phone || !password) {
      setError('Harap lengkapi semua isian yang berbintang wajib.');
      return;
    }

    if (!isValidEmail(email)) {
      setError('Format alamat email tidak valid (contoh: nama@domain.com).');
      return;
    }

    if (!isValidIndonesianPhone(phone)) {
      setError('Nomor WhatsApp harus valid Indonesia (contoh: 081234567890).');
      return;
    }

    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Kata sandi minimal 8 karakter dan harus mengandung huruf dan angka.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    if (!captchaToken) {
      setError('Harap selesaikan verifikasi anti-spam (CAPTCHA) terlebih dahulu.');
      return;
    }

    try {
      setIsLoading(true);
      const result = await register(fullName, email, phone, password);
      setIsLoading(false);
      if (result?.requiresEmailConfirmation) {
        setNotice('Akun berhasil dibuat. Buka tautan verifikasi yang dikirim ke email Anda, lalu masuk ke portal.');
        return;
      }
      navigate('/applicant/registration', { replace: true });
    } catch (registerError) {
      setIsLoading(false);
      setError(registerError instanceof Error ? registerError.message : 'Terjadi kendala saat membuat akun. Silakan coba kembali.');
    }
  };

  return (
    <div
      style={{
        minHeight: '80vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px 16px',
      }}
    >
      <div style={{ width: '100%', maxWidth: '480px' }}>
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <SchoolLogo size={64} style={{ margin: '0 auto 12px', boxShadow: '0 4px 14px rgba(15, 23, 42, 0.16)' }} />
          <h2 style={{ fontSize: '1.6rem', fontWeight: '800', color: 'var(--color-brand-950)', margin: 0 }}>
            Registrasi Akun Calon Siswa
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginTop: '6px' }}>
            SMA Muhammadiyah Kota Bogor TP. 2026/2027
          </p>
        </div>

        <Card>
          {notice && (
            <Alert variant="success" style={{ marginBottom: '16px' }}>
              {notice}
            </Alert>
          )}
          {error && (
            <Alert variant="danger" style={{ marginBottom: '16px' }}>
              {error}
            </Alert>
          )}

          <form onSubmit={handleRegister}>
            <FormField label="Nama Lengkap Calon Siswa" id="fullName" required helperText="Sesuai Akta Kelahiran atau Ijazah SMP">
              <Input
                id="fullName"
                type="text"
                placeholder="Contoh: Muhammad Farhan"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </FormField>

            <FormField label="Alamat Email Aktif" id="email" required helperText="Untuk tanda bukti dan komunikasi pendaftaran">
              <Input
                id="email"
                type="email"
                placeholder="farhan@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>

            <FormField label="Nomor WhatsApp (Aktif)" id="phone" required helperText="Untuk menerima update status dan pengumuman seleksi">
              <Input
                id="phone"
                type="tel"
                placeholder="081234567890"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </FormField>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <FormField label="Kata Sandi" id="password" required>
                <Input
                  id="password"
                  type="password"
                  placeholder="Min. 6 karakter"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </FormField>

              <FormField label="Ulangi Kata Sandi" id="confirmPassword" required>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="Ulangi sandi"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </FormField>
            </div>

            <CaptchaChallenge
              onVerify={(tok) => {
                setCaptchaToken(tok);
                setError('');
              }}
              onExpire={() => setCaptchaToken('')}
            />

            <Button
              type="submit"
              variant="primary"
              fullWidth
              size="lg"
              isLoading={isLoading}
              icon={UserPlus}
              style={{ marginTop: '12px' }}
            >
              Daftar & Mulai Isi Formulir
            </Button>

            <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textAlign: 'center', marginTop: '10px', marginBottom: 0, lineHeight: 1.4 }}>
              Dengan mendaftar, Anda menyetujui pengumpulan dan pemrosesan data akun untuk keperluan seleksi SPMB SMAMBO sesuai ketentuan privasi.
            </p>
          </form>

          <div
            style={{
              textAlign: 'center',
              marginTop: '20px',
              paddingTop: '16px',
              borderTop: '1px solid var(--color-border-subtle)',
              fontSize: '0.875rem',
              color: 'var(--color-text-muted)',
            }}
          >
            Sudah pernah mendaftar?{' '}
            <Link to="/login" style={{ fontWeight: '700' }}>
              Masuk di sini
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

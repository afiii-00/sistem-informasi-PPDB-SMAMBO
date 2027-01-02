import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { FormField, Input } from '../../components/ui/FormField';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { AuthModalShell } from '../../components/layout/AuthModalShell';
import { useAuth } from '../../app/providers/AuthContext';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { login, useMock, authError } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    const form = e.currentTarget;
    const submittedEmail = (email || form?.elements?.email?.value || '').trim();
    const submittedPassword = password || form?.elements?.password?.value || '';

    if (!submittedEmail || !submittedPassword) {
      setError('Harap masukkan email/nomor WhatsApp/nomor pendaftaran dan kata sandi.');
      return;
    }

    try {
      setIsLoading(true);
      await login('applicant', submittedEmail, submittedPassword);
      setIsLoading(false);
      navigate('/applicant/dashboard', { replace: true });
    } catch (loginError) {
      setIsLoading(false);
      setError(
        loginError instanceof Error
          ? loginError.message
          : 'Kredensial tidak valid. Silakan periksa kembali email dan kata sandi.'
      );
    }
  };

  return (
    <AuthModalShell title="Masuk Portal SPMB" subtitle="Portal Calon Siswa • SMA Muhammadiyah Kota Bogor TP. 2026/2027">
      {!useMock && authError && (
        <Alert variant="warning" style={{ marginBottom: '16px' }}>
          {authError}
        </Alert>
      )}

      {error && (
        <Alert variant="danger" style={{ marginBottom: '16px' }}>
          {error}
        </Alert>
      )}

      <form onSubmit={handleLogin}>
        <FormField
          label="Email / No. WhatsApp / No. Pendaftaran"
          id="email"
          required
        >
          <Input
            id="email"
            type="text"
            placeholder="nama@email.com atau 0812xxxx"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField label="Kata Sandi" id="password" required>
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>

        <Button
          type="submit"
          variant="primary"
          fullWidth
          size="lg"
          isLoading={isLoading}
          icon={LogIn}
          style={{ marginTop: '8px' }}
        >
          Masuk sebagai Calon Siswa
        </Button>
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
        Belum memiliki akun pendaftaran?{' '}
        <Link to="/register" style={{ fontWeight: '700' }}>
          Daftar sekarang
        </Link>
      </div>
    </AuthModalShell>
  );
}

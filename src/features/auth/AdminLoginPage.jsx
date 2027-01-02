import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, ShieldCheck } from 'lucide-react';
import { FormField, Input } from '../../components/ui/FormField';
import { Button } from '../../components/ui/Button';
import { Alert } from '../../components/ui/Alert';
import { AuthModalShell } from '../../components/layout/AuthModalShell';
import { useAuth } from '../../app/providers/AuthContext';

export function AdminLoginPage() {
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
      setError('Harap masukkan email panitia dan kata sandi.');
      return;
    }

    try {
      setIsLoading(true);
      await login('admin', submittedEmail, submittedPassword);
      setIsLoading(false);
      navigate('/admin/dashboard', { replace: true });
    } catch (loginError) {
      setIsLoading(false);
      setError(
        loginError instanceof Error
          ? loginError.message
          : 'Kredensial panitia tidak valid. Silakan periksa kembali email dan kata sandi.'
      );
    }
  };

  return (
    <AuthModalShell
      title="Portal Panitia SPMB"
      subtitle="SMA Muhammadiyah Kota Bogor TP. 2026/2027"
      badge={
        <>
          <ShieldCheck size={14} />
          <span>Akses Khusus Panitia</span>
        </>
      }
    >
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
        <FormField label="Email Panitia" id="email" required>
          <Input
            id="email"
            type="email"
            placeholder="panitia@smambo.sch.id"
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
          Masuk sebagai Panitia
        </Button>
      </form>
    </AuthModalShell>
  );
}

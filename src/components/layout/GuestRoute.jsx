import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthContext';
import { LoadingSpinner } from '../ui/LoadingState';

/**
 * GuestRoute (PublicOnlyRoute)
 * Restricts access to guest-only pages like /login and /register.
 * If a session is already active (user is logged in), automatically redirects
 * the user back to their respective portal to prevent session leakage and back-navigation bugs.
 */
export function GuestRoute({ children }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <LoadingSpinner message="Memeriksa sesi..." />
      </div>
    );
  }

  if (user) {
    const target = user.role === 'admin' ? '/admin/dashboard' : '/applicant/dashboard';
    return <Navigate to={target} replace />;
  }

  return children;
}

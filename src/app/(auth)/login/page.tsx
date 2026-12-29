import React from 'react';
import { AuthShell } from '@/components/features/auth/auth-shell';
import { LoginForm } from '@/components/features/auth/login-form';
import { isSupabaseConfigured } from '@/lib/env';
import { sanitizeNextPath } from '@/lib/auth/redirects';

export const metadata = {
  title: 'Sign In',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string; error?: string; next?: string }>;
}) {
  const sp = await searchParams;
  const setupPending = sp.setup === 'pending' || !isSupabaseConfigured();

  return (
    <AuthShell mode="login">
      <LoginForm
        setupPending={setupPending}
        errorCode={sp.error}
        nextPath={sanitizeNextPath(sp.next)}
      />
    </AuthShell>
  );
}

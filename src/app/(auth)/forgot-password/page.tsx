import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AuthShell } from '@/components/features/auth/auth-shell';
import { ForgotPasswordForm } from '@/components/features/auth/forgot-password-form';
import { Eyebrow } from '@/components/ui/primitives';

export const metadata = {
  title: 'Access Recovery',
};

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const sp = await searchParams;
  const resetMode = sp.mode === 'reset';

  return (
    <AuthShell mode="login">
      <div className="space-y-5">
        <Link
          href="/login"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs text-[#C9A96B] hover:text-[#EBE0A0]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to sign in
        </Link>
        <div>
          <Eyebrow surface="dark">Account Access</Eyebrow>
          <h1
            className="mt-1.5 text-3xl font-medium text-[#F4EFE3]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {resetMode ? 'Set a new password.' : 'Recover access.'}
          </h1>
          <p className="mt-1.5 text-sm text-[#C8C2B4]">
            {resetMode
              ? 'Choose a strong password for your VEYRA Workspace account.'
              : 'Enter your active VEYRA email to request access recovery.'}
          </p>
        </div>
        <ForgotPasswordForm resetMode={resetMode} />
      </div>
    </AuthShell>
  );
}

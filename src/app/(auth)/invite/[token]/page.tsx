import React from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Clock, ShieldX } from 'lucide-react';
import { inspectInvitationToken } from '@/app/actions/auth';
import { AuthShell } from '@/components/features/auth/auth-shell';
import { InviteAcceptForm } from '@/components/features/auth/invite-form';
import { Button, Eyebrow } from '@/components/ui/primitives';

export const metadata = {
  title: 'Accept Invitation',
};

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await inspectInvitationToken(token);

  if (result.state === 'valid') {
    return (
      <AuthShell mode="invite">
        <InviteAcceptForm
          token={token}
          email={result.email}
          role={result.role}
          teamNames={result.teamNames}
        />
      </AuthShell>
    );
  }

  const copyMap = {
    unconfigured: {
      icon: AlertTriangle,
      eyebrow: 'Setup Required',
      title: 'Workspace backend pending.',
      desc: 'Connect Supabase credentials in .env.local and run migrations before accepting invitations.',
    },
    invalid: {
      icon: ShieldX,
      eyebrow: 'Invalid Invitation',
      title: 'This link isn’t recognised.',
      desc: 'Check that you copied the full private invitation URL, or ask the Workspace Owner for a fresh invite.',
    },
    expired: {
      icon: Clock,
      eyebrow: 'Invitation Expired',
      title: 'This invitation has expired.',
      desc: 'Private VEYRA invitations expire automatically for security. Ask the Workspace Owner to send a new one.',
    },
    revoked: {
      icon: ShieldX,
      eyebrow: 'Invitation Revoked',
      title: 'Access link withdrawn.',
      desc: 'This invitation was revoked by the Workspace Owner and can no longer be used.',
    },
    accepted: {
      icon: CheckCircle2,
      eyebrow: 'Already Accepted',
      title: 'Account already activated.',
      desc: 'This single-use invitation has already been completed. Sign in with your email and password.',
    },
  }[result.state];

  const Icon = copyMap.icon;

  return (
    <AuthShell mode="invite">
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C9A96B]/30 bg-[#133443]/80 text-[#C9A96B]">
          <Icon className="h-6 w-6" />
        </div>
        <Eyebrow>{copyMap.eyebrow}</Eyebrow>
        <h1
          className="text-3xl font-medium text-[#F4EFE3]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {copyMap.title}
        </h1>
        <p className="text-sm text-[#C8C2B4]">{copyMap.desc}</p>
        <div className="pt-2">
          <Button asChild size="lg" variant="secondary" className="w-full">
            <Link href="/login">Return to sign in</Link>
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}

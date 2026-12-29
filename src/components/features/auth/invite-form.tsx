'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { acceptInvitationAction } from '@/app/actions/auth';
import { Badge, Button, Eyebrow, Input, Label } from '@/components/ui/primitives';
import { ROLE_LABELS } from '@/lib/constants';
import type { WorkspaceRole } from '@/types/database';

export function InviteAcceptForm({
  token,
  email,
  role,
  teamNames,
}: {
  token: string;
  email: string;
  role: string;
  teamNames: string[];
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await acceptInvitationAction({
        token,
        fullName,
        title,
        password,
        confirmPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not accept invitation.');
        return;
      }
      if (res.data?.signedIn === false) {
        router.replace('/login');
      } else {
        router.replace('/');
      }
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <Eyebrow surface="dark">Private Invitation</Eyebrow>
        <h1
          className="mt-1 text-3xl font-medium text-[#F4EFE3]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Join VEYRA Workspace.
        </h1>
        <p className="mt-1 text-sm text-[#C8C2B4]">
          Invited as <strong className="text-[#F4EFE3]">{email}</strong>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge tone="dark-gold">{ROLE_LABELS[role as WorkspaceRole] ?? role}</Badge>
          {teamNames.map((t) => (
            <Badge key={t} tone="dark-gold" className="border-[#6EC0D8]/35 bg-[#194152]/65 text-[#C7E6EF]">
              {t}
            </Badge>
          ))}
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#F5928C]/40 bg-[#B43A34]/20 px-3.5 py-2.5 text-xs text-[#F5928C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="space-y-1.5">
          <Label surface="dark" htmlFor="inv-name">Full Name</Label>
          <Input
            surface="dark"
            id="inv-name"
            required
            placeholder="Your full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label surface="dark" htmlFor="inv-title">Role / Focus Title (Optional)</Label>
          <Input
            surface="dark"
            id="inv-title"
            placeholder="e.g. Product Lead"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label surface="dark" htmlFor="inv-password">Create Password</Label>
          <Input
            surface="dark"
            id="inv-password"
            type="password"
            required
            minLength={10}
            placeholder="10+ chars with letters & numbers"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label surface="dark" htmlFor="inv-confirm">Confirm Password</Label>
          <Input
            surface="dark"
            id="inv-confirm"
            type="password"
            required
            placeholder="Re-enter password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Activating account…
            </>
          ) : (
            <>
              Accept invitation & enter
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </form>

      <p className="text-center text-xs text-[#9AA2A3]">
        Already activated?{' '}
        <Link href="/login" className="text-[#C9A96B] hover:text-[#EBE0A0]">
          Sign in instead
        </Link>
      </p>
    </div>
  );
}

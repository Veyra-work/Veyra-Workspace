'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { CheckCircle2, Info, KeyRound, Loader2, Mail } from 'lucide-react';
import { sendMagicLinkAction, updateOwnPasswordAction } from '@/app/actions/auth';
import { Button, Input, Label } from '@/components/ui/primitives';

export function ForgotPasswordForm({ resetMode = false }: { resetMode?: boolean }) {
  const [email, setEmail] = useState('');
  const [sentState, setSentState] = useState<'idle' | 'sent' | 'manual_only'>('idle');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetDone, setResetDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (resetMode) {
    if (resetDone) {
      return (
        <div className="rounded-2xl border border-[#6ED3A7]/35 bg-[#26805C]/15 p-5 text-center space-y-3">
          <CheckCircle2 className="mx-auto h-7 w-7 text-[#6ED3A7]" />
          <p className="text-sm font-medium text-[#F4EFE3]">Password updated</p>
          <p className="text-xs text-[#C8C2B4]">Your new password is active. Continue to your workspace.</p>
          <Button asChild size="sm" className="w-full">
            <Link href="/">Open workspace</Link>
          </Button>
        </div>
      );
    }

    const onReset = (e: React.FormEvent) => {
      e.preventDefault();
      setErrorMsg(null);
      startTransition(async () => {
        const res = await updateOwnPasswordAction({ password, confirmPassword });
        if (!res.ok) {
          setErrorMsg(res.error ?? 'Could not update password.');
          return;
        }
        setResetDone(true);
      });
    };

    return (
      <form onSubmit={onReset} className="space-y-4">
        {errorMsg ? (
          <p role="alert" className="text-xs text-[#F5928C]">
            {errorMsg}
          </p>
        ) : null}
        <div className="space-y-1.5">
          <Label surface="dark" htmlFor="new-pw">New Password</Label>
          <Input
            surface="dark"
            id="new-pw"
            type="password"
            required
            minLength={10}
            placeholder="At least 10 characters with letters & numbers"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label surface="dark" htmlFor="confirm-pw">Confirm Password</Label>
          <Input
            surface="dark"
            id="confirm-pw"
            type="password"
            required
            placeholder="Repeat new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          Save new password
        </Button>
      </form>
    );
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await sendMagicLinkAction({ email });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not process request.');
        return;
      }
      setSentState(res.data?.emailDeliveryConfigured ? 'sent' : 'manual_only');
    });
  };

  if (sentState === 'manual_only') {
    return (
      <div className="rounded-2xl border border-[#C9A96B]/35 bg-[#C9A96B]/12 p-5 text-center space-y-2">
        <Info className="mx-auto h-7 w-7 text-[#E6D29F]" />
        <p className="text-sm font-medium text-[#F4EFE3]">Email delivery is not enabled</p>
        <p className="text-xs leading-relaxed text-[#C8C2B4]">
          VEYRA Workspace currently uses manual Owner-issued access links (no outbound email provider is enabled).
          Ask the Workspace Owner to generate a one-time recovery link for your account from Settings.
        </p>
      </div>
    );
  }

  if (sentState === 'sent') {
    return (
      <div className="rounded-2xl border border-[#6ED3A7]/35 bg-[#26805C]/15 p-5 text-center">
        <CheckCircle2 className="mx-auto h-7 w-7 text-[#6ED3A7]" />
        <p className="mt-2 text-sm font-medium text-[#F4EFE3]">Request received</p>
        <p className="mt-1 text-xs text-[#C8C2B4]">
          If an active invited account matches {email}, a one-time sign-in link has been dispatched.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {errorMsg ? (
        <p role="alert" className="text-xs text-[#F5928C]">
          {errorMsg}
        </p>
      ) : null}
      <div className="space-y-1.5">
        <Label surface="dark" htmlFor="rec-email">Work Email</Label>
        <Input
          surface="dark"
          id="rec-email"
          type="email"
          required
          placeholder="name@veyra.org"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={isPending}>
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
        Send one-time access link
      </Button>
    </form>
  );
}

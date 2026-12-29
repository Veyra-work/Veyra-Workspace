'use client';

import React, { useState, useTransition } from 'react';
import { CheckCircle2, Loader2, Mail } from 'lucide-react';
import { sendMagicLinkAction } from '@/app/actions/auth';
import { Button, Input, Label } from '@/components/ui/primitives';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await sendMagicLinkAction({ email });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not send link.');
        return;
      }
      setSent(true);
    });
  };

  if (sent) {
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

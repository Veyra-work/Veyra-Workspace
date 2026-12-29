'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, ArrowRight, CheckCircle2, KeyRound, Loader2, Mail } from 'lucide-react';
import { sendMagicLinkAction, signInWithPasswordAction } from '@/app/actions/auth';
import { sanitizeNextPath } from '@/lib/auth/redirects';
import { Button, Eyebrow, Input, Label } from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/segmented-control';

export function LoginForm({
  setupPending = false,
  errorCode,
  nextPath = '/',
}: {
  setupPending?: boolean;
  errorCode?: string;
  nextPath?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'password' | 'magic'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(
    errorCode === 'access_revoked'
      ? 'Your workspace access has been suspended or revoked. Contact the Workspace Owner.'
      : errorCode === 'auth_callback_failed'
      ? 'The sign-in link expired or was invalid. Please request a fresh link.'
      : null
  );
  const [magicSent, setMagicSent] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await signInWithPasswordAction({ email, password });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Sign-in failed.');
        return;
      }
      const target = sanitizeNextPath(nextPath, window.location.origin);
      router.replace(target);
      router.refresh();
    });
  };

  const handleMagicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await sendMagicLinkAction({ email });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not send sign-in link.');
        return;
      }
      setMagicSent(true);
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <Eyebrow surface="dark">VEYRA Workspace</Eyebrow>
        <h1
          className="mt-1 text-[28px] font-medium leading-[1.1] tracking-[-0.015em] text-[#F4EFE3] sm:text-[32px]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Welcome back.
        </h1>
        <p className="mt-1 text-[13px] text-[#C8C2B4]">
          Sign in with your invited VEYRA account. Public registration is disabled.
        </p>
      </div>

      {setupPending ? (
        <div className="rounded-xl border border-[#F2C97D]/35 bg-[#BA862A]/16 px-3 py-2.5 text-xs leading-relaxed text-[#F2C97D]">
          <strong className="font-semibold">Backend Setup Pending:</strong> Configure Supabase
          credentials in <code className="rounded bg-black/30 px-1">.env.local</code> and apply
          migrations to activate live sign-in.
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#F5928C]/40 bg-[#B43A34]/22 px-3 py-2.5 text-xs text-[#F5B0AA]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <SegmentedControl
        surface="dark"
        size="md"
        ariaLabel="Sign-in method"
        layoutId="login-method-pill"
        value={tab}
        onValueChange={(v) => {
          setTab(v);
          setErrorMsg(null);
          setMagicSent(false);
        }}
        className="w-full [&_[role=tablist]]:grid [&_[role=tablist]]:w-full [&_[role=tablist]]:grid-cols-2"
        options={[
          { value: 'password', label: 'Password', icon: <KeyRound className="h-3.5 w-3.5" /> },
          { value: 'magic', label: 'Email Link', icon: <Mail className="h-3.5 w-3.5" /> },
        ]}
      />

      <AnimatePresence mode="wait">
        {tab === 'password' ? (
          <motion.form
            key="pw-form"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            onSubmit={handlePasswordSubmit}
            className="space-y-3.5"
          >
            <div className="space-y-1.5">
              <Label surface="dark" htmlFor="login-email">Work Email</Label>
              <Input
                surface="dark"
                id="login-email"
                type="email"
                autoComplete="email"
                required
                placeholder="name@veyra.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label surface="dark" htmlFor="login-password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="inline-flex min-h-[32px] items-center -my-1 px-1 text-xs text-[#E6D29F] hover:text-[#F4EFE3] transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                surface="dark"
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" size="lg" className="w-full mt-1" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in to VEYRA
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </motion.form>
        ) : magicSent ? (
          <motion.div
            key="magic-sent"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-[#6ED3A7]/35 bg-[#26805C]/18 p-4 text-center"
          >
            <CheckCircle2 className="mx-auto h-7 w-7 text-[#6ED3A7]" />
            <h2 className="mt-2 text-base font-semibold text-[#F4EFE3]">Check your inbox</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#C8C2B4]">
              If an active VEYRA Workspace account matches <strong>{email}</strong>, a one-time
              sign-in link has been sent.
            </p>
          </motion.div>
        ) : (
          <motion.form
            key="magic-form"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            onSubmit={handleMagicSubmit}
            className="space-y-3.5"
          >
            <div className="space-y-1.5">
              <Label surface="dark" htmlFor="magic-email">Work Email</Label>
              <Input
                surface="dark"
                id="magic-email"
                type="email"
                autoComplete="email"
                required
                placeholder="name@veyra.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <p className="text-xs text-[#9EB0B8]">
              Only active invited accounts receive one-time sign-in links.
            </p>
            <Button type="submit" size="lg" className="w-full" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending link…
                </>
              ) : (
                <>
                  Send one-time link
                  <Mail className="h-4 w-4" />
                </>
              )}
            </Button>
          </motion.form>
        )}
      </AnimatePresence>

      <p className="border-t border-[#F4EFE3]/10 pt-3.5 text-center text-xs text-[#9EB0B8]">
        Need access? Request a private invitation from the Workspace Owner.
      </p>

      {process.env.NEXT_PUBLIC_DEMO_PREVIEW !== 'false' ? (
        <div>
          <Link
            href="/demo"
            className="veyra-lg-control-dark flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full px-4 text-xs font-medium text-[#E6D29F] transition-colors hover:border-[#C9A96B]/55"
          >
            Explore Interactive Demo
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <p className="mt-1.5 text-center text-[11px] text-[#9EB0B8]">
            Demo · Fictional data · Isolated from the live workspace
          </p>
        </div>
      ) : null}
    </div>
  );
}

'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, ArrowRight, CheckCircle2, KeyRound, Loader2, Mail } from 'lucide-react';
import { sendMagicLinkAction, signInWithPasswordAction } from '@/app/actions/auth';
import { sanitizeNextPath } from '@/lib/auth/redirects';
import { Button, Eyebrow, Input, Label } from '@/components/ui/primitives';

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
    <div className="space-y-6">
      <div>
        <Eyebrow>VEYRA Workspace</Eyebrow>
        <h1
          className="mt-1.5 text-3xl font-medium tracking-[-0.015em] text-[#F4EFE3] sm:text-[2.25rem]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Welcome back.
        </h1>
        <p className="mt-1.5 text-sm text-[#C8C2B4]">
          Sign in with your invited VEYRA account. Public registration is disabled.
        </p>
      </div>

      {setupPending ? (
        <div className="rounded-xl border border-[#F2C97D]/35 bg-[#BA862A]/15 px-3.5 py-3 text-xs leading-relaxed text-[#F2C97D]">
          <strong className="font-semibold">Backend Setup Pending:</strong> Add your Supabase
          credentials to <code className="rounded bg-black/30 px-1">.env.local</code>, apply the
          SQL migrations in <code className="rounded bg-black/30 px-1">supabase/migrations/</code>,
          and run the owner bootstrap script to activate live authentication.
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#F5928C]/40 bg-[#B43A34]/20 px-3.5 py-3 text-xs text-[#F5928C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* Sign-in mode pill switch */}
      <div
        role="tablist"
        aria-label="Sign-in method"
        className="grid grid-cols-2 rounded-full border border-[#F4EFE3]/12 bg-[#09171E]/80 p-1"
      >
        {(
          [
            { id: 'password', label: 'Password', icon: KeyRound },
            { id: 'magic', label: 'Email Link', icon: Mail },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.id);
                setErrorMsg(null);
                setMagicSent(false);
              }}
              className={`relative flex min-h-[38px] items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                active ? 'text-[#091319]' : 'text-[#C8C2B4] hover:text-[#F4EFE3]'
              }`}
              style={{ fontFamily: 'var(--font-ui)' }}
            >
              {active ? (
                <motion.span
                  layoutId="login-method-pill"
                  transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
                  className="absolute inset-0 rounded-full bg-gradient-to-br from-[#E2CA90] to-[#C9A96B]"
                />
              ) : null}
              <Icon className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {tab === 'password' ? (
          <motion.form
            key="pw-form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            onSubmit={handlePasswordSubmit}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Work Email</Label>
              <Input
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
                <Label htmlFor="login-password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="inline-flex min-h-[36px] items-center -my-2 px-1 text-xs text-[#C9A96B] hover:text-[#EBE0A0] transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={isPending}>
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
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-[#6ED3A7]/35 bg-[#26805C]/15 p-5 text-center"
          >
            <CheckCircle2 className="mx-auto h-7 w-7 text-[#6ED3A7]" />
            <h2 className="mt-2.5 text-base font-semibold text-[#F4EFE3]">Check your inbox</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#C8C2B4]">
              If an active VEYRA Workspace account matches <strong>{email}</strong>, a one-time
              sign-in link has been sent.
            </p>
          </motion.div>
        ) : (
          <motion.form
            key="magic-form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            onSubmit={handleMagicSubmit}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="magic-email">Work Email</Label>
              <Input
                id="magic-email"
                type="email"
                autoComplete="email"
                required
                placeholder="name@veyra.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <p className="text-xs text-[#9AA2A3]">
              Only active invited accounts receive sign-in links.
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

      <p className="border-t border-[#F4EFE3]/10 pt-4 text-center text-xs text-[#9AA2A3]">
        Need access? Request a private invitation from VEYRA’s Workspace Owner.
      </p>

      {process.env.NEXT_PUBLIC_DEMO_PREVIEW !== 'false' ? (
        <div className="pt-1">
          <Link
            href="/demo"
            className="veyra-lg-control flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full px-4 text-xs font-medium text-[#EBE0A0] transition-colors hover:border-[#C9A96B]/55"
          >
            Explore Interactive Demo Preview
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <p className="mt-1.5 text-center text-[11px] text-[#9AA2A3]">
            Fictional sample data · Isolated from the live workspace
          </p>
        </div>
      ) : null}
    </div>
  );
}

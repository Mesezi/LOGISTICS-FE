'use client';

import { useState } from 'react';
import { useSignIn } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mail } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

type Step = 'credentials' | 'mfa';

const credentialsSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

const mfaSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
});

type CredentialsValues = z.infer<typeof credentialsSchema>;
type MfaValues = z.infer<typeof mfaSchema>;

export default function SignInPage() {
  const { signIn, fetchStatus } = useSignIn();
  const router = useRouter();

  const [step, setStep] = useState<Step>('credentials');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const credentialsForm = useForm<CredentialsValues>({
    resolver: zodResolver(credentialsSchema),
    mode: 'onBlur',
    defaultValues: { email: '', password: '' },
  });
  const mfaForm = useForm<MfaValues>({
    resolver: zodResolver(mfaSchema),
    mode: 'onBlur',
    defaultValues: { code: '' },
  });

  const busy = loading || fetchStatus === 'fetching';

  async function finalize() {
    if (!signIn) return;
    const { error: finalError } = await signIn.finalize({
      navigate: async ({ decorateUrl }) => {
        const dest = decorateUrl('/');
        if (dest.startsWith('http')) {
          window.location.href = dest;
        } else {
          router.push(dest);
        }
      },
    });
    if (finalError) setError(finalError.message ?? 'Could not complete sign-in.');
  }

  async function handleSignIn({ email, password }: CredentialsValues) {
    if (!signIn) return;
    setLoading(true);
    setError('');

    const { error: pwError } = await signIn.password({ emailAddress: email, password });
    if (pwError) {
      setError(pwError.message ?? 'Sign in failed.');
      setLoading(false);
      return;
    }

    if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
      const { error: sendError } = await signIn.mfa.sendEmailCode();
      if (sendError) {
        setError(sendError.message ?? 'Could not send verification code.');
        setLoading(false);
        return;
      }
      setStep('mfa');
      setLoading(false);
      return;
    }

    await finalize();
    setLoading(false);
  }

  async function handleMfa({ code }: MfaValues) {
    if (!signIn) return;
    setLoading(true);
    setError('');

    const { error: verifyError } = await signIn.mfa.verifyEmailCode({ code });
    if (verifyError) {
      setError(verifyError.message ?? 'Invalid code.');
      setLoading(false);
      return;
    }
    await finalize();
    setLoading(false);
  }

  /* â”€â”€ MFA screen â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  if (step === 'mfa') {
    return (
      <div className="space-y-6">
        <div>
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-card-alt text-2xl text-brand">
            <Mail size={20} strokeWidth={1.8} />
          </div>
          <h1 className="text-2xl font-bold text-ink">Check your email</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Code sent to <span className="font-semibold text-ink">{credentialsForm.getValues('email')}</span>
          </p>
        </div>

        {error && <ErrorBanner message={error} />}

        <form onSubmit={mfaForm.handleSubmit(handleMfa)} className="space-y-5" noValidate>
          <div>
            <label htmlFor="mfaCode" className="mb-1.5 block text-sm font-semibold text-ink">
              Verification code
            </label>
            <input
              id="mfaCode"
              type="text"
              inputMode="numeric"
              autoFocus
              placeholder="6-digit code"
              aria-invalid={!!mfaForm.formState.errors.code}
              {...mfaForm.register('code')}
              className={`${inputCls} text-center text-xl font-bold tracking-[0.5em]`}
            />
            {mfaForm.formState.errors.code && (
              <p role="alert" className="mt-1.5 text-xs text-loss">{mfaForm.formState.errors.code.message}</p>
            )}
          </div>
          <PrimaryButton loading={busy} label="Verify & sign in" loadingLabel="Verifying..." />
        </form>

        <button
          type="button"
          onClick={() => { setStep('credentials'); setError(''); mfaForm.reset(); }}
          className="flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ChevronLeft />
          Back
        </button>
      </div>
    );
  }

  /* â”€â”€ Credentials screen â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Welcome back</h1>
        <p className="mt-1 text-sm text-ink-muted">Sign in to continue to your account</p>
      </div>

      {error && <ErrorBanner message={error} />}

      <form onSubmit={credentialsForm.handleSubmit(handleSignIn)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-ink">
            Email address
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-grey">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m2 7 10 7 10-7" />
              </svg>
            </span>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={!!credentialsForm.formState.errors.email}
              {...credentialsForm.register('email')}
              className={`${inputCls} pl-10`}
            />
          </div>
          {credentialsForm.formState.errors.email && (
            <p role="alert" className="mt-1.5 text-xs text-loss">{credentialsForm.formState.errors.email.message}</p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-semibold text-ink">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-brand transition-colors hover:text-brand-dark"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-grey">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
            </span>
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              aria-invalid={!!credentialsForm.formState.errors.password}
              {...credentialsForm.register('password')}
              className={`${inputCls} pl-10 pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-3.5 flex items-center text-ink-grey transition-colors hover:text-ink-muted"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {credentialsForm.formState.errors.password && (
            <p role="alert" className="mt-1.5 text-xs text-loss">{credentialsForm.formState.errors.password.message}</p>
          )}
        </div>

        <PrimaryButton loading={busy} label="Sign in" loadingLabel="Signing in..." />
      </form>

      <p className="text-center text-sm text-ink-muted">
        Don&apos;t have an account?{' '}
        <Link href="/sign-up" className="font-semibold text-brand transition-colors hover:text-brand-dark">
          Create one
        </Link>
      </p>
    </div>
  );
}

/* â”€â”€ Shared â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

const inputCls =
  'w-full rounded-xl border border-border bg-page/70 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-ink-grey focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10';

function PrimaryButton({ loading, label, loadingLabel }: { loading: boolean; label: string; loadingLabel: string }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-md shadow-red-100 transition hover:bg-brand-dark hover:shadow-lg active:scale-[0.99] disabled:opacity-60"
    >
      {loading ? <><Spinner />{loadingLabel}</> : label}
    </button>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
      <svg className="mt-px h-4 w-4 shrink-0 text-red-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
      {message}
    </div>
  );
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

function ChevronLeft() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M19 12H5M12 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Eye() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOff() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" strokeLinecap="round" />
      <line x1="1" y1="1" x2="23" y2="23" strokeLinecap="round" />
    </svg>
  );
}

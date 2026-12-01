import { useState } from 'preact/hooks';
import { route } from 'preact-router';
import { useAuth } from '../hooks/useAuth';
import { showToast } from '../components/Toaster';
import { AuthLayout } from '../components/AuthLayout';

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!email) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = 'Invalid email format';
    if (!password) newErrors.password = 'Password is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      await login(email, password);
      showToast({ type: 'success', title: 'Welcome back' });
      if (window.location.pathname === '/login' || window.location.pathname === '/register') {
        route('/', true);
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Login failed', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in to your workspace"
      subtitle="Manage properties, tenants and rent collection from one place."
      footer={
        <p className="text-center text-[13px] text-ink-500 dark:text-ink-400">
          New to RenTEX?{' '}
          <a href="/register" className="font-medium text-brand-700 hover:underline dark:text-brand-300">
            Create an account
          </a>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="form-group">
          <label htmlFor="email" className="label">Email address</label>
          <input
            id="email"
            type="email"
            className={`input ${errors.email ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : ''}`}
            value={email}
            onInput={(e: Event) => {
              setEmail((e.currentTarget as HTMLInputElement).value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
            }}
            placeholder="you@example.com"
            autoComplete="email"
            disabled={loading}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'email-error' : undefined}
          />
          {errors.email && <p id="email-error" className="form-error">{errors.email}</p>}
        </div>

        <div className="form-group">
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="label mb-0">Password</label>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              className={`input pr-10 ${errors.password ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : ''}`}
              value={password}
              onInput={(e: Event) => {
                setPassword((e.currentTarget as HTMLInputElement).value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
              }}
              placeholder="Enter your password"
              autoComplete="current-password"
              disabled={loading}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-ink-400 hover:text-ink-600 dark:hover:text-ink-200"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              tabIndex={-1}
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
          {errors.password && <p id="password-error" className="form-error">{errors.password}</p>}
        </div>

        <button type="submit" className="btn-primary btn-lg btn-block mt-2" disabled={loading}>
          {loading ? (
            <>
              <Spinner />
              Signing in…
            </>
          ) : (
            'Sign in'
          )}
        </button>
      </form>

      {import.meta.env.VITE_DEMO_MODE === 'true' && (
        <div className="mt-5 rounded-lg border border-ink-200 bg-ink-50/70 p-3.5 dark:border-ink-800 dark:bg-ink-900/60">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-ink-700 dark:text-ink-200">Demo workspace</p>
              <p className="mt-0.5 truncate font-mono text-[11.5px] text-ink-500 dark:text-ink-400">demo@rentex.app · demo123</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEmail('demo@rentex.app');
                setPassword('demo123');
                setErrors({});
              }}
              className="btn-secondary btn-sm flex-shrink-0"
            >
              Fill
            </button>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
      <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12s3.5-6.75 9.75-6.75S21.75 12 21.75 12s-3.5 6.75-9.75 6.75S2.25 12 2.25 12z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.584 10.587a3 3 0 004.243 4.243M9.878 5.51A10.4 10.4 0 0112 5.25c6.25 0 9.75 6.75 9.75 6.75a17.6 17.6 0 01-3.29 4.09M6.11 6.6A17.7 17.7 0 002.25 12s3.5 6.75 9.75 6.75c1.3 0 2.48-.29 3.53-.76" />
    </svg>
  );
}

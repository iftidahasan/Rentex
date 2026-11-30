import { useState } from 'preact/hooks';
import { route } from 'preact-router';
import { useAuth } from '../hooks/useAuth';
import { showToast } from '../components/Toaster';
import { AuthLayout } from '../components/AuthLayout';

type OrgType = 'individual_landlord' | 'property_management_company';

export function RegisterPage() {
  const { register } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    organizationName: '',
    organizationType: 'individual_landlord' as OrgType,
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.email) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format';
    if (!formData.password) newErrors.password = 'Password is required';
    else if (formData.password.length < 8) newErrors.password = 'Password must be at least 8 characters';
    if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'Passwords do not match';
    if (!formData.organizationName.trim()) newErrors.organizationName = 'Organization name is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      await register({
        name: formData.name,
        email: formData.email,
        phone: formData.phone || undefined,
        password: formData.password,
        organizationName: formData.organizationName,
        organizationType: formData.organizationType,
      });
      showToast({ type: 'success', title: 'Account created', message: 'Welcome to RenTEX' });
      route('/', true);
    } catch (error: any) {
      showToast({ type: 'error', title: 'Registration failed', message: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  return (
    <AuthLayout
      wide
      title="Create your workspace"
      subtitle="Set up your organization and start billing rent in minutes."
      footer={
        <p className="text-center text-[13px] text-ink-500 dark:text-ink-400">
          Already have an account?{' '}
          <a href="/login" className="font-medium text-brand-700 hover:underline dark:text-brand-300">
            Sign in
          </a>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="form-grid-2">
          <div className="form-group">
            <label htmlFor="name" className="label">Full name</label>
            <input
              id="name"
              type="text"
              className={`input ${errors.name ? 'border-red-400' : ''}`}
              value={formData.name}
              onChange={(e: Event) => handleChange('name', (e.currentTarget as HTMLInputElement).value)}
              placeholder="Rahim Uddin"
              autoComplete="name"
              disabled={loading}
              aria-invalid={!!errors.name}
            />
            {errors.name && <p className="form-error">{errors.name}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="phone" className="label">Phone <span className="font-normal text-ink-400">(optional)</span></label>
            <input
              id="phone"
              type="tel"
              className="input"
              value={formData.phone}
              onChange={(e: Event) => handleChange('phone', (e.currentTarget as HTMLInputElement).value)}
              placeholder="+880 1712 345678"
              autoComplete="tel"
              disabled={loading}
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="email" className="label">Work email</label>
          <input
            id="email"
            type="email"
            className={`input ${errors.email ? 'border-red-400' : ''}`}
            value={formData.email}
            onChange={(e: Event) => handleChange('email', (e.currentTarget as HTMLInputElement).value)}
            placeholder="you@example.com"
            autoComplete="email"
            disabled={loading}
            aria-invalid={!!errors.email}
          />
          {errors.email && <p className="form-error">{errors.email}</p>}
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label htmlFor="password" className="label">Password</label>
            <input
              id="password"
              type="password"
              className={`input ${errors.password ? 'border-red-400' : ''}`}
              value={formData.password}
              onChange={(e: Event) => handleChange('password', (e.currentTarget as HTMLInputElement).value)}
              placeholder="Min. 8 characters"
              autoComplete="new-password"
              disabled={loading}
              aria-invalid={!!errors.password}
            />
            {errors.password && <p className="form-error">{errors.password}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword" className="label">Confirm password</label>
            <input
              id="confirmPassword"
              type="password"
              className={`input ${errors.confirmPassword ? 'border-red-400' : ''}`}
              value={formData.confirmPassword}
              onChange={(e: Event) => handleChange('confirmPassword', (e.currentTarget as HTMLInputElement).value)}
              placeholder="Repeat password"
              autoComplete="new-password"
              disabled={loading}
              aria-invalid={!!errors.confirmPassword}
            />
            {errors.confirmPassword && <p className="form-error">{errors.confirmPassword}</p>}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="organizationName" className="label">Organization name</label>
          <input
            id="organizationName"
            type="text"
            className={`input ${errors.organizationName ? 'border-red-400' : ''}`}
            value={formData.organizationName}
            onChange={(e: Event) => handleChange('organizationName', (e.currentTarget as HTMLInputElement).value)}
            placeholder="e.g. Gulshan Properties"
            disabled={loading}
            aria-invalid={!!errors.organizationName}
          />
          {errors.organizationName && <p className="form-error">{errors.organizationName}</p>}
        </div>

        <div className="form-group">
          <span className="label">Organization type</span>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <OrgTypeOption
              title="Individual landlord"
              description="You own and rent out your own properties."
              selected={formData.organizationType === 'individual_landlord'}
              onSelect={() => handleChange('organizationType', 'individual_landlord')}
              disabled={loading}
            />
            <OrgTypeOption
              title="Management company"
              description="You manage properties for multiple owners."
              selected={formData.organizationType === 'property_management_company'}
              onSelect={() => handleChange('organizationType', 'property_management_company')}
              disabled={loading}
            />
          </div>
        </div>

        <button type="submit" className="btn-primary btn-lg btn-block mt-1" disabled={loading}>
          {loading ? (
            <>
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Creating workspace…
            </>
          ) : (
            'Create workspace'
          )}
        </button>

        <p className="text-center text-[11.5px] leading-4 text-ink-400">
          By continuing you agree to keep tenant and payment records accurate and lawful.
        </p>
      </form>
    </AuthLayout>
  );
}

function OrgTypeOption({
  title,
  description,
  selected,
  onSelect,
  disabled,
}: {
  title: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      disabled={disabled}
      className={`rounded-lg border p-3 text-left transition-all ${
        selected
          ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500/30 dark:border-brand-500 dark:bg-brand-500/10'
          : 'border-ink-200 bg-white hover:border-ink-300 dark:border-ink-700 dark:bg-ink-900 dark:hover:border-ink-600'
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className={`text-[13px] font-medium ${selected ? 'text-brand-800 dark:text-brand-200' : 'text-ink-900 dark:text-white'}`}>
          {title}
        </span>
        <span
          className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border ${
            selected ? 'border-brand-600 bg-brand-600' : 'border-ink-300 dark:border-ink-600'
          }`}
        >
          {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
        </span>
      </span>
      <span className="mt-1 block text-[12px] leading-4 text-ink-500 dark:text-ink-400">{description}</span>
    </button>
  );
}

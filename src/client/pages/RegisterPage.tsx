import { useState } from 'preact/hooks';
import { route } from 'preact-router';
import { useAuth } from '../hooks/useAuth';
import { showToast } from '../components/Toaster';
// Use regular <a> tag for navigation

export function RegisterPage() {
  const { register } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    organizationName: '',
    organizationType: 'individual_landlord' as 'individual_landlord' | 'property_management_company',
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
      showToast({ type: 'success', title: 'Account created!', message: 'Welcome to RenTEX' });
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
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="card p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-primary-600 rounded-xl flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Create Account</h1>
            <p className="text-gray-500 dark:text-gray-400 mt-2">Start managing your rental properties today</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="form-group">
              <label htmlFor="name" className="label">Full Name</label>
              <input
                id="name"
                type="text"
                className="input"
                value={formData.name}
                onChange={(e: Event) => handleChange('name', (e.currentTarget as HTMLInputElement).value)}
                placeholder="John Doe"
                autoComplete="name"
                disabled={loading}
                aria-invalid={!!errors.name}
              />
              {errors.name && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.name}</p>}
            </div>

            <div className="form-group">
              <label htmlFor="email" className="label">Email</label>
              <input
                id="email"
                type="email"
                className="input"
                value={formData.email}
                onChange={(e: Event) => handleChange('email', (e.currentTarget as HTMLInputElement).value)}
                placeholder="you@example.com"
                autoComplete="email"
                disabled={loading}
                aria-invalid={!!errors.email}
              />
              {errors.email && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.email}</p>}
            </div>

            <div className="form-group">
              <label htmlFor="phone" className="label">Phone (optional)</label>
              <input
                id="phone"
                type="tel"
                className="input"
                value={formData.phone}
                onChange={(e: Event) => handleChange('phone', (e.currentTarget as HTMLInputElement).value)}
                placeholder="+8801712345678"
                autoComplete="tel"
                disabled={loading}
              />
            </div>

            <div className="form-group">
              <label htmlFor="password" className="label">Password</label>
              <input
                id="password"
                type="password"
                className="input"
                value={formData.password}
                onChange={(e: Event) => handleChange('password', (e.currentTarget as HTMLInputElement).value)}
                placeholder="••••••••"
                autoComplete="new-password"
                disabled={loading}
                aria-invalid={!!errors.password}
              />
              {errors.password && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.password}</p>}
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword" className="label">Confirm Password</label>
              <input
                id="confirmPassword"
                type="password"
                className="input"
                value={formData.confirmPassword}
                onChange={(e: Event) => handleChange('confirmPassword', (e.currentTarget as HTMLInputElement).value)}
                placeholder="••••••••"
                autoComplete="new-password"
                disabled={loading}
                aria-invalid={!!errors.confirmPassword}
              />
              {errors.confirmPassword && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.confirmPassword}</p>}
            </div>

            <div className="form-group">
              <label htmlFor="organizationName" className="label">Organization Name</label>
              <input
                id="organizationName"
                type="text"
                className="input"
                value={formData.organizationName}
                onChange={(e: Event) => handleChange('organizationName', (e.currentTarget as HTMLInputElement).value)}
                placeholder="My Properties"
                disabled={loading}
                aria-invalid={!!errors.organizationName}
              />
              {errors.organizationName && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.organizationName}</p>}
            </div>

            <div className="form-group">
              <label className="label">Organization Type</label>
              <div className="grid grid-cols-2 gap-3">
                <label className="relative">
                  <input
                    type="radio"
                    name="organizationType"
                    value="individual_landlord"
                    checked={formData.organizationType === 'individual_landlord'}
                    onChange={() => handleChange('organizationType', 'individual_landlord')}
                    className="sr-only"
                    disabled={loading}
                  />
                  <div className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${formData.organizationType === 'individual_landlord' ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'}`}>
                    <div className="font-medium">Individual Landlord</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">Single owner, multiple properties</div>
                  </div>
                </label>
                <label className="relative">
                  <input
                    type="radio"
                    name="organizationType"
                    value="property_management_company"
                    checked={formData.organizationType === 'property_management_company'}
                    onChange={() => handleChange('organizationType', 'property_management_company')}
                    className="sr-only"
                    disabled={loading}
                  />
                  <div className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${formData.organizationType === 'property_management_company' ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'}`}>
                    <div className="font-medium">Management Company</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">Multiple owners, managed properties</div>
                  </div>
                </label>
              </div>
            </div>

            <button
              type="submit"
              className="w-full btn-primary py-3"
              disabled={loading}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Creating account...
                </span>
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
            Already have an account?{' '}
            <a href="/login" className="text-primary-600 dark:text-primary-400 hover:underline font-medium">
              Sign in
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
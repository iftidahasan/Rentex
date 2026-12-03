import { ComponentChildren } from 'preact';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ComponentChildren;
  footer?: ComponentChildren;
  wide?: boolean;
}

const highlights = [
  {
    title: 'Rent, invoices and payments in one ledger',
    description: 'Track every taka from billing to collection with paisa-level accuracy.',
  },
  {
    title: 'Built for Bangladeshi landlords',
    description: 'BDT currency, Asia/Dhaka dates and WhatsApp click-to-chat reminders.',
  },
  {
    title: 'Multi-owner, multi-property, isolated',
    description: 'Organization-scoped data with role-based access on every request.',
  },
];

export function AuthLayout({ title, subtitle, children, footer, wide = false }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen bg-white dark:bg-ink-950">
      {/* Brand panel */}
      <div className="relative hidden w-[46%] max-w-[620px] flex-col justify-between overflow-hidden bg-ink-950 p-10 lg:flex xl:p-14">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(80% 55% at 15% 0%, rgba(38,145,110,0.28) 0%, rgba(11,16,21,0) 62%), radial-gradient(60% 45% at 100% 100%, rgba(38,145,110,0.14) 0%, rgba(11,16,21,0) 60%)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.14) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            maskImage: 'radial-gradient(70% 60% at 30% 20%, black 0%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(70% 60% at 30% 20%, black 0%, transparent 100%)',
          }}
          aria-hidden="true"
        />

        <div className="relative">
          <a href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-brand-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_6px_16px_rgba(0,0,0,0.35)]">
              <svg className="h-[19px] w-[19px] text-white" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 21V5.25A1.25 1.25 0 015.75 4h7.5a1.25 1.25 0 011.25 1.25V21M14.5 21V9.5h3.75A1.25 1.25 0 0119.5 10.75V21M8 8h1.5M8 11.5h1.5M8 15h1.5M11.5 8H13M11.5 11.5H13M11.5 15H13" />
              </svg>
            </span>
            <span className="leading-none">
              <span className="block text-[16px] font-semibold tracking-tight text-white">RenTEX</span>
              <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.16em] text-white/35">Rental operations</span>
            </span>
          </a>
        </div>

        <div className="relative max-w-md">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/60">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
            Property management, simplified
          </p>
          <h2 className="text-[30px] font-semibold leading-[38px] tracking-tight text-white xl:text-[34px] xl:leading-[42px]">
            The operating system for rental portfolios.
          </h2>
          <p className="mt-3 text-[14px] leading-6 text-white/50">
            Replace scattered spreadsheets with one auditable record of properties, tenants, rent and expenses.
          </p>

          <ul className="mt-8 space-y-5">
            {highlights.map((item) => (
              <li key={item.title} className="flex gap-3">
                <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-brand-500/15 ring-1 ring-inset ring-brand-400/25">
                  <svg className="h-3 w-3 text-brand-300" fill="none" stroke="currentColor" strokeWidth={2.4} viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                </span>
                <span>
                  <span className="block text-[13.5px] font-medium text-white/90">{item.title}</span>
                  <span className="mt-0.5 block text-[12.5px] leading-5 text-white/40">{item.description}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-4 text-[11px] text-white/35">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-1 rounded-full bg-white/30" /> BDT currency
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-1 rounded-full bg-white/30" /> Asia/Dhaka
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-1 rounded-full bg-white/30" /> Org-level isolation
          </span>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className={wide ? 'w-full max-w-[460px]' : 'w-full max-w-[380px]'}>
            <div className="mb-8 flex items-center gap-2.5 lg:hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-brand-600">
                <svg className="h-[19px] w-[19px] text-white" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 21V5.25A1.25 1.25 0 015.75 4h7.5a1.25 1.25 0 011.25 1.25V21M14.5 21V9.5h3.75A1.25 1.25 0 0119.5 10.75V21M8 8h1.5M8 11.5h1.5M8 15h1.5" />
                </svg>
              </span>
              <span className="text-[16px] font-semibold tracking-tight text-ink-900 dark:text-white">RenTEX</span>
            </div>

            <h1 className="text-[24px] font-semibold tracking-tight text-ink-900 dark:text-white">{title}</h1>
            <p className="mt-1.5 text-[13.5px] leading-5 text-ink-500 dark:text-ink-400">{subtitle}</p>

            <div className="mt-7">{children}</div>

            {footer && <div className="mt-6">{footer}</div>}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-ink-100 px-5 py-4 text-[11px] text-ink-400 dark:border-ink-800 sm:px-8">
          <span>© {new Date().getFullYear()} RenTEX · Built by TekNix InfosYs Ltd.</span>
          <span className="hidden sm:inline">Built for Bangladesh · BDT · Asia/Dhaka</span>
        </div>
      </div>
    </div>
  );
}

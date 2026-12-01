import { useState, useEffect, useCallback, useRef } from 'preact/hooks';
import { ComponentChildren } from 'preact';
import { tenantApi, unitApi } from '../utils/api';
import { formatCurrency, getCurrentDateInDhaka, takaInputToPaisa } from '../../shared/utils';
import { showToast } from './Toaster';
import { Modal, FormField, FormGrid, FormSection, FormActions, Input, Select, Textarea, RadioGroup } from './Modal';

interface WizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (result: { tenantId: string; agreementId: string; unitId: string }) => void;
  prefillUnitId?: string;
}

type WizardStep = 'tenant' | 'unit' | 'agreement' | 'deposit' | 'review';

interface TenantSearchResult {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  status: string;
}

interface VacantUnit {
  id: string;
  unit_number: string;
  unit_type: string;
  monthly_rent_paisa: number;
  security_deposit_paisa: number;
  floor_label: string;
  building_name: string;
  property_name: string;
}

interface WizardData {
  // Tenant step
  tenantId?: string;
  tenantSearch: string;
  searchResults: TenantSearchResult[];
  newTenant: {
    name: string;
    phone: string;
    email: string;
    idReference: string;
    emergencyContact: string;
  };
  useExistingTenant: boolean;

  // Unit step
  unitId: string;
  units: VacantUnit[];

  // Agreement step
  startDate: string;
  endDate: string;
  monthlyRentPaisa: number;
  securityDepositPaisa: number;
  rentDueDay: number;
  billingDay: number;
  terms: string;
  notes: string;

  // Deposit step
  depositDuePaisa: number;
  depositReceivedPaisa: number;
  depositPaymentMethod: 'cash' | 'bank' | 'bkash' | 'nagad' | 'other';
  depositTransactionRef: string;

  // Validation errors
  errors: Record<string, string>;
}

const STEPS: { key: WizardStep; label: string; icon: ComponentChildren }[] = [
  { key: 'tenant', label: 'Tenant', icon: <UserIcon className="h-4 w-4" /> },
  { key: 'unit', label: 'Unit', icon: <DoorIcon className="h-4 w-4" /> },
  { key: 'agreement', label: 'Agreement', icon: <DocumentIcon className="h-4 w-4" /> },
  { key: 'deposit', label: 'Deposit', icon: <WalletIcon className="h-4 w-4" /> },
  { key: 'review', label: 'Review', icon: <CheckCircleIcon className="h-4 w-4" /> },
];

const initialData: WizardData = {
  tenantSearch: '',
  searchResults: [],
  newTenant: { name: '', phone: '', email: '', idReference: '', emergencyContact: '' },
  useExistingTenant: false,
  unitId: '',
  units: [],
  startDate: getCurrentDateInDhaka(),
  endDate: '',
  monthlyRentPaisa: 0,
  securityDepositPaisa: 0,
  rentDueDay: 5,
  billingDay: 1,
  terms: '',
  notes: '',
  depositDuePaisa: 0,
  depositReceivedPaisa: 0,
  depositPaymentMethod: 'cash',
  depositTransactionRef: '',
  errors: {},
};

export function TenantOnboardingWizard({ isOpen, onClose, onSuccess, prefillUnitId }: WizardProps) {
  const [step, setStep] = useState<WizardStep>('tenant');
  const [data, setData] = useState<WizardData>(initialData);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [searchDebounce, setSearchDebounce] = useState('');
  const searchRequestId = useRef(0);

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      searchRequestId.current += 1;
      setStep('tenant');
      setData(initialData);
      setSearchDebounce('');
    } else if (prefillUnitId) {
      setData(prev => ({ ...prev, unitId: prefillUnitId }));
    }
  }, [isOpen, prefillUnitId]);

  // Load vacant units when wizard opens
  useEffect(() => {
    if (isOpen) {
      loadUnits();
    }
  }, [isOpen]);

  // Debounced tenant search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchDebounce.trim().length >= 2) {
        searchTenants(searchDebounce);
      } else {
        searchRequestId.current += 1;
        setData(prev => ({ ...prev, searchResults: [] }));
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchDebounce]);

  const loadUnits = async () => {
    try {
      const res = await unitApi.getVacant();
      if (res.success) {
        setData(prev => ({ ...prev, units: res.data.units }));
        // Auto-select prefilled unit or first available
        if (prefillUnitId && res.data.units.some((u: VacantUnit) => u.id === prefillUnitId)) {
          setData(prev => ({ ...prev, unitId: prefillUnitId }));
        } else if (res.data.units.length > 0 && !data.unitId) {
          setData(prev => ({ ...prev, unitId: res.data.units[0].id }));
        }
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed to load units', message: error.message });
    }
  };

  const searchTenants = async (query: string) => {
    const requestId = ++searchRequestId.current;
    try {
      const res = await tenantApi.list({ search: query, status: 'active' });
      // Ignore responses that arrive after a newer search or a reset.
      if (requestId !== searchRequestId.current) return;
      if (res.success) {
        setData(prev => ({ ...prev, searchResults: res.data.tenants }));
      }
    } catch (error) {
      // Silently fail search
    }
  };

  const handleSearchChange = (value: string) => {
    searchRequestId.current += 1;
    setSearchDebounce(value);
    setData(prev => ({ ...prev, tenantSearch: value }));
  };

  const selectExistingTenant = (tenant: TenantSearchResult) => {
    searchRequestId.current += 1;
    setData(prev => ({
      ...prev,
      tenantId: tenant.id,
      useExistingTenant: true,
      newTenant: { name: tenant.name, phone: tenant.phone, email: tenant.email || '', idReference: '', emergencyContact: '' },
      searchResults: [],
      tenantSearch: '',
    }));
  };

  const createNewTenant = () => {
    searchRequestId.current += 1;
    setData(prev => ({ ...prev, useExistingTenant: false, tenantId: undefined, searchResults: [] }));
  };

  const updateField = <K extends keyof WizardData>(key: K, value: WizardData[K]) => {
    setData(prev => ({ ...prev, [key]: value, errors: { ...prev.errors, [key]: '' } }));
  };

  const validateStep = (currentStep: WizardStep): boolean => {
    const newErrors: Record<string, string> = {};

    switch (currentStep) {
      case 'tenant':
        if (data.useExistingTenant) {
          if (!data.tenantId) newErrors.tenantId = 'Please select a tenant';
        } else {
          if (!data.newTenant.name.trim()) newErrors['newTenant.name'] = 'Name is required';
          if (!data.newTenant.phone.trim()) newErrors['newTenant.phone'] = 'Phone is required';
        }
        break;
      case 'unit':
        if (!data.unitId) newErrors.unitId = 'Please select a unit';
        break;
      case 'agreement':
        if (!data.startDate) newErrors.startDate = 'Start date is required';
        if (data.monthlyRentPaisa <= 0) newErrors.monthlyRentPaisa = 'Monthly rent must be greater than 0';
        if (data.rentDueDay < 1 || data.rentDueDay > 31) newErrors.rentDueDay = 'Rent due day must be 1-31';
        if (data.billingDay < 1 || data.billingDay > 31) newErrors.billingDay = 'Billing day must be 1-31';
        break;
      case 'deposit':
        if (data.depositReceivedPaisa > data.depositDuePaisa) {
          newErrors.depositReceivedPaisa = 'Received amount cannot exceed due amount';
        }
        break;
    }

    setData(prev => ({ ...prev, errors: newErrors }));
    return Object.keys(newErrors).length === 0;
  };

  const nextStep = () => {
    if (validateStep(step)) {
      const currentIndex = STEPS.findIndex(s => s.key === step);
      if (currentIndex < STEPS.length - 1) {
        setStep(STEPS[currentIndex + 1].key);
      }
    }
  };

  const prevStep = () => {
    const currentIndex = STEPS.findIndex(s => s.key === step);
    if (currentIndex > 0) {
      setStep(STEPS[currentIndex - 1].key);
    }
  };

  const getSelectedUnit = () => data.units.find(u => u.id === data.unitId);

  const handleSubmit = async () => {
    if (!validateStep('review')) return;

    setSubmitting(true);
    try {
      const selectedUnit = getSelectedUnit();
      const res = await tenantApi.onboard({
        tenantId: data.useExistingTenant ? data.tenantId : undefined,
        tenant: data.useExistingTenant ? undefined : {
          name: data.newTenant.name,
          phone: data.newTenant.phone,
          email: data.newTenant.email || undefined,
          idReference: data.newTenant.idReference || undefined,
          emergencyContact: data.newTenant.emergencyContact || undefined,
        },
        unitId: data.unitId,
        startDate: data.startDate,
        endDate: data.endDate || undefined,
        monthlyRentPaisa: data.monthlyRentPaisa,
        securityDepositPaisa: data.securityDepositPaisa,
        rentDueDay: data.rentDueDay,
        billingDay: data.billingDay,
        terms: data.terms || undefined,
        notes: data.notes || undefined,
        depositDuePaisa: data.depositDuePaisa,
        depositReceivedPaisa: data.depositReceivedPaisa,
        depositPaymentMethod: data.depositReceivedPaisa > 0 ? data.depositPaymentMethod : undefined,
        depositTransactionRef: data.depositTransactionRef || undefined,
      });

      if (res.success) {
        showToast({ type: 'success', title: 'Tenant onboarded successfully' });
        onSuccess(res.data);
        onClose();
      }
    } catch (error: any) {
      showToast({ type: 'error', title: 'Onboarding failed', message: error.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const currentStepIndex = STEPS.findIndex(s => s.key === step);
  const canGoNext = currentStepIndex < STEPS.length - 1;
  const isLastStep = step === 'review';
  const selectedUnit = getSelectedUnit();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Onboard Tenant"
      size="xl"
      showClose={!submitting}
    >
      <div className="space-y-6">
        {/* Progress Steps */}
        <div className="wizard-progress mb-6">
          <div className="flex items-center justify-between">
            {STEPS.map((s, i) => (
              <div key={s.key} className="flex flex-col items-center flex-1 relative">
                {i > 0 && (
                  <div className="absolute top-5 left-0 w-full h-1 -z-10" style={{ left: '-50%' }}>
                    <div className={`h-full rounded ${i <= currentStepIndex ? 'bg-brand-600' : 'bg-ink-200 dark:bg-ink-700'}`} />
                  </div>
                )}
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                  i < currentStepIndex ? 'bg-brand-600 text-white' :
                  i === currentStepIndex ? 'bg-brand-600 text-white ring-4 ring-brand-600/20' :
                  'bg-ink-100 text-ink-400 dark:bg-ink-800 dark:text-ink-500'
                }`}>
                  {i < currentStepIndex ? <CheckIcon className="h-5 w-5" /> : s.icon}
                </div>
                <span className={`mt-2 text-xs text-center font-medium ${i <= currentStepIndex ? 'text-ink-900 dark:text-white' : 'text-ink-400 dark:text-ink-500'}`}>
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Step Content */}
        <form onSubmit={e => { e.preventDefault(); handleSubmit(); }} className="space-y-6">
          {/* Step 1: Tenant */}
          {step === 'tenant' && (
            <div className="space-y-6" data-step="tenant">
              <FormSection title="Select or Create Tenant">
                <p className="text-sm text-ink-500 dark:text-ink-400 mb-4">
                  Search for an existing tenant by name or phone, or create a new one.
                </p>

                <FormField label="Search Tenants" hint="Type at least 2 characters to search">
                  <Input
                    type="text"
                    value={data.tenantSearch}
                    onInput={(e: Event) => handleSearchChange((e.currentTarget as HTMLInputElement).value)}
                    placeholder="Search by name, phone, or email..."
                  />
                </FormField>

                {data.searchResults.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-ink-700 dark:text-ink-300">Search Results</p>
                    {data.searchResults.map(tenant => (
                      <button
                        type="button"
                        key={tenant.id}
                        onClick={() => selectExistingTenant(tenant)}
                        className={`w-full p-3 rounded-lg border transition-colors text-left ${
                          data.tenantId === tenant.id
                            ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10'
                            : 'border-ink-200 hover:border-ink-300 hover:bg-ink-50 dark:border-ink-700 dark:hover:bg-ink-800'
                        }`}
                      >
                        <div className="font-medium text-ink-900 dark:text-white">{tenant.name}</div>
                        <div className="text-sm text-ink-500 dark:text-ink-400">{tenant.phone}</div>
                        {tenant.email && <div className="text-sm text-ink-500 dark:text-ink-400">{tenant.email}</div>}
                        <span className="badge badge-success mt-1">Active</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="pt-4 border-t border-ink-200 dark:border-ink-700">
                  <p className="text-sm font-medium text-ink-700 dark:text-ink-300 mb-3">
                    {data.useExistingTenant && data.tenantId ? (
                      <>Editing: <span className="font-normal">{data.newTenant.name}</span> (<span className="font-normal">{data.newTenant.phone}</span>)</>
                    ) : (
                      'Or create a new tenant'
                    )}
                  </p>
                  {data.useExistingTenant && data.tenantId ? (
                    <button type="button" onClick={createNewTenant} className="btn-secondary btn-sm">
                      Create Different Tenant
                    </button>
                  ) : (
                    <div className="space-y-4">
                      <FormGrid columns={2}>
                        <FormField label="Full Name" required>
                          <Input
                            value={data.newTenant.name}
                            onChange={(e: Event) => updateField('newTenant', { ...data.newTenant, name: (e.currentTarget as HTMLInputElement).value })}
                            placeholder="Ahmed Ali"
                            required
                          />
                          {data.errors['newTenant.name'] && <p className="form-error">{data.errors['newTenant.name']}</p>}
                        </FormField>
                        <FormField label="Phone" required hint="Bangladesh format: +8801XXXXXXXXX or 01XXXXXXXXX">
                          <Input
                            type="tel"
                            value={data.newTenant.phone}
                            onChange={(e: Event) => updateField('newTenant', { ...data.newTenant, phone: (e.currentTarget as HTMLInputElement).value })}
                            placeholder="+8801712345678"
                            required
                          />
                          {data.errors['newTenant.phone'] && <p className="form-error">{data.errors['newTenant.phone']}</p>}
                        </FormField>
                      </FormGrid>
                      <FormField label="Email">
                        <Input
                          type="email"
                          value={data.newTenant.email}
                          onChange={(e: Event) => updateField('newTenant', { ...data.newTenant, email: (e.currentTarget as HTMLInputElement).value })}
                          placeholder="ahmed@example.com"
                        />
                      </FormField>
                      <FormGrid columns={2}>
                        <FormField label="ID Reference" hint="NID/Passport number">
                          <Input
                            value={data.newTenant.idReference}
                            onChange={(e: Event) => updateField('newTenant', { ...data.newTenant, idReference: (e.currentTarget as HTMLInputElement).value })}
                            placeholder="NID/Passport number"
                          />
                        </FormField>
                        <FormField label="Emergency Contact" hint="Name - Phone">
                          <Input
                            value={data.newTenant.emergencyContact}
                            onChange={(e: Event) => updateField('newTenant', { ...data.newTenant, emergencyContact: (e.currentTarget as HTMLInputElement).value })}
                            placeholder="Name - Phone"
                          />
                        </FormField>
                      </FormGrid>
                    </div>
                  )}
                </div>
              </FormSection>
            </div>
          )}

          {/* Step 2: Unit */}
          {step === 'unit' && (
            <div className="space-y-6" data-step="unit">
              <FormSection title="Select Vacant Unit">
                <p className="text-sm text-ink-500 dark:text-ink-400 mb-4">
                  Choose an available unit. Availability is validated again on submission.
                </p>

                {data.units.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-ink-500 dark:text-ink-400">No vacant units available. Create units first.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {data.units.map(unit => (
                      <button
                        type="button"
                        key={unit.id}
                        onClick={() => updateField('unitId', unit.id)}
                        className={`p-4 rounded-xl border transition-all text-left ${
                          data.unitId === unit.id
                            ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10'
                            : 'border-ink-200 hover:border-ink-300 hover:bg-ink-50 dark:border-ink-700 dark:hover:bg-ink-800'
                        }`}
                      >
                        <div className="font-medium text-ink-900 dark:text-white">{unit.unit_number}</div>
                        <div className="text-sm text-ink-500 dark:text-ink-400">{unit.property_name} · {unit.building_name} · {unit.floor_label}</div>
                        <div className="text-sm text-ink-500 dark:text-ink-400 capitalize">{unit.unit_type}</div>
                        <div className="money mt-2 text-lg font-semibold text-ink-900 dark:text-white">{formatCurrency(unit.monthly_rent_paisa)}/mo</div>
                      </button>
                    ))}
                  </div>
                )}

                {data.errors.unitId && <p className="form-error">{data.errors.unitId}</p>}
              </FormSection>
            </div>
          )}

          {/* Step 3: Agreement */}
          {step === 'agreement' && (
            <div className="space-y-6" data-step="agreement">
              <FormSection title="Tenancy Terms">
                <p className="text-sm text-ink-500 dark:text-ink-400 mb-4">
                  Define the agreement terms. Monthly rent and security deposit default from the unit.
                </p>

                <FormGrid columns={2}>
                  <FormField label="Start Date" required>
                    <Input
                      type="date"
                      value={data.startDate}
                      onChange={(e: Event) => updateField('startDate', (e.currentTarget as HTMLInputElement).value)}
                      required
                    />
                    {data.errors.startDate && <p className="form-error">{data.errors.startDate}</p>}
                  </FormField>
                  <FormField label="End Date (optional)">
                    <Input
                      type="date"
                      value={data.endDate}
                      onChange={(e: Event) => updateField('endDate', (e.currentTarget as HTMLInputElement).value)}
                    />
                  </FormField>
                </FormGrid>

                <FormGrid columns={2}>
                  <FormField label="Monthly Rent (৳)" required>
                    <Input
                      type="number"
                      value={data.monthlyRentPaisa / 100}
                      onChange={(e: Event) => updateField('monthlyRentPaisa', takaInputToPaisa((e.currentTarget as HTMLInputElement).value))}
                      placeholder="25000"
                      required
                      min="0"
                      step="1"
                    />
                    {data.errors.monthlyRentPaisa && <p className="form-error">{data.errors.monthlyRentPaisa}</p>}
                  </FormField>
                  <FormField label="Security Deposit (৳)">
                    <Input
                      type="number"
                      value={data.securityDepositPaisa / 100}
                      onChange={(e: Event) => updateField('securityDepositPaisa', takaInputToPaisa((e.currentTarget as HTMLInputElement).value))}
                      placeholder="50000"
                      min="0"
                      step="1"
                    />
                  </FormField>
                </FormGrid>

                <FormGrid columns={2}>
                  <FormField label="Rent Due Day" required>
                    <Input
                      type="number"
                      value={data.rentDueDay}
                      onChange={(e: Event) => updateField('rentDueDay', parseInt((e.currentTarget as HTMLInputElement).value, 10) || 1)}
                      min="1"
                      max="31"
                      required
                    />
                    {data.errors.rentDueDay && <p className="form-error">{data.errors.rentDueDay}</p>}
                  </FormField>
                  <FormField label="Billing Day" required>
                    <Input
                      type="number"
                      value={data.billingDay}
                      onChange={(e: Event) => updateField('billingDay', parseInt((e.currentTarget as HTMLInputElement).value, 10) || 1)}
                      min="1"
                      max="31"
                      required
                    />
                    {data.errors.billingDay && <p className="form-error">{data.errors.billingDay}</p>}
                  </FormField>
                </FormGrid>

                <FormField label="Terms & Conditions">
                  <Textarea
                    value={data.terms}
                    onChange={(e: Event) => updateField('terms', (e.currentTarget as HTMLTextAreaElement).value)}
                    rows={3}
                    placeholder="Additional terms..."
                  />
                </FormField>

                <FormField label="Internal Notes">
                  <Textarea
                    value={data.notes}
                    onChange={(e: Event) => updateField('notes', (e.currentTarget as HTMLTextAreaElement).value)}
                    rows={2}
                    placeholder="Internal notes..."
                  />
                </FormField>
              </FormSection>
            </div>
          )}

          {/* Step 4: Deposit */}
          {step === 'deposit' && (
            <div className="space-y-6" data-step="deposit">
              <FormSection title="Security Deposit & Initial Charges">
                <p className="text-sm text-ink-500 dark:text-ink-400 mb-4">
                  Record the deposit amount due and amount actually received. Deposit is tracked separately from rent.
                </p>

                <FormGrid columns={2}>
                  <FormField label="Deposit Due (৳)" required>
                    <Input
                      type="number"
                      value={data.depositDuePaisa / 100}
                      onChange={(e: Event) => updateField('depositDuePaisa', takaInputToPaisa((e.currentTarget as HTMLInputElement).value))}
                      placeholder="50000"
                      required
                      min="0"
                      step="1"
                    />
                  </FormField>
                  <FormField label="Deposit Received (৳)">
                    <Input
                      type="number"
                      value={data.depositReceivedPaisa / 100}
                      onChange={(e: Event) => updateField('depositReceivedPaisa', takaInputToPaisa((e.currentTarget as HTMLInputElement).value))}
                      placeholder="0"
                      min="0"
                      step="1"
                    />
                    {data.errors.depositReceivedPaisa && <p className="form-error">{data.errors.depositReceivedPaisa}</p>}
                  </FormField>
                </FormGrid>

                {data.depositReceivedPaisa > 0 && (
                  <FormGrid columns={2}>
                    <FormField label="Payment Method">
                      <Select
                        value={data.depositPaymentMethod}
                        onChange={(e: Event) => updateField('depositPaymentMethod', (e.currentTarget as HTMLSelectElement).value as any)}
                      >
                        <option value="cash">Cash</option>
                        <option value="bank">Bank Transfer</option>
                        <option value="bkash">bKash</option>
                        <option value="nagad">Nagad</option>
                        <option value="other">Other</option>
                      </Select>
                    </FormField>
                    <FormField label="Transaction Reference">
                      <Input
                        value={data.depositTransactionRef}
                        onChange={(e: Event) => updateField('depositTransactionRef', (e.currentTarget as HTMLInputElement).value)}
                        placeholder="Optional reference"
                      />
                    </FormField>
                  </FormGrid>
                )}

                <div className={`p-4 rounded-lg ${data.depositReceivedPaisa === 0 ? 'bg-amber-50 border border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/20' : data.depositReceivedPaisa >= data.depositDuePaisa ? 'bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/10 dark:border-emerald-500/20' : 'bg-blue-50 border border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20'}`}>
                  <div className="flex items-center gap-2">
                    {data.depositReceivedPaisa === 0 && <ExclamationIcon className="h-5 w-5 text-amber-600" />}
                    {data.depositReceivedPaisa > 0 && data.depositReceivedPaisa < data.depositDuePaisa && <InfoIcon className="h-5 w-5 text-blue-600" />}
                    {data.depositReceivedPaisa >= data.depositDuePaisa && data.depositDuePaisa > 0 && <CheckCircleIcon className="h-5 w-5 text-emerald-600" />}
                    <div>
                      <p className="font-medium text-sm">
                        {data.depositReceivedPaisa === 0 ? 'Deposit not yet received' :
                         data.depositReceivedPaisa >= data.depositDuePaisa ? 'Deposit fully received' :
                         'Deposit partially received'}
                      </p>
                      <p className="text-sm text-ink-500 dark:text-ink-400">
                        Due: {formatCurrency(data.depositDuePaisa)} · Received: {formatCurrency(data.depositReceivedPaisa)} · Outstanding: {formatCurrency(Math.max(0, data.depositDuePaisa - data.depositReceivedPaisa))}
                      </p>
                    </div>
                  </div>
                </div>
              </FormSection>
            </div>
          )}

          {/* Step 5: Review */}
          {step === 'review' && (
            <div className="space-y-6" data-step="review">
              <FormSection title="Review & Confirm">
                <p className="text-sm text-ink-500 dark:text-ink-400 mb-4">
                  Please review all details before confirming. This will create the tenant, agreement, and record the deposit.
                </p>

                <div className="space-y-4">
                  <div className="p-4 bg-ink-50 dark:bg-ink-800 rounded-lg">
                    <h4 className="font-medium text-ink-900 dark:text-white mb-3">Tenant</h4>
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      <dt className="text-ink-500 dark:text-ink-400">Name</dt>
                      <dd className="font-medium">{data.useExistingTenant ? data.newTenant.name : data.newTenant.name}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Phone</dt>
                      <dd className="font-medium">{data.useExistingTenant ? data.newTenant.phone : data.newTenant.phone}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Email</dt>
                      <dd className="font-medium">{data.newTenant.email || '—'}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Type</dt>
                      <dd className="font-medium">{data.useExistingTenant ? 'Existing tenant' : 'New tenant'}</dd>
                    </dl>
                  </div>

                  <div className="p-4 bg-ink-50 dark:bg-ink-800 rounded-lg">
                    <h4 className="font-medium text-ink-900 dark:text-white mb-3">Unit</h4>
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      <dt className="text-ink-500 dark:text-ink-400">Unit</dt>
                      <dd className="font-medium">{selectedUnit?.unit_number || '—'}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Property</dt>
                      <dd className="font-medium">{selectedUnit?.property_name || '—'}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Building</dt>
                      <dd className="font-medium">{selectedUnit?.building_name || '—'}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Floor</dt>
                      <dd className="font-medium">{selectedUnit?.floor_label || '—'}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Type</dt>
                      <dd className="font-medium capitalize">{selectedUnit?.unit_type || '—'}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Monthly Rent</dt>
                      <dd className="font-medium money">{formatCurrency(data.monthlyRentPaisa)}/mo</dd>
                    </dl>
                  </div>

                  <div className="p-4 bg-ink-50 dark:bg-ink-800 rounded-lg">
                    <h4 className="font-medium text-ink-900 dark:text-white mb-3">Agreement</h4>
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      <dt className="text-ink-500 dark:text-ink-400">Start Date</dt>
                      <dd className="font-medium">{data.startDate}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">End Date</dt>
                      <dd className="font-medium">{data.endDate || 'Open-ended'}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Rent Due Day</dt>
                      <dd className="font-medium">{data.rentDueDay}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Billing Day</dt>
                      <dd className="font-medium">{data.billingDay}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Monthly Rent</dt>
                      <dd className="font-medium money">{formatCurrency(data.monthlyRentPaisa)}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Security Deposit</dt>
                      <dd className="font-medium money">{formatCurrency(data.securityDepositPaisa)}</dd>
                    </dl>
                  </div>

                  <div className="p-4 bg-ink-50 dark:bg-ink-800 rounded-lg">
                    <h4 className="font-medium text-ink-900 dark:text-white mb-3">Security Deposit</h4>
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      <dt className="text-ink-500 dark:text-ink-400">Due</dt>
                      <dd className="font-medium money">{formatCurrency(data.depositDuePaisa)}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Received</dt>
                      <dd className="font-medium money">{formatCurrency(data.depositReceivedPaisa)}</dd>
                      <dt className="text-ink-500 dark:text-ink-400">Outstanding</dt>
                      <dd className="font-medium money">{formatCurrency(Math.max(0, data.depositDuePaisa - data.depositReceivedPaisa))}</dd>
                      {data.depositReceivedPaisa > 0 && (
                        <>
                          <dt className="text-ink-500 dark:text-ink-400">Method</dt>
                          <dd className="font-medium capitalize">{data.depositPaymentMethod}</dd>
                          <dt className="text-ink-500 dark:text-ink-400">Reference</dt>
                          <dd className="font-medium">{data.depositTransactionRef || '—'}</dd>
                        </>
                      )}
                    </dl>
                  </div>
                </div>
              </FormSection>
            </div>
          )}

          {/* Navigation */}
          <FormActions>
            {step !== 'tenant' && (
              <button type="button" onClick={prevStep} className="btn-secondary" disabled={submitting}>
                Previous
              </button>
            )}
            {canGoNext ? (
              <button type="button" onClick={nextStep} className="btn-primary" disabled={submitting}>
                Next
              </button>
            ) : (
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? 'Processing...' : 'Confirm & Onboard'}
              </button>
            )}
          </FormActions>
        </form>
      </div>
    </Modal>
  );
}

// Icons
function UserIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>;
}

function DoorIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>;
}

function DocumentIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>;
}

function WalletIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg>;
}

function CheckCircleIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}

function CheckIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>;
}

function ExclamationIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>;
}

function InfoIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}
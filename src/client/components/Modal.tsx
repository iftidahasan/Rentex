import { ComponentChildren } from 'preact';
import { useEffect, useId } from 'preact/hooks';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ComponentChildren;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showClose?: boolean;
}

export function Modal({ isOpen, onClose, title, children, size = 'md', showClose = true }: ModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showClose) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, showClose]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'sm:max-w-md',
    md: 'sm:max-w-lg',
    lg: 'sm:max-w-2xl',
    xl: 'sm:max-w-4xl',
  };

  return (
    <div className="modal-overlay" onClick={showClose ? onClose : undefined} role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className={`modal-content ${sizeClasses[size]}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="modal-title" className="modal-title min-w-0 truncate">{title}</h2>
          {showClose && (
            <button
              type="button"
              onClick={onClose}
              className="-mr-1 flex-shrink-0 rounded-md p-1.5 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-ink-800 dark:hover:text-ink-200"
              aria-label="Close"
            >
              <XIcon className="w-[18px] h-[18px]" />
            </button>
          )}
        </div>
        <div className="modal-body max-h-[75vh] overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}

function XIcon({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>;
}

/* Form helper components for consistent styling */
interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ComponentChildren | ((props: { fieldId: string; errorId?: string; hintId?: string; describedBy?: string }) => ComponentChildren);
  className?: string;
}

export function FormField({ label, htmlFor, required, hint, error, children, className }: FormFieldProps) {
  const generatedId = useId();
  const fieldId = htmlFor || `field-${generatedId}`;
  const errorId = error ? `${fieldId}-error` : undefined;
  const hintId = hint && !error ? `${fieldId}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  const renderProps = { fieldId, errorId, hintId, describedBy, labelId: `${fieldId}-label` };

  return (
    <div className={`form-field ${className || ''}`}>
      <label id={renderProps.labelId} htmlFor={htmlFor} className="form-label">
        {label}
        {required && <span className="form-required" aria-hidden="true">*</span>}
      </label>
      {typeof children === 'function' ? children(renderProps) : children}
      {error && <p id={errorId} className="form-error" role="alert">{error}</p>}
      {hint && !error && <p id={hintId} className="form-hint">{hint}</p>}
    </div>
  );
}

interface FormGridProps {
  columns?: 1 | 2 | 3 | 4 | 'auto';
  children: ComponentChildren;
  className?: string;
}

export function FormGrid({ columns = 'auto', children, className }: FormGridProps) {
  const gridClass = columns === 'auto' ? 'form-grid' : `form-grid-${columns}`;
  return <div className={`${gridClass} ${className || ''}`}>{children}</div>;
}

interface FormSectionProps {
  title?: string;
  children: ComponentChildren;
  className?: string;
}

export function FormSection({ title, children, className }: FormSectionProps) {
  return (
    <div className={`form-section ${className || ''}`}>
      {title && <h3 className="form-section-title">{title}</h3>}
      {children}
    </div>
  );
}

interface FormActionsProps {
  children: ComponentChildren;
  className?: string;
}

export function FormActions({ children, className }: FormActionsProps) {
  return <div className={`form-actions ${className || ''}`}>{children}</div>;
}

interface InputProps extends Omit<preact.InputHTMLAttributes<HTMLInputElement>, 'className' | 'prefix'> {
  prefix?: ComponentChildren;
  error?: boolean;
  className?: string;
}

export function Input({ prefix, error, className = '', ...props }: InputProps) {
  const hasPrefix = !!prefix;
  return (
    <div className="form-input-wrapper">
      {prefix && <span className="form-input-prefix">{prefix}</span>}
      <input
        className={`form-input ${hasPrefix ? 'form-input-with-prefix' : ''} ${error ? 'border-red-400 dark:border-red-500 focus:border-red-500 focus:ring-red-500/15' : ''} ${className}`}
        {...props}
      />
    </div>
  );
}

interface SelectProps extends Omit<preact.SelectHTMLAttributes<HTMLSelectElement>, 'className'> {
  error?: boolean;
  className?: string;
}

export function Select({ error, className = '', children, ...props }: SelectProps) {
  return (
    <select
      className={`form-select ${error ? 'border-red-400 dark:border-red-500 focus:border-red-500 focus:ring-red-500/15' : ''} ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

interface TextareaProps extends Omit<preact.TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> {
  error?: boolean;
  className?: string;
}

export function Textarea({ error, className = '', ...props }: TextareaProps) {
  return (
    <textarea
      className={`form-textarea ${error ? 'border-red-400 dark:border-red-500 focus:border-red-500 focus:ring-red-500/15' : ''} ${className}`}
      {...props}
    />
  );
}

interface CheckboxProps extends Omit<preact.InputHTMLAttributes<HTMLInputElement>, 'className' | 'type'> {
  label: string;
  className?: string;
}

export function Checkbox({ label, className = '', ...props }: CheckboxProps) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[13.5px] text-ink-700 dark:text-ink-200">
      <input
        type="checkbox"
        className={`checkbox ${className}`}
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}

interface RadioGroupProps {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  className?: string;
}

export function RadioGroup({ name, value, onChange, options, className }: RadioGroupProps) {
  return (
    <div className={`flex flex-wrap gap-4 ${className || ''}`}>
      {options.map((opt) => (
        <label key={opt.value} className="flex cursor-pointer items-center gap-2 text-[13.5px] text-ink-700 dark:text-ink-200">
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={value === opt.value}
            onChange={(e: Event) => onChange((e.currentTarget as HTMLInputElement).value)}
            className="radio"
          />
          <span>{opt.label}</span>
        </label>
      ))}
    </div>
  );
}
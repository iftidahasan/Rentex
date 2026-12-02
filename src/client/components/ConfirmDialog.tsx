import { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string | ComponentChildren;
  confirmText?: string;
  cancelText?: string;
  confirmClass?: string;
  loading?: boolean;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  confirmClass = 'btn-primary',
  loading = false,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, loading]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={loading ? undefined : onClose} role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="modal-content sm:max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="confirm-title" className="modal-title">{title}</h2>
        </div>
        <div className="modal-body">
          <div className="text-[13.5px] leading-5 text-ink-600 dark:text-ink-300">{message}</div>
        </div>
        <div className="modal-footer">
          <button type="button" onClick={onClose} className="btn-secondary" disabled={loading}>
            {cancelText}
          </button>
          <button type="button" onClick={onConfirm} className={confirmClass} disabled={loading}>
            {loading ? 'Processing...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
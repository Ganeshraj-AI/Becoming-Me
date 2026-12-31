import React, { useEffect, useState } from 'react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  requiredConfirmText?: string;
  loading?: boolean;
  onConfirm: () => unknown;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  requiredConfirmText,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (!open) setTyped('');
  }, [open]);

  const confirmDisabled =
    loading ||
    (Boolean(requiredConfirmText) && typed.trim() !== requiredConfirmText);

  return (
    <Modal open={open} onClose={loading ? () => {} : onCancel} title={title} maxWidthClass="max-w-sm">
      <p className="text-sm text-[#5E594D] leading-relaxed">{message}</p>
      {requiredConfirmText && (
        <div className="mt-4 space-y-1.5">
          <label className="block text-xs font-medium text-[#5E594D]">
            Type <span className="font-semibold text-[#D94B37]">{requiredConfirmText}</span> to confirm
          </label>
          <input
            type="text"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={requiredConfirmText}
            disabled={loading}
            autoComplete="off"
            className="w-full px-3.5 py-2 text-sm editorial-input"
          />
        </div>
      )}
      <div className="flex items-center justify-end gap-2.5 mt-6">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18 text-[#292A24] hover:bg-[#292A24]/5 transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={confirmDisabled}
          onClick={async () => {
            await onConfirm();
            if (!requiredConfirmText) onCancel();
          }}
          className="px-4 py-2 text-sm font-medium rounded-full bg-[#D94B37] text-white hover:bg-[#B83B29] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
        >
          {loading ? 'Resetting...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
};

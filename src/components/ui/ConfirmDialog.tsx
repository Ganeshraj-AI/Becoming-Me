import React from 'react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
}) => (
  <Modal open={open} onClose={onCancel} title={title} maxWidthClass="max-w-sm">
    <p className="text-sm text-[#5E594D] leading-relaxed">{message}</p>
    <div className="flex items-center justify-end gap-2.5 mt-6">
      <button
        onClick={onCancel}
        className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18 text-[#292A24] hover:bg-[#292A24]/5 transition-colors"
      >
        Cancel
      </button>
      <button
        onClick={() => {
          onConfirm();
          onCancel();
        }}
        className="px-4 py-2 text-sm font-medium rounded-full bg-[#D94B37] text-white hover:bg-[#B83B29] transition-colors"
      >
        {confirmLabel}
      </button>
    </div>
  </Modal>
);

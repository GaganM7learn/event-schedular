import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  isConfirming?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isConfirming = false,
}) => (
  <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidthClass="max-w-md">
    <p className="text-sm text-[#355e67] leading-relaxed">{message}</p>
    <div className="mt-5 flex items-center justify-end gap-2.5">
      <Button variant="secondary" onClick={onClose} disabled={isConfirming}>
        {cancelLabel}
      </Button>
      <Button
        variant={variant}
        onClick={onConfirm}
        isLoading={isConfirming}
      >
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);

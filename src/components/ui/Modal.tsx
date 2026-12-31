import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#292A24]/45 backdrop-blur-[3px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 48 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 48 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className={cn(
              'relative w-full paper-texture border-t border-x sm:border border-[#292A24]/16 rounded-t-3xl sm:rounded-[24px] shadow-[0_24px_60px_rgba(41,42,36,0.22)] overflow-hidden max-h-[90dvh] flex flex-col',
              maxWidthClass
            )}
          >
            {/* Mobile drag handle bar */}
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#292A24]/18 mx-auto mt-2.5 shrink-0" />
            <div className="flex items-start justify-between px-5 sm:px-6 py-4 sm:py-5 border-b border-[#292A24]/10 bg-[#F3E8D6]/65">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#292A24] leading-tight">
                  {title}
                </h2>
                {subtitle && <p className="text-xs text-[#5E594D] mt-0.5">{subtitle}</p>}
              </div>
              <button
                onClick={onClose}
                className="w-9 h-9 flex items-center justify-center rounded-full text-[#5E594D] hover:bg-[#292A24]/8 hover:text-[#292A24] transition-colors active:scale-[0.94]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] sm:pb-6 overflow-y-auto touch-scroll">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

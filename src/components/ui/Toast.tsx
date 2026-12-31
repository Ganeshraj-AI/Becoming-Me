import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  return (
    <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+5rem)] lg:bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100%-2.5rem)] pointer-events-none">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 28, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="pointer-events-auto relative overflow-hidden flex items-start gap-3 px-4 py-3.5 rounded-[18px] bg-[#292A24] text-[#F8F0E2] border border-[#EAD7BC]/20 shadow-[0_14px_34px_rgba(41,42,36,0.28)]"
          >
            <span className="mt-0.5 shrink-0 w-6 h-6 rounded-full bg-white/10 flex items-center justify-center">
              {toast.tone === 'info' ? (
                <Info className="w-3.5 h-3.5 text-[#E8B84C]" />
              ) : toast.tone === 'warning' || toast.tone === 'error' ? (
                <AlertTriangle className="w-3.5 h-3.5 text-[#F0806E]" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#9CC7A2]" />
              )}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-medium leading-tight">{toast.title}</p>
              {toast.description && (
                <p className="text-[11.5px] text-[#EAD7BC]/85 mt-0.5 truncate">{toast.description}</p>
              )}
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-[#EAD7BC]/60 hover:text-[#F8F0E2] transition-colors p-0.5 rounded-full"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <motion.div
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 3.5, ease: 'linear' }}
              style={{ transformOrigin: 'left' }}
              className="absolute bottom-0 inset-x-0 h-[2px] bg-[#C94F32]/85"
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

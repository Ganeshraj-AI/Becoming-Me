import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { BRAND_CONFIG } from '../../config/brand';
import type { RouteId } from '../../types';
import { NAV_ITEMS } from './Sidebar';
import { cn } from '../../utils/cn';

interface MobileNavProps {
  open: boolean;
  setOpen: (v: boolean) => void;
  activeRoute: RouteId;
  onNavigate: (r: RouteId) => void;
  initials: string;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  open,
  setOpen,
  activeRoute,
  onNavigate,
  initials,
}) => {
  return (
    <>
      {/* Sticky top bar on mobile/tablet */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between px-4 py-3 bg-[#F2E6D3]/95 backdrop-blur border-b border-[#292A24]/12">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setOpen(true)}
            className="p-2 -ml-1 rounded-full hover:bg-[#292A24]/8 text-[#292A24]"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            onClick={() => onNavigate('home')}
            className="font-editorial text-[21px] font-bold text-[#292A24] leading-none whitespace-nowrap"
          >
            {BRAND_CONFIG.wordmark}
            <span className="text-[#C94F32]">{BRAND_CONFIG.punctuation}</span>
          </button>
        </div>
        <button
          onClick={() => onNavigate('settings')}
          className="w-9 h-9 rounded-full bg-[#EAD7BC] border border-[#292A24]/15 font-editorial font-semibold text-sm text-[#292A24] flex items-center justify-center"
        >
          {initials}
        </button>
      </header>

      {/* Slide-out drawer */}
      <AnimatePresence>
        {open && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-[#292A24]/45"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="relative w-64 max-w-[82vw] paper-sidebar h-full flex flex-col justify-between p-5 border-r border-[#292A24]/14 shadow-2xl overflow-y-auto"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <span className="font-editorial text-[22px] font-bold text-[#292A24] leading-none whitespace-nowrap">
                    {BRAND_CONFIG.wordmark}
                    <span className="text-[#C94F32]">{BRAND_CONFIG.punctuation}</span>
                  </span>
                  <button
                    onClick={() => setOpen(false)}
                    className="p-1.5 rounded-full hover:bg-[#292A24]/8"
                    aria-label="Close menu"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <nav className="space-y-1">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = activeRoute === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          onNavigate(item.id);
                          setOpen(false);
                        }}
                        className={cn(
                          'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-sm transition-colors',
                          active
                            ? 'bg-[#C94F32] text-[#FBF5EA] font-medium'
                            : 'text-[#292A24]/85 hover:bg-[#292A24]/6'
                        )}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>
              <p className="font-cormorant italic text-base text-[#5E594D] pt-6">
                {BRAND_CONFIG.sidebarMottoLine1} {BRAND_CONFIG.sidebarMottoLine2}
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

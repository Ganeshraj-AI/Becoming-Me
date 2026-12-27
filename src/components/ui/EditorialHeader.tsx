import React from 'react';
import { motion } from 'framer-motion';

interface EditorialHeaderProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  accentColor?: string;
  actions?: React.ReactNode;
}

export const EditorialHeader: React.FC<EditorialHeaderProps> = ({
  eyebrow,
  title,
  subtitle,
  accentColor = '#C94F32',
  actions,
}) => (
  <motion.header
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.32, ease: 'easeOut' }}
    className="flex flex-wrap items-end justify-between gap-4 pb-1"
  >
    <div>
      <div className="flex items-center gap-2.5 mb-1.5">
        <span
          className="text-[11px] font-semibold uppercase tracking-[0.15em]"
          style={{ color: accentColor }}
        >
          {eyebrow}
        </span>
        <span
          className="w-8 h-[1px] opacity-55 hidden sm:inline-block"
          style={{ backgroundColor: accentColor }}
        />
      </div>
      <h1 className="font-editorial text-4xl sm:text-5xl font-bold text-[#292A24] leading-[0.98] tracking-[-0.02em]">
        {title}
        <span style={{ color: accentColor }}>.</span>
      </h1>
      {subtitle && <p className="text-xs text-[#5E594D] mt-1.5">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </motion.header>
);

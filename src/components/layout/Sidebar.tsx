import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Home,
  Calendar,
  CheckCircle2,
  Sprout,
  Wallet,
  BookOpen,
  Library,
  Image as ImageIcon,
  FileText,
  RefreshCw,
  ChevronsRight,
  ChevronsLeft,
  Sparkles,
  Settings,
  Droplets,
} from 'lucide-react';
import type { RouteId } from '../../types';
import { BRAND_CONFIG } from '../../config/brand';
import { useApp } from '../../context/AppContext';
import { cn } from '../../utils/cn';

export interface NavItemDef {
  id: RouteId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItemDef[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'tasks', label: 'Tasks', icon: CheckCircle2 },
  { id: 'habits', label: 'Habits', icon: Sprout },
  { id: 'wellness', label: 'Wellness', icon: Droplets },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'finance', label: 'Finance', icon: Wallet },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'vision-board', label: 'Vision Board', icon: ImageIcon },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'weekly-review', label: 'Weekly Review', icon: RefreshCw },
];

interface SidebarProps {
  activeRoute: RouteId;
  onNavigate: (route: RouteId) => void;
  className?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeRoute, onNavigate, className }) => {
  // Default to the ultra-slim floating icon pill rail matching user reference
  const [collapsed, setCollapsed] = useState(true);
  const { stats } = useApp();

  const lvlR = 15;
  const lvlC = 2 * Math.PI * lvlR;

  return (
    <div className={cn('p-2.5 sm:p-3 pr-0 shrink-0 sticky top-0 h-screen flex', className)}>
      <aside
        className={cn(
          'paper-sidebar h-full rounded-[32px] border border-[#292A24]/10 shadow-[0_8px_30px_rgba(72,54,34,0.08)] flex flex-col justify-between items-center py-3.5 overflow-hidden select-none backdrop-blur-md transition-[width] duration-200 ease-out',
          collapsed ? 'w-[58px] px-1.5' : 'w-[208px] px-3 items-stretch'
        )}
      >
        {/* Top section: Expand chevron + Circular '+' Quick Capture */}
        <div className={cn('flex flex-col gap-2.5', collapsed ? 'items-center' : 'items-stretch')}>
          <div className={cn('flex items-center', collapsed ? 'justify-center' : 'justify-between px-1.5')}>
            {!collapsed && (
              <button onClick={() => onNavigate('home')} className="focus:outline-none">
                <span className="font-editorial text-[19px] font-bold text-[#292A24] leading-none whitespace-nowrap">
                  {BRAND_CONFIG.wordmark}
                  <span className="text-[#C94F32]">{BRAND_CONFIG.punctuation}</span>
                </span>
              </button>
            )}
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#5E594D] hover:bg-[#292A24]/8 hover:text-[#292A24] transition-colors"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronsRight className="w-4 h-4" /> : <ChevronsLeft className="w-4 h-4" />}
            </button>
          </div>

          <button
            onClick={() => {
              onNavigate('home');
              let attempts = 0;
              const focusCapture = () => {
                const el = document.getElementById('quick-capture-input');
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  window.setTimeout(() => el.focus({ preventScroll: true }), 180);
                } else if (attempts < 10) {
                  attempts += 1;
                  window.setTimeout(focusCapture, 80);
                }
              };
              window.setTimeout(focusCapture, 80);
            }}
            title="Quick Capture"
            className={cn(
              'rounded-full bg-[#C94F32] text-[#FBF5EA] hover:bg-[#AE4127] shadow-[0_4px_12px_rgba(201,79,50,0.3)] flex items-center justify-center gap-2 transition-all active:scale-95',
              collapsed ? 'w-10 h-10' : 'h-9 px-3.5 text-xs font-medium'
            )}
          >
            <Sparkles className="w-4 h-4" />
            {!collapsed && <span>Quick Capture</span>}
          </button>
        </div>

        {/* Middle clean icon stack */}
        <nav className={cn('flex-1 overflow-y-auto no-scrollbar py-3 space-y-1', collapsed ? 'flex flex-col items-center' : '')}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                title={collapsed ? item.label : undefined}
                aria-label={item.label}
                className={cn(
                  'relative flex items-center justify-center rounded-[14px] transition-colors',
                  collapsed ? 'w-10 h-10' : 'w-full justify-start gap-3 px-2.5 h-9 text-[13px]',
                  isActive ? 'text-[#FBF5EA] font-medium' : 'text-[#5E594D] hover:text-[#292A24] hover:bg-[#292A24]/6'
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="slim-rail-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-[14px] bg-[#C94F32] shadow-[0_4px_12px_rgba(201,79,50,0.28)]"
                  />
                )}
                <Icon className="w-[18px] h-[18px] relative z-10 shrink-0" />
                {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom: Settings gear + Circular Level Progress Ring */}
        <div className={cn('flex flex-col gap-2 pt-2 border-t border-[#292A24]/8', collapsed ? 'items-center' : 'px-1')}>
          <button
            onClick={() => onNavigate('settings')}
            title="Settings"
            aria-label="Settings"
            className={cn(
              'flex items-center rounded-[14px] transition-colors',
              collapsed ? 'w-9 h-9 justify-center' : 'w-full gap-3 px-2 h-9 text-[13px]',
              activeRoute === 'settings' ? 'bg-[#C94F32]/15 text-[#C94F32]' : 'text-[#5E594D] hover:bg-[#292A24]/6'
            )}
          >
            <Settings className="w-[18px] h-[18px] shrink-0" />
            {!collapsed && <span>Settings</span>}
          </button>

          <button
            onClick={() => onNavigate('activity-xp')}
            title={`Level ${stats.level} (${stats.xpProgressPct}%) — Activity & XP`}
            className={cn(
              'flex items-center gap-2.5 rounded-full hover:bg-[#292A24]/5 transition-colors',
              collapsed ? 'justify-center' : 'px-1 py-0.5'
            )}
          >
            <div className="relative w-9 h-9 shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 38 38">
                <circle cx="19" cy="19" r={lvlR} fill="none" stroke="#E0D2BE" strokeWidth="2.6" />
                <circle
                  cx="19"
                  cy="19"
                  r={lvlR}
                  fill="none"
                  stroke="#C94F32"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeDasharray={lvlC}
                  strokeDashoffset={lvlC - (stats.xpProgressPct / 100) * lvlC}
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-[#292A24] tabular-nums">
                {stats.level}
              </span>
            </div>
            {!collapsed && (
              <div className="text-left leading-tight min-w-0">
                <p className="text-[12px] font-semibold text-[#292A24] truncate">Level {stats.level}</p>
                <p className="text-[10px] text-[#7E786B] truncate">{stats.levelTitle}</p>
              </div>
            )}
          </button>
        </div>
      </aside>
    </div>
  );
};

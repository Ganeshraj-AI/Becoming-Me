import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { addDays, format, startOfWeek, subWeeks } from 'date-fns';
import { ArrowRight, BookOpen, Droplets, Minus, Plus, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { toISODate } from '../../utils/format';
import { cn } from '../../utils/cn';
import { useTodayISO } from '../../hooks/useTodayISO';
import { loadWaterSettings, subscribeWaterSettings } from '../../utils/waterSettings';

/* ============================================================================
   1. CONSISTENCY HEATMAP (Warm Terracotta Contribution Grid)
============================================================================ */
interface HeatmapProps {
  colSpan: 1 | 2 | 3;
}

const HEATMAP_LEVELS = ['#F0EAE0', '#E6CDB5', '#C99770', '#8C5A3C'] as const;

export const ConsistencyHeatmapWidget: React.FC<HeatmapProps> = ({ colSpan }) => {
  const { state } = useApp();
  const weeksCount = colSpan === 3 ? 45 : colSpan === 2 ? 37 : 16;
  const todayISO = useTodayISO();
  const [hovered, setHovered] = useState<{ label: string; count: number } | null>(null);

  const columns = useMemo(() => {
    const end = new Date();
    const start = startOfWeek(subWeeks(end, weeksCount - 1), { weekStartsOn: 1 });
    const cols: { iso: string; label: string; count: number; future: boolean; isToday: boolean }[][] = [];

    for (let w = 0; w < weeksCount; w += 1) {
      const col: { iso: string; label: string; count: number; future: boolean; isToday: boolean }[] = [];
      for (let d = 0; d < 7; d += 1) {
        const day = addDays(start, w * 7 + d);
        const iso = toISODate(day);
        const habitCount = state.habits.reduce(
          (sum, h) => sum + (h.logs?.[iso] ? 1 : 0),
          0
        );
        col.push({
          iso,
          label: format(day, 'MMM d'),
          count: habitCount,
          future: iso > todayISO,
          isToday: iso === todayISO,
        });
      }
      cols.push(col);
    }
    return cols;
  }, [state.habits, weeksCount, todayISO]);

  const totalCheckIns = useMemo(
    () => columns.flat().reduce((s, cell) => s + cell.count, 0),
    [columns]
  );

  const getColor = (count: number) => {
    if (count <= 0) return HEATMAP_LEVELS[0];
    if (count === 1) return HEATMAP_LEVELS[1];
    if (count <= 3) return HEATMAP_LEVELS[2];
    return HEATMAP_LEVELS[3];
  };

  return (
    <div className="rounded-[22px] bg-[#FFFDF9] border border-[#E6DDD0] p-5 sm:p-6 shadow-[0_2px_10px_rgba(72,54,34,0.04)] flex flex-col justify-between gap-4 min-h-[190px]">
      <div className="flex flex-wrap items-baseline justify-between gap-2 w-full">
        <div>
          <h2 className="font-editorial text-[22px] font-semibold text-[#292A24] leading-tight">
            Consistency, last {weeksCount} weeks<span className="text-[#C85A32]">.</span>
          </h2>
          <p className="text-[11.5px] text-[#7E786B] mt-0.5 tabular-nums">
            {hovered
              ? `${hovered.label} · ${hovered.count} ${hovered.count === 1 ? 'habit kept' : 'habits kept'}`
              : `${totalCheckIns} habit check-ins recorded`}
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] text-[#8E8678] shrink-0">
          <span>Less</span>
          {HEATMAP_LEVELS.map((hex) => (
            <span
              key={hex}
              style={{ backgroundColor: hex }}
              className="w-2.5 h-2.5 rounded-[3px] border border-[#292A24]/6"
            />
          ))}
          <span>More</span>
        </div>
      </div>

      {/* Edge-to-Edge Responsive CSS Grid (7 rows × N week columns) */}
      <div className="w-full overflow-x-auto scrollbar-none pb-1 max-h-[160px]">
        <div
          className="grid w-full gap-[3px] min-w-[360px]"
          style={{ gridTemplateColumns: `repeat(${weeksCount}, minmax(0, 1fr))` }}
        >
          {columns.map((col, wIdx) => (
            <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
              {col.map((cell) => (
                <button
                  key={cell.iso}
                  type="button"
                  onMouseEnter={() => setHovered({ label: cell.label, count: cell.count })}
                  onMouseLeave={() => setHovered(null)}
                  title={`${cell.label} · ${cell.count} ${cell.count === 1 ? 'habit' : 'habits'} kept`}
                  style={{
                    backgroundColor: cell.future ? '#F7F3EC' : getColor(cell.count),
                    opacity: cell.future ? 0.5 : 1,
                  }}
                  className={cn(
                    'aspect-square w-full rounded-[2px] transition-transform hover:scale-110 focus:outline-none',
                    cell.isToday && 'ring-1 ring-[#8C5A3C] ring-offset-1 ring-offset-[#FFFDF9] relative z-10'
                  )}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. BREATHE MINI-WIDGET (Guided 4-4-6 Rhythm)
============================================================================ */
interface BreatheMiniProps {
  isEditing: boolean;
}

const BREATHE_DURATIONS = [1, 3, 5, 10] as const;

export const BreatheMiniWidget: React.FC<BreatheMiniProps> = ({ isEditing }) => {
  const { addMeditationLog, notify } = useApp();
  const [minutesGoal, setMinutesGoal] = useState<number>(1);
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [phase, setPhase] = useState<'Inhale' | 'Hold' | 'Exhale'>('Inhale');
  const [phaseLeft, setPhaseLeft] = useState(4);

  // Cleanly pause when entering Edit Mode
  useEffect(() => {
    if (isEditing && running) setRunning(false);
  }, [isEditing, running]);

  useEffect(() => {
    if (!running) return;
    const targetSec = minutesGoal * 60;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= targetSec) {
          setRunning(false);
          addMeditationLog(minutesGoal, '4-4-6 Calm', Math.max(1, Math.round(targetSec / 14)));
          notify('Breath session saved', `Logged ${minutesGoal} min of calm breathing.`);
          return 0;
        }
        return next;
      });
      setPhaseLeft((t) => {
        if (t <= 1) {
          setPhase((p) => {
            if (p === 'Inhale') {
              setPhaseLeft(4);
              return 'Hold';
            }
            if (p === 'Hold') {
              setPhaseLeft(6);
              return 'Exhale';
            }
            setPhaseLeft(4);
            return 'Inhale';
          });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, minutesGoal, addMeditationLog, notify]);

  const scale = !running ? 1 : phase === 'Inhale' ? 1.18 : phase === 'Hold' ? 1.18 : 0.78;
  const durationSec = !running ? 0.8 : phase === 'Inhale' ? 4 : phase === 'Hold' ? 0.6 : 6;

  return (
    <div className="rounded-[22px] bg-gradient-to-br from-[#EAF4F0] via-[#F4F7FA] to-[#ECEEF8] border border-white/60 p-5 shadow-[0_6px_22px_rgba(93,122,140,0.08)] flex flex-col justify-between min-h-[250px] relative overflow-hidden">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-editorial text-[22px] font-normal text-[#1F2933] leading-tight">
          Breathe
        </h2>
        <span className="text-xs text-[#6B7280]">A minute is enough</span>
      </div>

      {/* Center Luminous Borderless Overlapping Petals */}
      <button
        type="button"
        onClick={() => {
          if (!running && elapsedSec === 0) {
            setPhase('Inhale');
            setPhaseLeft(4);
          }
          setRunning((r) => !r);
        }}
        className="relative mx-auto my-2 w-36 h-36 flex items-center justify-center focus:outline-none"
        aria-label={running ? 'Pause breathing' : 'Begin breathing'}
      >
        <motion.div
          animate={{ scale, rotate: running ? (phase === 'Exhale' ? 0 : 36) : 12 }}
          transition={{ duration: durationSec, ease: 'easeInOut' }}
          className="absolute inset-0 flex items-center justify-center"
        >
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => (
            <span
              key={deg}
              style={{ transform: `rotate(${deg}deg) translateY(-16px)` }}
              className={cn(
                'absolute w-16 h-16 rounded-full mix-blend-multiply blur-[1px]',
                idx % 2 === 0 ? 'bg-[#A8DDD0]/30' : 'bg-[#B8C4F2]/28'
              )}
            />
          ))}
        </motion.div>
        <div className="relative z-10 text-center">
          <span className="font-editorial text-2xl font-normal tracking-wide text-[#23333D] leading-none block">
            {running ? phase : 'Begin'}
          </span>
          {running && (
            <span className="text-[11px] text-[#5B6B76] tabular-nums mt-1 block">
              {phaseLeft}s
            </span>
          )}
        </div>
      </button>

      {/* Clean Borderless Duration Pills */}
      <div className="flex items-center justify-center gap-1.5">
        {BREATHE_DURATIONS.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setRunning(false);
              setElapsedSec(0);
              setMinutesGoal(m);
            }}
            className={cn(
              'px-2.5 py-1 rounded-full text-[10.5px] font-medium transition-colors',
              minutesGoal === m
                ? 'bg-[#2C241E] text-white shadow-xs'
                : 'bg-white/70 text-[#4A443F] hover:bg-white'
            )}
          >
            {m} min
          </button>
        ))}
      </div>
    </div>
  );
};

/* ============================================================================
   3. WATER & HYDRATION MINI-WIDGET
============================================================================ */
export const WaterMiniWidget: React.FC = () => {
  const { state, addWaterLog, deleteWaterLog } = useApp();
  const today = useTodayISO();
  const [waterSettings, setWaterSettings] = useState(() => loadWaterSettings(state.profile.email));
  const [goalXpKey, setGoalXpKey] = useState<number | null>(null);

  useEffect(() => {
    setWaterSettings(loadWaterSettings(state.profile.email));
    return subscribeWaterSettings(() => {
      setWaterSettings(loadWaterSettings(state.profile.email));
    });
  }, [state.profile.email]);

  const dailyGoalMl = waterSettings.goalGlasses * waterSettings.glassSizeMl;

  const todayLogs = useMemo(
    () =>
      state.waterLogs
        .filter((w) => w.date === today)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    [state.waterLogs, today]
  );
  const totalMl = todayLogs.reduce((s, w) => s + w.amountMl, 0);
  const pct = Math.min(100, Math.round((totalMl / Math.max(1, dailyGoalMl)) * 100));

  const handleAddGlass = () => {
    const nextTotal = totalMl + waterSettings.glassSizeMl;
    addWaterLog(waterSettings.glassSizeMl);
    if (totalMl < dailyGoalMl && nextTotal >= dailyGoalMl) {
      const k = Date.now();
      setGoalXpKey(k);
      window.setTimeout(() => setGoalXpKey((c) => (c === k ? null : c)), 1400);
    }
  };

  const handleUndo = () => {
    const latest = todayLogs[0];
    if (latest) deleteWaterLog(latest.id);
  };

  return (
    <div className="relative overflow-hidden rounded-[22px] bg-[#FFFDF9] border border-[#E6DDD0] p-5 shadow-[0_2px_10px_rgba(72,54,34,0.04)] flex flex-col justify-between min-h-[250px]">
      {/* Translucent coastal-blue watercolor fill rising from bottom */}
      <div
        aria-hidden="true"
        style={{ height: `${pct}%` }}
        className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#5D7A8C]/18 border-t border-[#5D7A8C]/25 transition-all duration-700 ease-out"
      />

      <AnimatePresence>
        {goalXpKey && (
          <motion.div
            key={goalXpKey}
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: -18, opacity: [0, 1, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.3 }}
            className="pointer-events-none absolute top-14 right-5 z-20 inline-flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D9A441]" />
            <span className="font-script text-[22px] font-bold text-[#5D7A8C]">+5 XP</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10 flex items-start justify-between gap-2">
        <div>
          <h2 className="font-editorial text-[22px] font-semibold text-[#292A24] leading-tight inline-flex items-center gap-1.5">
            <Droplets className="w-4 h-4 text-[#5D7A8C]" />
            Water
          </h2>
          <p className="text-[12px] text-[#5E594D] mt-1 tabular-nums">
            <strong className="text-[#292A24]">{totalMl.toLocaleString()}</strong> /{' '}
            {dailyGoalMl.toLocaleString()} ml
          </p>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EAF1F5] text-[#4A687A] tabular-nums">
          {pct}%
        </span>
      </div>

      <div className="relative z-10 text-center py-4">
        <p className="font-editorial text-[42px] font-bold text-[#292A24] leading-none tabular-nums">
          {Math.round(totalMl / Math.max(1, waterSettings.glassSizeMl))}
          <span className="text-[18px] font-normal text-[#6E685C] ml-1.5">glasses</span>
        </p>
        <p className="font-script text-[18px] text-[#5E594D] mt-1">
          {pct >= 100 ? 'Well hydrated today!' : 'One glass at a time.'}
        </p>
      </div>

      <div className="relative z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={handleAddGlass}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-full bg-[#5D7A8C] text-[#FFFDF9] text-xs font-medium hover:bg-[#4A6576] transition-colors shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" /> 250 ml
        </button>
        <button
          type="button"
          onClick={handleUndo}
          disabled={todayLogs.length === 0}
          aria-label="Undo last glass"
          className="w-9 h-9 rounded-full border border-[#E6DDD0] bg-[#FFFDF9] text-[#5E594D] flex items-center justify-center hover:text-[#292A24] disabled:opacity-35 transition-colors"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
   4. MINI LIBRARY SHELF (Currently Reading Wooden Shelf)
============================================================================ */
export const MiniLibraryWidget: React.FC = () => {
  const { state, updateBook, setActiveRoute, notify } = useApp();
  const [activeBookId, setActiveBookId] = useState<string | null>(null);

  const readingBooks = useMemo(
    () => state.books.filter((b) => b.status === 'reading').slice(0, 3),
    [state.books]
  );

  const activeBook = readingBooks.find((b) => b.id === activeBookId) || null;

  return (
    <div className="rounded-[22px] bg-[#FFFDF9] border border-[#E6DDD0] p-5 shadow-[0_2px_10px_rgba(72,54,34,0.04)] flex flex-col justify-between min-h-[250px]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-editorial text-[22px] font-semibold text-[#292A24] leading-tight">
            Library
          </h2>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F3E8D4] text-[#6E5C3E]">
            {readingBooks.length} reading
          </span>
        </div>
        <button
          type="button"
          onClick={() => setActiveRoute('library')}
          className="text-[11.5px] font-medium text-[#5E594D] hover:text-[#C85A32] inline-flex items-center gap-1"
        >
          Open <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {readingBooks.length === 0 ? (
        <div className="py-8 text-center space-y-1.5">
          <BookOpen className="w-6 h-6 text-[#8C6A4A]/65 mx-auto" />
          <p className="font-script text-[20px] text-[#6E685C]">
            Pick up a good book whenever you're ready.
          </p>
        </div>
      ) : (
        <div className="space-y-3 mt-3">
          {/* Books resting on warm wood shelf */}
          <div className="flex items-end justify-center gap-3 px-2 pt-3 pb-0 border-b-[7px] border-[#8C6A4A] rounded-b-[2px] shadow-[0_4px_10px_rgba(140,106,74,0.18)]">
            {readingBooks.map((book) => {
              const pct = book.totalPages > 0 ? Math.min(100, Math.round((book.currentPage / book.totalPages) * 100)) : 0;
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => setActiveBookId((cur) => (cur === book.id ? null : book.id))}
                  style={{ backgroundColor: book.coverColor || '#6E7F5B' }}
                  className={cn(
                    'w-[74px] h-[108px] rounded-t-[6px] p-2 text-left text-[#FFFDF9] flex flex-col justify-between shadow-md transition-transform hover:-translate-y-1.5',
                    activeBookId === book.id && '-translate-y-2 ring-2 ring-[#C85A32]'
                  )}
                >
                  <p className="font-editorial text-[11px] font-bold leading-tight line-clamp-3">
                    {book.title}
                  </p>
                  <div className="space-y-1">
                    <p className="text-[9px] opacity-85 tabular-nums">
                      p. {book.currentPage}/{book.totalPages}
                    </p>
                    <div className="h-1 rounded-full bg-white/25 overflow-hidden">
                      <div className="h-full bg-white/85 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick +10 pages strip when a book is selected */}
          {activeBook ? (
            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
              <span className="truncate font-medium text-[#292A24]">{activeBook.title}</span>
              <button
                type="button"
                onClick={() => {
                  const nextPage = Math.min(activeBook.totalPages, activeBook.currentPage + 10);
                  updateBook(activeBook.id, { currentPage: nextPage });
                  notify('Progress updated', `${activeBook.title} — page ${nextPage}`);
                }}
                className="shrink-0 px-2.5 py-1 rounded-full bg-[#C85A32] text-[#FFFDF9] text-[10.5px] font-medium hover:bg-[#AE4825]"
              >
                +10 pages
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-[#8E8678] text-center">
              Tap a book for a quick +10 pages update
            </p>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, Sparkles, Check } from 'lucide-react';

interface PersonalPill {
  id: string;
  label: string;
  hours: number;
  color: string;
}

const INITIAL_PILLS: PersonalPill[] = [
  { id: 'gym', label: 'Gym • 1h', hours: 1, color: '#C84B31' },
  { id: 'dinner', label: 'Dinner with friends • 2h', hours: 2, color: '#7A6378' },
  { id: 'project', label: 'My own project • 3h', hours: 3, color: '#5B788D' },
  { id: 'nothing', label: 'Nothing at all • 2h', hours: 2, color: '#4A5D4E' },
];

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ROWS = 4;

// Pre-filled muted obligation blocks (key: "dayIdx-rowIdx")
const PREFILLED: Record<string, string> = {
  '0-0': 'Work',
  '0-1': 'Work',
  '0-3': 'Laundry',
  '1-0': 'Work',
  '1-2': 'Errands',
  '2-0': 'Work',
  '2-1': 'Dentist',
  '3-0': 'Work',
  '3-1': 'Work',
  '3-3': 'Errands',
  '4-0': 'Work',
  '4-2': 'Laundry',
  '5-1': 'Errands',
  '6-2': 'Laundry',
};

export const InteractiveWeekSection: React.FC = () => {
  const [placed, setPlaced] = useState<Record<string, PersonalPill>>({});
  const [selectedPillId, setSelectedPillId] = useState<string | null>(null);
  const [draggedPillId, setDraggedPillId] = useState<string | null>(null);
  const [hoverSlot, setHoverSlot] = useState<string | null>(null);

  const placedIds = useMemo(() => new Set(Object.values(placed).map((p) => p.id)), [placed]);
  const availablePills = useMemo(
    () => INITIAL_PILLS.filter((p) => !placedIds.has(p.id)),
    [placedIds]
  );
  const hoursReclaimed = useMemo(
    () => Object.values(placed).reduce((sum, p) => sum + p.hours, 0),
    [placed]
  );

  const placePillInSlot = (pillId: string, slotKey: string) => {
    if (PREFILLED[slotKey] || placed[slotKey]) return;
    const pill = INITIAL_PILLS.find((p) => p.id === pillId);
    if (!pill || placedIds.has(pillId)) return;

    setPlaced((prev) => ({ ...prev, [slotKey]: pill }));
    setSelectedPillId(null);
    setDraggedPillId(null);
    setHoverSlot(null);
  };

  const removeFromSlot = (slotKey: string) => {
    setPlaced((prev) => {
      const next = { ...prev };
      delete next[slotKey];
      return next;
    });
  };

  const handleReset = () => {
    setPlaced({});
    setSelectedPillId(null);
    setDraggedPillId(null);
    setHoverSlot(null);
  };

  return (
    <section
      id="week"
      className="relative py-20 sm:py-28 px-5 sm:px-8 bg-[#FBF7F0]"
    >
      <div className="max-w-6xl mx-auto">
        {/* Split header */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end mb-12"
        >
          <div className="lg:col-span-7">
            <p className="font-script text-2xl text-[#C84B31] mb-2">Try it right now</p>
            <h2 className="font-fraunces text-[34px] sm:text-[46px] font-bold tracking-[-0.025em] leading-[1.08] text-[#1B2238]">
              You had more time <span className="font-instrument italic font-normal text-[#C84B31]">than you thought.</span>
            </h2>
          </div>
          <div className="lg:col-span-5 space-y-3">
            <p className="text-[15.5px] leading-relaxed text-[#1B2238]/75">
              Weeks fill up with other people&apos;s plans. Put yours in first and see what&apos;s left over.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <motion.span
                key={hoursReclaimed}
                initial={{ scale: 0.94 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1B2238] text-[#FFFDF9] px-4 py-1.5 text-xs font-semibold tabular-nums"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F6C84C]" />
                {hoursReclaimed} {hoursReclaimed === 1 ? 'hour' : 'hours'} reclaimed for you this week
              </motion.span>
              {hoursReclaimed > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#1B2238]/20 bg-[#FFFDF9] hover:bg-[#F3EDE0] px-3.5 py-1.5 text-xs font-medium text-[#1B2238]/80 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Reset week
                </button>
              )}
            </div>
          </div>
        </motion.div>

        {/* Main interactive board */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55, delay: 0.08 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          {/* Left column: horizontal swipeable chips on mobile, stacked tray on desktop */}
          <div className="lg:col-span-4 rounded-[24px] bg-[#FFFDF9] border border-[#1B2238]/14 p-4 sm:p-6 shadow-[0_12px_32px_rgba(27,34,56,0.06)]">
            <h3 className="font-fraunces text-lg sm:text-xl font-bold text-[#1B2238]">
              Things that never make it in
            </h3>
            <p className="text-xs text-[#1B2238]/60 mt-1 mb-4">
              <span className="lg:hidden">Tap a pill below, then tap any open slot in the week.</span>
              <span className="hidden lg:inline">Drag into an empty slot on the right — or tap a pill, then tap any open slot.</span>
            </p>

            <div className="flex lg:flex-col gap-2.5 lg:gap-3 overflow-x-auto lg:overflow-visible snap-x snap-mandatory pb-2 lg:pb-0 -mx-1 px-1 scrollbar-none lg:min-h-[212px]">
              <AnimatePresence mode="popLayout">
                {availablePills.length > 0 ? (
                  availablePills.map((pill) => {
                    const isSelected = selectedPillId === pill.id;
                    return (
                      <motion.button
                        key={pill.id}
                        layout
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          setDraggedPillId(pill.id);
                          setSelectedPillId(pill.id);
                          const dt = (e as unknown as React.DragEvent).dataTransfer;
                          if (dt) {
                            dt.setData('text/plain', pill.id);
                            dt.effectAllowed = 'move';
                          }
                        }}
                        onDragEnd={() => {
                          setDraggedPillId(null);
                          setHoverSlot(null);
                        }}
                        onClick={() => setSelectedPillId((cur) => (cur === pill.id ? null : pill.id))}
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: isSelected ? 1.02 : 1 }}
                        exit={{ opacity: 0, scale: 0.85, x: 16 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                        style={{ backgroundColor: pill.color }}
                        className={`snap-start shrink-0 lg:shrink lg:w-full text-left rounded-full lg:rounded-2xl px-4 py-3 lg:py-3.5 min-h-[44px] text-[#FFFDF9] text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 whitespace-nowrap cursor-grab active:cursor-grabbing active:scale-[0.97] hard-shadow border-2 ${
                          isSelected ? 'border-[#F6C84C] ring-2 ring-[#F6C84C]/50' : 'border-[#1B2238]'
                        }`}
                      >
                        <span>{pill.label}</span>
                        <span className="hidden lg:inline text-[10.5px] font-medium opacity-85 uppercase tracking-wider">
                          {isSelected ? 'Tap a slot →' : 'Drag'}
                        </span>
                      </motion.button>
                    );
                  })
                ) : (
                  <motion.div
                    key="all-placed"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="w-full rounded-2xl border-2 border-dashed border-[#4A5D4E]/35 bg-[#4A5D4E]/8 p-5 text-center space-y-2"
                  >
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#4A5D4E] text-[#FFFDF9]">
                      <Check className="w-5 h-5" />
                    </span>
                    <p className="font-fraunces text-lg font-bold text-[#1B2238]">
                      Your week is yours again.
                    </p>
                    <p className="text-xs text-[#1B2238]/65">
                      8 full hours reclaimed — tap any placed block to move it back.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Right column: 7-day x 4-row grid */}
          <div className="lg:col-span-8 rounded-[26px] bg-[#FFFDF9] border border-[#1B2238]/14 p-4 sm:p-6 shadow-[0_12px_32px_rgba(27,34,56,0.06)] overflow-x-auto">
            <div className="min-w-[560px]">
              <div className="grid grid-cols-7 gap-2 mb-3">
                {DAYS.map((day) => (
                  <div
                    key={day}
                    className="text-center text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1B2238]/55"
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {DAYS.map((_, dIdx) => (
                  <div key={dIdx} className="space-y-2">
                    {Array.from({ length: ROWS }, (__, rIdx) => {
                      const slotKey = `${dIdx}-${rIdx}`;
                      const prefilledLabel = PREFILLED[slotKey];
                      const placedPill = placed[slotKey];
                      const isTarget = hoverSlot === slotKey;
                      const isOpen = !prefilledLabel && !placedPill;

                      if (prefilledLabel) {
                        return (
                          <div
                            key={slotKey}
                            className="h-14 rounded-xl bg-[#ECE8E0] border border-[#1B2238]/8 px-2 flex items-center justify-center text-[11px] font-medium text-[#1B2238]/48 select-none"
                          >
                            {prefilledLabel}
                          </div>
                        );
                      }

                      if (placedPill) {
                        return (
                          <motion.button
                            key={slotKey}
                            type="button"
                            onClick={() => removeFromSlot(slotKey)}
                            initial={{ scale: 0.72, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                            style={{ backgroundColor: placedPill.color }}
                            title="Click to return to tray"
                            className="w-full h-14 rounded-xl border border-[#1B2238] px-1.5 flex items-center justify-center text-center text-[10.5px] font-semibold leading-tight text-[#FFFDF9] shadow-[2px_2px_0px_#1B2238] hover:opacity-90 cursor-pointer"
                          >
                            {placedPill.label.split(' • ')[0]}
                          </motion.button>
                        );
                      }

                      return (
                        <button
                          key={slotKey}
                          type="button"
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (hoverSlot !== slotKey) setHoverSlot(slotKey);
                          }}
                          onDragLeave={() => {
                            if (hoverSlot === slotKey) setHoverSlot(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const pillId = e.dataTransfer.getData('text/plain') || draggedPillId;
                            if (pillId) placePillInSlot(pillId, slotKey);
                          }}
                          onClick={() => {
                            if (selectedPillId) placePillInSlot(selectedPillId, slotKey);
                          }}
                          className={`w-full h-14 rounded-xl border border-dashed transition-all flex items-center justify-center text-[10px] font-medium ${
                            isTarget
                              ? 'border-[#C84B31] bg-[#C84B31]/12 text-[#C84B31] scale-[1.03]'
                              : selectedPillId && isOpen
                                ? 'border-[#1B2238]/35 bg-[#F6C84C]/18 text-[#1B2238]/65 hover:bg-[#F6C84C]/32 cursor-pointer'
                                : 'border-[#1B2238]/16 bg-[#FBF7F0]/60 text-[#1B2238]/30 hover:border-[#1B2238]/32'
                          }`}
                        >
                          {selectedPillId ? '+ Here' : 'Open'}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

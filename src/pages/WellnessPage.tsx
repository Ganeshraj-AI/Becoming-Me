import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Plus, RotateCcw, Star, Trash2, Check, Minus, CalendarHeart, Droplets, Moon, Wind } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTodayISO } from '../hooks/useTodayISO';
import { loadWaterSettings, saveWaterSettings } from '../utils/waterSettings';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';
import { CycleCareCard } from '../components/wellness/CycleCareCard';

// Deterministic starfield for the night sky card
const STARS = [
  [12, 14, 1.3], [22, 8, 0.9], [34, 18, 1.1], [48, 10, 0.8], [62, 16, 1.4],
  [78, 9, 1.0], [88, 20, 1.2], [93, 35, 0.9], [82, 48, 1.1], [70, 28, 0.7],
  [18, 32, 1.0], [8, 44, 0.8], [28, 56, 1.2], [14, 72, 1.0], [42, 66, 0.9],
  [58, 76, 1.1], [76, 70, 1.3], [90, 62, 0.8], [66, 52, 0.9], [36, 40, 0.7],
  [52, 26, 1.0], [84, 78, 1.0], [26, 82, 0.8], [46, 86, 1.2], [72, 88, 0.9],
  [15, 22, 0.7], [95, 14, 1.1], [6, 62, 1.2], [60, 6, 0.8], [30, 12, 0.9],
];

const SLEEP_MIN_MINUTES = 0; // 0h 00m (supports < 4h short nights & naps)
const SLEEP_MAX_MINUTES = 12 * 60; // 12h 00m

function getSleepRestNote(mins: number): string {
  if (mins === 0) return 'Drag the moon or nudge below';
  if (mins < 4 * 60) return 'Very short rest — go gently today';
  if (mins < 6 * 60) return 'Light rest — pace yourself';
  if (mins <= 9 * 60) return 'Restorative window';
  return 'Deep recovery sleep';
}

function formatSleepHM(totalMinutes: number) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return { h, m };
}

function addMinutesToTime(timeHHMM: string, minsToAdd: number): string {
  const [bh, bm] = timeHHMM.split(':').map(Number);
  const total = ((bh || 0) * 60 + (bm || 0) + minsToAdd) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export const WellnessPage: React.FC = () => {
  const { state, addWaterLog, deleteWaterLog, saveSleepLog, addMeditationLog, updateCycleSettings, notify } = useApp();
  const today = useTodayISO();

  // ===========================================================================
  // 1. WATER TRACKER — Pouring Pitcher & Ice Cubes
  // ===========================================================================
  const [waterGoalGlasses, setWaterGoalGlasses] = useState(() => loadWaterSettings(state.profile.email).goalGlasses);
  const [glassSizeMl, setGlassSizeMl] = useState(() => loadWaterSettings(state.profile.email).glassSizeMl);

  useEffect(() => {
    const loaded = loadWaterSettings(state.profile.email);
    setWaterGoalGlasses(loaded.goalGlasses);
    setGlassSizeMl(loaded.glassSizeMl);
  }, [state.profile.email]);

  const updateWaterGoal = (nextGoal: number) => {
    setWaterGoalGlasses(nextGoal);
    saveWaterSettings({ goalGlasses: nextGoal, glassSizeMl }, state.profile.email);
  };
  const [isPouring, setIsPouring] = useState(false);
  const [pourCount, setPourCount] = useState(0);
  const [showMilestoneXp, setShowMilestoneXp] = useState(false);
  const pourTimerRef = useRef<number | null>(null);
  const milestoneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pourTimerRef.current) window.clearTimeout(pourTimerRef.current);
      if (milestoneTimerRef.current) window.clearTimeout(milestoneTimerRef.current);
    };
  }, []);

  const todayWaterLogs = useMemo(
    () =>
      state.waterLogs
        .filter((w) => w.date === today)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    [state.waterLogs, today]
  );
  const todayWaterTotal = todayWaterLogs.reduce((s, w) => s + w.amountMl, 0);
  const glassesDrunk = Math.round(todayWaterTotal / Math.max(1, glassSizeMl));
  const waterPct = Math.min(100, Math.round((todayWaterTotal / Math.max(1, waterGoalGlasses * glassSizeMl)) * 100));
  const waterGoalMet = glassesDrunk >= waterGoalGlasses;

  // Tapered glass cavity y range: 88 (top rim) -> 222 (bottom) => 134px (capped at 100%)
  const fillHeight = (waterPct / 100) * 134;
  const surfaceY = 222 - fillHeight;

  const handlePourGlass = () => {
    const nextTotal = todayWaterTotal + glassSizeMl;
    const nextGlasses = Math.round(nextTotal / Math.max(1, glassSizeMl));

    setIsPouring(true);
    setPourCount((c) => c + 1);
    addWaterLog(glassSizeMl);

    if (pourTimerRef.current) window.clearTimeout(pourTimerRef.current);
    pourTimerRef.current = window.setTimeout(() => setIsPouring(false), 850);

    if (nextGlasses === waterGoalGlasses) {
      setShowMilestoneXp(true);
      if (milestoneTimerRef.current) window.clearTimeout(milestoneTimerRef.current);
      milestoneTimerRef.current = window.setTimeout(() => setShowMilestoneXp(false), 1600);
    }
  };

  const handleUndoGlass = () => {
    const latest = todayWaterLogs[0];
    if (!latest) return;
    deleteWaterLog(latest.id);
  };

  // ===========================================================================
  // 2. BREATHING — 8-Petal Translucent Blooming Flower
  // ===========================================================================
  const inhaleSec = 4;
  const exhaleSec = 6;
  const [breathingActive, setBreathingActive] = useState(false);
  const [phase, setPhase] = useState<'inhale' | 'exhale'>('inhale');
  const [phaseLeft, setPhaseLeft] = useState(inhaleSec);
  const [cyclesDone, setCyclesDone] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!breathingActive) return;
    const id = window.setInterval(() => {
      setElapsedSec((e) => e + 1);
      setPhaseLeft((t) => {
        if (t <= 1) {
          setPhase((prev) => {
            if (prev === 'exhale') {
              setCyclesDone((c) => c + 1);
              setPhaseLeft(inhaleSec);
              return 'inhale';
            }
            setPhaseLeft(exhaleSec);
            return 'exhale';
          });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [breathingActive]);

  const finishBreathing = () => {
    setBreathingActive(false);
    const mins = Math.max(1, Math.round(elapsedSec / 60));
    addMeditationLog(mins, '4-6 Calm', Math.max(1, cyclesDone));
    setCyclesDone(0);
    setElapsedSec(0);
    setPhase('inhale');
    setPhaseLeft(inhaleSec);
  };

  const totalMedMin = state.meditationLogs.reduce((s, m) => s + m.durationMinutes, 0);

  // ===========================================================================
  // 3. SLEEP TRACKER — True Pointer-Draggable Moon on Semicircle Arc
  // ===========================================================================
  const todaySleep = state.sleepLogs.find((s) => s.date === today);
  const [sleepMinutes, setSleepMinutes] = useState<number>(
    todaySleep?.durationMinutes !== undefined
      ? Math.min(SLEEP_MAX_MINUTES, Math.max(SLEEP_MIN_MINUTES, todaySleep.durationMinutes))
      : 420 // 7h 00m default starting point until saved
  );
  const [bedTime, setBedTime] = useState(todaySleep?.bedTime || '23:00');
  const [sleepQuality, setSleepQuality] = useState(todaySleep?.quality || 4);
  const [draggingMoon, setDraggingMoon] = useState(false);
  const arcSvgRef = useRef<SVGSVGElement>(null);

  // Keep synced when today's log loads from Supabase
  useEffect(() => {
    if (todaySleep) {
      setSleepMinutes(Math.min(SLEEP_MAX_MINUTES, Math.max(SLEEP_MIN_MINUTES, todaySleep.durationMinutes)));
      setBedTime(todaySleep.bedTime || '23:00');
      setSleepQuality(todaySleep.quality || 4);
    }
  }, [todaySleep?.id, todaySleep?.durationMinutes]);

  // Semicircle geometry inside viewBox 0 0 280 200
  const cx = 140;
  const cy = 148;
  const r = 98;
  const ratio = (sleepMinutes - SLEEP_MIN_MINUTES) / (SLEEP_MAX_MINUTES - SLEEP_MIN_MINUTES);
  // Angle goes from PI (left, 4h) through PI/2 (top, 7.5h) to 0 (right, 11h)
  const theta = Math.PI - ratio * Math.PI;
  const moonX = cx + r * Math.cos(theta);
  const moonY = cy - r * Math.sin(theta);

  const trackPath = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const activePath = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${moonX} ${moonY}`;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const svg = arcSvgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * 280;
    const py = ((clientY - rect.top) / rect.height) * 200;
    const dx = px - cx;
    const dy = cy - py;
    // Clamp to upper semicircle
    let ang = Math.atan2(Math.max(0, dy), dx);
    if (ang < 0) ang = dx < 0 ? Math.PI : 0;
    const nextRatio = Math.min(1, Math.max(0, (Math.PI - ang) / Math.PI));
    const rawMins = SLEEP_MIN_MINUTES + nextRatio * (SLEEP_MAX_MINUTES - SLEEP_MIN_MINUTES);
    // Snap cleanly to 15-minute increments
    setSleepMinutes(Math.round(rawMins / 15) * 15);
  };

  useEffect(() => {
    if (!draggingMoon) return;
    const onMove = (e: PointerEvent) => updateFromPointer(e.clientX, e.clientY);
    const onUp = () => setDraggingMoon(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [draggingMoon]);

  const { h: sleepH, m: sleepM } = formatSleepHM(sleepMinutes);
  const sleepChartData = useMemo(
    () =>
      [...state.sleepLogs]
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-7)
        .map((s) => ({ date: s.date.slice(5), hours: Number((s.durationMinutes / 60).toFixed(1)) })),
    [state.sleepLogs]
  );
  const avgSleepHours = useMemo(() => {
    if (state.sleepLogs.length === 0) return '0.0';
    return (state.sleepLogs.reduce((s, l) => s + l.durationMinutes, 0) / state.sleepLogs.length / 60).toFixed(1);
  }, [state.sleepLogs]);

  // 8-petal flower angles
  const petals = Array.from({ length: 8 }, (_, i) => i * 45);

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-7">
      <PageHeroBanner
        eyebrow="Body, Rest & Stillness"
        title="Wellness"
        scriptLine="Rest is part of the rhythm."
        imageSrc="/images/moment-arch.jpg"
        accentColor="#668B9D"
      >
        <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/14">
          {glassesDrunk} of {waterGoalGlasses} glasses
        </span>
        <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/14">
          {avgSleepHours}h avg sleep
        </span>
        <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/14">
          {totalMedMin}m breathing
        </span>
      </PageHeroBanner>

      {/* =====================================================================
          SIGNATURE 3-CARD INTERACTIVE WELLNESS ROW
      ====================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* -----------------------------------------------------------------
            1. WATER CARD — Pouring Pitcher & Ice Cubes
        ------------------------------------------------------------------ */}
        <div className="flex flex-col space-y-3">
          <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-b from-[#FAF8F4] via-[#F2F6F7] to-[#E7EFF2] border border-[#DCE5E8] shadow-[0_8px_28px_rgba(36,59,74,0.06)] p-6 flex flex-col justify-between min-h-[420px] flex-1">
            {/* Top-left serif readout */}
            <div className="flex items-start justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3A6073]/75 mb-1">
                  <Droplets className="w-3 h-3" /> Hydration
                </div>
                <div className="font-editorial text-[#243B4A] leading-none">
                  <span className="text-[42px] font-bold tabular-nums">{glassesDrunk}</span>
                  <span className="text-[22px] font-medium opacity-75 ml-1.5">of {waterGoalGlasses}</span>
                </div>
                {waterGoalMet && (
                  <p className="font-script text-[18px] text-[#3A6073] leading-snug mt-1">
                    Goal reached — well hydrated.
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/80 border border-[#DCE5E8] text-[#3A6073] tabular-nums">
                  {todayWaterTotal} ml
                </span>
                <span className="text-[10.5px] font-medium text-[#3A6073]/70 tabular-nums">
                  {waterPct}% of goal
                </span>
              </div>
            </div>

            {/* Illustrated Pitcher + Tapered Glass + Pour Stream + Ice Cubes */}
            <div className="relative flex items-center justify-center my-2">
              <AnimatePresence>
                {showMilestoneXp && (
                  <motion.span
                    key="milestone-xp"
                    initial={{ opacity: 0, y: 8, scale: 0.92 }}
                    animate={{ opacity: 1, y: -18, scale: 1 }}
                    exit={{ opacity: 0, y: -32 }}
                    transition={{ duration: 1.4, ease: 'easeOut' }}
                    className="pointer-events-none absolute right-5 top-1/2 font-script text-[26px] font-semibold text-[#3A6073] select-none drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)]"
                  >
                    +5 XP
                  </motion.span>
                )}
              </AnimatePresence>

              <svg viewBox="0 0 260 246" className="w-[248px] h-[234px] select-none overflow-visible">
                <defs>
                  <clipPath id="pour-glass-clip">
                    <path d="M68 88 L178 88 L161 214 Q160 222 150 222 L96 222 Q86 222 85 214 Z" />
                  </clipPath>
                  <linearGradient id="pour-water-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#9AC3CF" />
                    <stop offset="100%" stopColor="#568396" />
                  </linearGradient>
                  <linearGradient id="pour-stream-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#B8D8E2" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#6C99AB" stopOpacity="0.72" />
                  </linearGradient>
                </defs>

                {/* Tabletop shadow */}
                <ellipse cx="123" cy="227" rx="56" ry="7" fill="#3A6073" opacity="0.12" />

                {/* Tilted Glass Pitcher */}
                <motion.g
                  animate={{ rotate: isPouring ? -22 : -4 }}
                  transition={{ type: 'spring', stiffness: 170, damping: 16 }}
                  style={{ originX: '186px', originY: '64px' }}
                >
                  {/* Pitcher handle */}
                  <path
                    d="M192 26 C214 6, 232 24, 214 48"
                    fill="none"
                    stroke="#8EAAB7"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                  {/* Pitcher body */}
                  <path
                    d="M168 48 L194 18 L224 44 L214 70 Q206 82 186 78 L162 70 Q158 60 168 48 Z"
                    fill="rgba(255,255,255,0.72)"
                    stroke="#8EAAB7"
                    strokeWidth="2"
                  />
                  {/* Water inside pitcher */}
                  <path
                    d="M168 58 L216 58 L212 69 Q204 79 186 75 L164 68 Z"
                    fill="#8CB8C7"
                    opacity="0.86"
                  />
                  {/* Highlight */}
                  <path d="M195 66 Q204 68 209 62" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
                </motion.g>

                {/* Animated Pouring Water Stream (opacity + scaleY top-to-bottom) */}
                <AnimatePresence>
                  {isPouring && (
                    <motion.g
                      key={`stream-${pourCount}`}
                      initial={{ opacity: 0, scaleY: 0 }}
                      animate={{ opacity: [0, 0.92, 0.88, 0], scaleY: [0, 1, 1, 0.15] }}
                      exit={{ opacity: 0, scaleY: 0 }}
                      transition={{ duration: 0.82, times: [0, 0.22, 0.72, 1], ease: 'easeInOut' }}
                      style={{ transformOrigin: 'top', transformBox: 'fill-box' }}
                    >
                      <path
                        d={`M156 60 Q130 96, 126 ${Math.max(92, surfaceY + 6)}`}
                        fill="none"
                        stroke="url(#pour-stream-grad)"
                        strokeWidth="8.5"
                        strokeLinecap="round"
                      />
                      <path
                        d={`M155 60 Q131 96, 127 ${Math.max(92, surfaceY + 5)}`}
                        fill="none"
                        stroke="rgba(255,255,255,0.6)"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </motion.g>
                  )}
                </AnimatePresence>

                {/* Tapered Glass Back */}
                <path
                  d="M68 88 L178 88 L161 214 Q160 222 150 222 L96 222 Q86 222 85 214 Z"
                  fill="rgba(255,255,255,0.52)"
                />

                {/* Water Inside Glass */}
                <g clipPath="url(#pour-glass-clip)">
                  <g
                    className="transition-all duration-700 ease-out"
                    style={{ transform: `translateY(${surfaceY}px)` }}
                  >
                    {/* Back sine wave */}
                    <motion.path
                      animate={{ x: [0, -34, 0] }}
                      transition={{ duration: 6.4, repeat: Infinity, ease: 'easeInOut' }}
                      d="M10 1 Q44 -8, 78 1 T146 1 T214 1 T282 1 L282 164 L10 164 Z"
                      fill="#B6D6DF"
                      opacity="0.68"
                    />
                    {/* Front main sine wave */}
                    <motion.path
                      animate={{ x: [-28, 6, -28] }}
                      transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
                      d="M10 5 Q44 12, 78 5 T146 5 T214 5 T282 5 L282 164 L10 164 Z"
                      fill="url(#pour-water-fill)"
                    />

                    {/* Translucent Ice Cubes bobbing gently */}
                    {waterPct >= 15 && (
                      <>
                        <motion.rect
                          x="90" y="-4" width="22" height="22" rx="6"
                          transform="rotate(-12 101 7)"
                          fill="rgba(255,255,255,0.58)" stroke="rgba(255,255,255,0.9)" strokeWidth="1.4"
                          animate={{ y: isPouring ? [0, 4.5, -1, 0] : [0, 2.5, 0] }}
                          transition={{ duration: isPouring ? 0.75 : 3.4, repeat: isPouring ? 0 : Infinity, ease: 'easeInOut' }}
                        />
                        <motion.rect
                          x="114" y="-1" width="22" height="22" rx="6"
                          transform="rotate(9 125 10)"
                          fill="rgba(255,255,255,0.54)" stroke="rgba(255,255,255,0.88)" strokeWidth="1.4"
                          animate={{ y: isPouring ? [0, 5, -1.5, 0] : [2, -2, 2] }}
                          transition={{ duration: isPouring ? 0.8 : 4.0, repeat: isPouring ? 0 : Infinity, ease: 'easeInOut' }}
                        />
                        <motion.rect
                          x="138" y="-3" width="20" height="20" rx="5"
                          transform="rotate(18 148 7)"
                          fill="rgba(255,255,255,0.5)" stroke="rgba(255,255,255,0.86)" strokeWidth="1.4"
                          animate={{ y: isPouring ? [0, 3.5, -1, 0] : [-1, 2.5, -1] }}
                          transition={{ duration: isPouring ? 0.72 : 3.0, repeat: isPouring ? 0 : Infinity, ease: 'easeInOut' }}
                        />
                      </>
                    )}

                    {/* Expanding Splash Ripple on pour impact */}
                    <AnimatePresence>
                      {isPouring && (
                        <motion.ellipse
                          key={`ripple-${pourCount}`}
                          cx="126"
                          cy="5"
                          rx="10"
                          ry="3"
                          fill="none"
                          stroke="rgba(255,255,255,0.85)"
                          strokeWidth="1.8"
                          initial={{ opacity: 0, scale: 0.4 }}
                          animate={{ opacity: [0, 0.9, 0], scale: [0.4, 2.3, 3.1] }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.75, delay: 0.14, ease: 'easeOut' }}
                          style={{ transformOrigin: 'center', transformBox: 'fill-box' }}
                        />
                      )}
                    </AnimatePresence>

                    {/* Pour-triggered Rising Bubbles (4 tiny translucent bubbles) */}
                    <AnimatePresence>
                      {isPouring && (
                        <g key={`pour-bubbles-${pourCount}`}>
                          {[
                            { x: 112, y: 26, r: 2.2, dy: -28, delay: 0.12 },
                            { x: 124, y: 34, r: 2.8, dy: -36, delay: 0.18 },
                            { x: 132, y: 22, r: 1.9, dy: -24, delay: 0.24 },
                            { x: 119, y: 40, r: 2.1, dy: -32, delay: 0.2 },
                          ].map((b, i) => (
                            <motion.circle
                              key={i}
                              cx={b.x}
                              cy={b.y}
                              r={b.r}
                              fill="rgba(255,255,255,0.72)"
                              initial={{ opacity: 0, y: 0 }}
                              animate={{ opacity: [0, 0.85, 0], y: [0, b.dy] }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.75, delay: b.delay, ease: 'easeOut' }}
                            />
                          ))}
                        </g>
                      )}
                    </AnimatePresence>

                    {/* Subtle Ambient Rising Bubbles */}
                    {waterPct >= 12 && (
                      <>
                        {[110, 122, 130, 116].map((bx, i) => (
                          <motion.circle
                            key={i}
                            cx={bx}
                            cy={46 + i * 10}
                            r={1.5 + (i % 3) * 0.6}
                            fill="white"
                            opacity="0.5"
                            animate={{ y: [0, -32], opacity: [0.55, 0] }}
                            transition={{ duration: 2.6 + i * 0.4, repeat: Infinity, delay: i * 0.45 }}
                          />
                        ))}
                      </>
                    )}
                  </g>
                </g>

                {/* Measurement ticks */}
                {[110, 130, 150, 170, 190].map((ty, idx) => (
                  <line
                    key={ty}
                    x1={idx % 2 === 0 ? 148 : 154}
                    y1={ty}
                    x2={166 - idx * 1.4}
                    y2={ty - 2}
                    stroke="white"
                    strokeOpacity="0.8"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                ))}

                {/* Glass outline & reflections */}
                <path
                  d="M68 88 L178 88 L161 214 Q160 222 150 222 L96 222 Q86 222 85 214 Z"
                  fill="none"
                  stroke="#9AB2BD"
                  strokeWidth="2"
                />
                <path d="M84 102 L96 206" stroke="white" strokeWidth="4.2" strokeLinecap="round" opacity="0.55" />
                <ellipse cx="123" cy="88" rx="55" ry="6.5" fill="rgba(255,255,255,0.28)" stroke="#9AB2BD" strokeWidth="1.5" />
              </svg>
            </div>

            {/* Action Controls: Undo (−) + Primary CTA (+ Pour a glass) */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleUndoGlass}
                disabled={todayWaterLogs.length === 0}
                aria-label="Remove last glass"
                title="Undo last glass"
                className="w-10 h-10 shrink-0 rounded-full bg-white/80 border border-[#D8E2E6] text-[#3A6073] hover:bg-white hover:border-[#BFCED4] active:scale-[0.96] disabled:opacity-40 disabled:cursor-not-allowed transition-all inline-flex items-center justify-center"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handlePourGlass}
                className="flex-1 h-10 px-5 rounded-full bg-[#3A6073] hover:bg-[#2F4F60] text-white text-sm font-medium border-0 outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3A6073]/30 shadow-sm transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> Pour a glass
              </button>
            </div>
          </div>

          <div className="px-1 flex items-start justify-between gap-2">
            <div>
              <h3 className="font-editorial text-[22px] font-bold text-[#292A24] leading-tight">
                Stay gently hydrated
              </h3>
              <p className="text-xs text-[#5E594D] mt-1 leading-relaxed">
                Every tap pours {glassSizeMl} ml and logs it directly to today's history.
              </p>
            </div>
            <select
              value={waterGoalGlasses}
              onChange={(e) => updateWaterGoal(Number(e.target.value))}
              className="text-[11px] px-2.5 py-1 rounded-full editorial-input shrink-0"
              title="Daily glass goal"
            >
              {[6, 8, 10, 12].map((n) => (
                <option key={n} value={n}>{n} glasses</option>
              ))}
            </select>
          </div>
        </div>

        {/* -----------------------------------------------------------------
            2. BREATHING CARD — 8-Petal Translucent Blooming Flower
        ------------------------------------------------------------------ */}
        <div className="flex flex-col space-y-3">
          <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#DDF6EC] via-[#D8EBF4] to-[#DAD5F6] border border-[#292A24]/8 shadow-[0_8px_28px_rgba(92,130,126,0.12)] p-6 flex flex-col items-center justify-center min-h-[420px] flex-1">
            {/* Subtle top badge */}
            <div className="absolute top-5 inset-x-6 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1F3A3D]/70">
                <Wind className="w-3 h-3" /> 4–6 Calm Breath
              </span>
              <span className="text-[10.5px] font-medium px-2.5 py-0.5 rounded-full bg-white/60 text-[#1F3A3D]/80 tabular-nums">
                {totalMedMin}m total
              </span>
            </div>

            <button
              onClick={() => {
                if (!breathingActive && elapsedSec === 0) {
                  setPhase('inhale');
                  setPhaseLeft(inhaleSec);
                }
                setBreathingActive((a) => !a);
              }}
              className="relative w-64 h-64 flex items-center justify-center focus:outline-none group"
              aria-label={breathingActive ? 'Pause breathing' : 'Begin breathing'}
            >
              {/* Rotating & Blooming 8-Petal Flower */}
              <motion.div
                animate={{
                  rotate: breathingActive ? (phase === 'inhale' ? 70 : 0) : 15,
                  scale: breathingActive ? (phase === 'inhale' ? 1.18 : 0.72) : 1,
                }}
                transition={{
                  duration: breathingActive ? (phase === 'inhale' ? inhaleSec : exhaleSec) : 0.9,
                  ease: 'easeInOut',
                }}
                className="relative w-44 h-44 flex items-center justify-center"
              >
                {petals.map((deg, idx) => {
                  const isMint = idx % 2 === 0;
                  return (
                    <motion.span
                      key={deg}
                      style={{
                        transform: `rotate(${deg}deg) translateY(-28px)`,
                        background: isMint
                          ? 'radial-gradient(circle at 35% 30%, rgba(182, 238, 218, 0.8), rgba(112, 198, 178, 0.45))'
                          : 'radial-gradient(circle at 35% 30%, rgba(206, 204, 248, 0.8), rgba(154, 152, 224, 0.42))',
                      }}
                      className="absolute w-24 h-24 rounded-full mix-blend-multiply border border-white/30"
                    />
                  );
                })}
              </motion.div>

              {/* Center Editorial Prompt */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="font-editorial text-[28px] font-bold text-[#1F3A3D] leading-none group-hover:scale-105 transition-transform">
                  {breathingActive ? (phase === 'inhale' ? 'Inhale' : 'Exhale') : 'Begin'}
                </span>
                {breathingActive && (
                  <span className="font-editorial text-lg text-[#1F3A3D]/80 mt-1 tabular-nums">
                    {phaseLeft}s
                  </span>
                )}
              </div>
            </button>

            {/* Bottom floating session controls when active or paused mid-session */}
            {(breathingActive || elapsedSec > 0) && (
              <div className="absolute bottom-5 inset-x-6 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-white/75 text-[#292A24] tabular-nums">
                  {cyclesDone} cycles · {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, '0')}
                </span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      setBreathingActive(false);
                      setCyclesDone(0);
                      setElapsedSec(0);
                      setPhase('inhale');
                      setPhaseLeft(inhaleSec);
                    }}
                    className="p-1.5 rounded-full bg-white/80 text-[#292A24]"
                    title="Reset"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={finishBreathing}
                    className="px-3.5 py-1.5 rounded-full bg-[#3C5541] text-white text-xs font-medium inline-flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" /> Save (+15 XP)
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="px-1">
            <h3 className="font-editorial text-[22px] font-bold text-[#292A24] leading-tight">
              Breathe for a minute
            </h3>
            <p className="text-xs text-[#5E594D] mt-1 leading-relaxed">
              Four seconds in, six out. The minutes count as meditation.
            </p>
          </div>
        </div>

        {/* -----------------------------------------------------------------
            3. SLEEP CARD — True Pointer-Draggable Moon on Starry Arc (0h–12h)
        ------------------------------------------------------------------ */}
        <div className="flex flex-col space-y-3">
          <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-b from-[#171D35] via-[#272844] to-[#4A3F61] border border-[#292A24]/10 shadow-[0_12px_32px_rgba(23,29,53,0.28)] p-6 flex flex-col justify-between min-h-[420px] flex-1 text-[#F8F0E2] select-none">
            {/* Scattered Starfield */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
              {STARS.map(([sx, sy, sr], idx) => (
                <motion.circle
                  key={idx}
                  cx={sx}
                  cy={sy}
                  r={sr * 0.35}
                  fill="#FBF5EA"
                  animate={{ opacity: [0.35, 1, 0.35] }}
                  transition={{ duration: 3 + (idx % 4), repeat: Infinity, delay: (idx % 5) * 0.4 }}
                />
              ))}
            </svg>

            {/* Top header bar inside night card */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F8F0E2]/70">
                <Moon className="w-3 h-3" /> Sleep Cycle
              </span>
              <label className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[10.5px] text-[#F8F0E2]/90">
                <span className="opacity-70">Bed</span>
                <input
                  type="time"
                  value={bedTime}
                  onChange={(e) => setBedTime(e.target.value)}
                  className="bg-transparent text-[#F8F0E2] text-[10.5px] focus:outline-none [color-scheme:dark]"
                />
              </label>
            </div>

            {/* Draggable Semicircle Moon Arc */}
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center">
              <svg
                ref={arcSvgRef}
                viewBox="0 0 280 192"
                className="w-full max-w-[290px] h-auto touch-none"
                onPointerDown={(e) => {
                  setDraggingMoon(true);
                  updateFromPointer(e.clientX, e.clientY);
                }}
              >
                <defs>
                  <linearGradient id="sleep-arc-grad" x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0%" stopColor="#8D7EE6" />
                    <stop offset="60%" stopColor="#C7A8D9" />
                    <stop offset="100%" stopColor="#F5D7B2" />
                  </linearGradient>
                  <radialGradient id="moon-orb-grad" cx="38%" cy="35%" r="65%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="100%" stopColor="#DCE2FA" />
                  </radialGradient>
                </defs>

                {/* Dim track */}
                <path d={trackPath} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="8" strokeLinecap="round" />
                {/* Active gradient arc */}
                {sleepMinutes > 0 && (
                  <path d={activePath} fill="none" stroke="url(#sleep-arc-grad)" strokeWidth="8" strokeLinecap="round" />
                )}

                {/* Range labels: 0h / 6h / 12h */}
                <text x={cx - r} y={cy + 22} textAnchor="middle" fill="rgba(248,240,226,0.5)" fontSize="10">0h</text>
                <text x={cx} y={cy - r - 14} textAnchor="middle" fill="rgba(248,240,226,0.5)" fontSize="10">6h</text>
                <text x={cx + r} y={cy + 22} textAnchor="middle" fill="rgba(248,240,226,0.5)" fontSize="10">12h</text>

                {/* Center Sleep Duration Readout */}
                <text
                  x={cx}
                  y={cy - 18}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  className="font-editorial font-bold"
                  fontSize="44"
                >
                  {sleepH}
                  <tspan fontSize="24" fontWeight="600">h </tspan>
                  {String(sleepM).padStart(2, '0')}
                  <tspan fontSize="24" fontWeight="600">m</tspan>
                </text>
                <text x={cx} y={cy + 6} textAnchor="middle" fill="rgba(248,240,226,0.72)" fontSize="11.5">
                  {getSleepRestNote(sleepMinutes)}
                </text>

                {/* Outer soft moon glow halo */}
                <circle cx={moonX} cy={moonY} r={25} fill="rgba(220,226,250,0.18)" />
                {/* Draggable Moon Orb */}
                <g className="cursor-grab active:cursor-grabbing">
                  <circle cx={moonX} cy={moonY} r={15} fill="url(#moon-orb-grad)" />
                  <circle cx={moonX - 4.5} cy={moonY - 3.5} r={2.8} fill="#C6CEE8" opacity="0.65" />
                  <circle cx={moonX + 3.5} cy={moonY + 2.5} r={2.1} fill="#C6CEE8" opacity="0.55" />
                </g>
              </svg>

              {/* Precision -15m / +15m nudge controls */}
              <div className="flex items-center gap-2 -mt-2">
                <button
                  type="button"
                  onClick={() => setSleepMinutes((m) => Math.max(SLEEP_MIN_MINUTES, m - 15))}
                  disabled={sleepMinutes <= SLEEP_MIN_MINUTES}
                  aria-label="Decrease sleep by 15 minutes"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] text-[#F8F0E2] disabled:opacity-35 transition"
                >
                  <Minus className="w-3 h-3" /> 15m
                </button>
                <span className="text-[10.5px] text-[#F8F0E2]/60 tabular-nums">
                  Wake {addMinutesToTime(bedTime, sleepMinutes)}
                </span>
                <button
                  type="button"
                  onClick={() => setSleepMinutes((m) => Math.min(SLEEP_MAX_MINUTES, m + 15))}
                  disabled={sleepMinutes >= SLEEP_MAX_MINUTES}
                  aria-label="Increase sleep by 15 minutes"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] text-[#F8F0E2] disabled:opacity-35 transition"
                >
                  <Plus className="w-3 h-3" /> 15m
                </button>
              </div>
            </div>

            {/* Quality stars + Save sleep button */}
            <div className="relative z-10 space-y-2.5 pt-2">
              <div className="flex items-center justify-between text-xs text-[#F8F0E2]/80">
                <span>Quality</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setSleepQuality(n)}>
                      <Star className={cn('w-4 h-4 transition-transform hover:scale-110', n <= sleepQuality ? 'text-[#E8B84C] fill-[#E8B84C]' : 'text-white/25')} />
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  saveSleepLog(bedTime, addMinutesToTime(bedTime, sleepMinutes), sleepMinutes, sleepQuality)
                }
                className="w-full py-2.5 rounded-2xl bg-white/14 hover:bg-white/22 border border-white/15 text-xs font-medium text-white backdrop-blur transition-colors"
              >
                Save Sleep Log (+10 XP)
              </button>
            </div>
          </div>

          <div className="px-1">
            <h3 className="font-editorial text-[22px] font-bold text-[#292A24] leading-tight">
              Notice how you slept
            </h3>
            <p className="text-xs text-[#5E594D] mt-1 leading-relaxed">
              Full 0h–12h range — supports short nights, naps, and deep rest alike.
            </p>
          </div>
        </div>
      </div>

      {/* =====================================================================
          OPTIONAL & PRIVATE CYCLE CARE (Integrated inside Wellness)
      ====================================================================== */}
      {state.cycleSettings.enabled ? (
        <CycleCareCard variant="wellness" />
      ) : (
        <div className="editorial-panel p-5 flex flex-wrap items-center justify-between gap-4 border border-dashed border-[#DEC9CC]">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7E7EA] text-[#9C4A58]">
              <CalendarHeart className="h-4 w-4" />
            </span>
            <div>
              <p className="font-editorial text-lg font-semibold text-[#292A24] leading-tight">Cycle Care (Optional & Private)</p>
              <p className="text-xs text-[#6B5B58] mt-0.5">
                Track cycle days, estimated phases, and upcoming periods privately. Disabled by default.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              updateCycleSettings({ enabled: true });
              notify('Cycle Care enabled', 'You can manage or disable this anytime in Settings.');
            }}
            className="rounded-full bg-[#9C4A58] px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-[#843D49]"
          >
            Enable Cycle Care
          </button>
        </div>
      )}

      {/* =====================================================================
          HISTORY & TRENDS ROW (Real Supabase Records)
      ====================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
        <div className="editorial-panel p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-editorial text-2xl font-semibold">Today's Hydration Log</h3>
            <select
              value={glassSizeMl}
              onChange={(e) => setGlassSizeMl(Number(e.target.value))}
              className="text-xs px-3 py-1 rounded-full editorial-input"
            >
              <option value={200}>200 ml / glass</option>
              <option value={250}>250 ml / glass</option>
              <option value={350}>350 ml / glass</option>
            </select>
          </div>
          {todayWaterLogs.length === 0 ? (
            <p className="font-script text-[21px] text-[#7E786B] py-6">Pour your first glass above to begin tracking today.</p>
          ) : (
            <div className="space-y-3">
              <div className="h-2 rounded-full bg-[#DCECF9] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#4A86BC] transition-all duration-500"
                  style={{ width: `${waterPct}%` }}
                />
              </div>
              <div className="divide-y divide-[#292A24]/8 max-h-40 overflow-y-auto">
                {todayWaterLogs.map((w) => (
                  <div key={w.id} className="py-2 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-[#292A24]">
                      <span className="w-2 h-2 rounded-full bg-[#4A86BC]" />
                      +{w.amountMl} ml
                    </span>
                    <button onClick={() => deleteWaterLog(w.id)} className="text-[#7E786B] hover:text-[#D94B37]">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="editorial-panel p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-editorial text-2xl font-semibold">Weekly Sleep Pattern</h3>
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F1EDF7] text-[#4A3F61] tabular-nums">
              {avgSleepHours}h avg
            </span>
          </div>
          {sleepChartData.length === 0 ? (
            <p className="font-script text-[21px] text-[#7E786B] py-6">Drag the moon and save your sleep to reveal your weekly trend.</p>
          ) : (
            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sleepChartData}>
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#7E786B' }} />
                  <YAxis hide domain={[0, 12]} />
                  <Tooltip contentStyle={{ background: '#FBF5EA', border: '1px solid rgba(41,42,36,0.14)', borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="hours" fill="#4A3F61" radius={[8, 8, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

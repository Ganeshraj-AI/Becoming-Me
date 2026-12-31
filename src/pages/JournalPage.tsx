import React, { useEffect, useMemo, useRef, useState } from 'react';
import { addMonths, endOfMonth, format, getDay, isSameDay, parseISO, startOfMonth, subMonths } from 'date-fns';
import {
  Plus,
  Search,
  Trash2,
  Sparkles,
  BookOpen,
  Heart,
  Maximize2,
  Minimize2,
  Quote,
  List,
  ImagePlus,
  Star,
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  Check,
  Edit3,
  Move,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { supabase } from '../services/supabase';
import { getTodayISO, uid } from '../utils/format';
import {
  CATEGORIZED_PROMPTS,
  PROMPT_CATEGORIES,
  RITUAL_TEMPLATES,
  compressImageToDataUrl,
  countWords,
  loadJournalMetaMap,
  saveJournalMetaMap,
  stripMarkdown,
  type JournalLocalMeta,
  type JournalPhotoRef,
  type PromptCategory,
  type RitualTemplateId,
} from '../utils/journalHelpers';
import type { JournalEntry, MoodType } from '../types';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

const MOOD_META: Record<MoodType, { label: string; color: string }> = {
  radiant: { label: 'Radiant', color: '#E8B84C' },
  calm: { label: 'Calm', color: '#54745A' },
  content: { label: 'Content', color: '#5C7B8E' },
  reflective: { label: 'Reflective', color: '#8E735B' },
  tired: { label: 'Tired', color: '#8A8073' },
  stressed: { label: 'Stressed', color: '#C94F32' },
};

const STORAGE_BUCKET = 'soleil-media';

function renderCleanBody(content: string) {
  const lines = content.split('\n');
  return (
    <div className="space-y-2.5 text-[15.5px] leading-[1.85] text-[#292A24]">
      {lines.map((rawLine, idx) => {
        const line = rawLine.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1');
        if (!line.trim()) {
          return <div key={idx} className="h-1.5" />;
        }
        if (line.trim().startsWith('>')) {
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-[#C94F32]/50 pl-4 py-1 font-script text-[24px] leading-snug text-[#4D463B]"
            >
              {line.trim().replace(/^>\s*/, '')}
            </blockquote>
          );
        }
        if (line.trim().endsWith(':') && line.trim().length < 48) {
          return (
            <p key={idx} className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8A6D54] pt-2">
              {line.trim()}
            </p>
          );
        }
        return (
          <p key={idx} className="whitespace-pre-wrap">
            {line}
          </p>
        );
      })}
    </div>
  );
}

export const JournalPage: React.FC = () => {
  const { state, addJournalEntry, updateJournalEntry, deleteJournalEntry, notify } = useApp();
  const { user } = useAuth();

  const [selectedId, setSelectedId] = useState<string | null>(state.journalEntries[0]?.id || null);
  const [query, setQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<'all' | MoodType>('all');
  const [focusMode, setFocusMode] = useState(false);

  // View vs Edit mode: open existing entries in serene Read Mode
  const [isEditing, setIsEditing] = useState<boolean>(state.journalEntries.length === 0);

  // Local metadata (pinned state + Polaroid photo layout & private paths)
  const [metaMap, setMetaMap] = useState<Record<string, JournalLocalMeta>>(() => loadJournalMetaMap());
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const retriedPhotosRef = useRef<Set<string>>(new Set());
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Heatmap month cursor
  const [heatmapMonth, setHeatmapMonth] = useState<Date>(() => new Date());

  // Prompt category state
  const [promptCategory, setPromptCategory] = useState<PromptCategory>('Gratitude');
  const [promptIdx, setPromptIdx] = useState(0);

  // Active template highlight
  const [activeTemplate, setActiveTemplate] = useState<RitualTemplateId>('freewrite');

  // Draft editor state synced to selectedEntry
  const selectedEntry = state.journalEntries.find((j) => j.id === selectedId) || null;
  const [isWritingNew, setIsWritingNew] = useState(!selectedEntry);
  const [title, setTitle] = useState(selectedEntry?.title || '');
  const [mood, setMood] = useState<MoodType>(selectedEntry?.mood || 'calm');
  const [prompt, setPrompt] = useState(selectedEntry?.prompt || CATEGORIZED_PROMPTS.Gratitude[0]);
  const [content, setContent] = useState(selectedEntry?.content || '');
  const [gratitudeText, setGratitudeText] = useState((selectedEntry?.gratitude || []).join('\n'));
  const [tags, setTags] = useState<string[]>(selectedEntry?.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [date, setDate] = useState(selectedEntry?.date || getTodayISO());

  // Autosave indicator (only active while editing an existing entry)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const skipNextAutosave = useRef(true);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Drag / resize state for Polaroid scrapbook photos
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{
    photoId: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
  } | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const safeFormatDate = (iso: string, fmt: string): string => {
    if (!iso) return 'No date';
    try {
      const parsed = parseISO(iso);
      if (Number.isNaN(parsed.getTime())) return 'No date';
      return format(parsed, fmt);
    } catch {
      return 'No date';
    }
  };

  const handleConfirmedDelete = (entryId: string) => {
    const photosToClean = metaMap[entryId]?.photos || [];
    const paths = photosToClean.map((p) => p.path).filter(Boolean);
    if (supabase && paths.length > 0) {
      void supabase.storage.from(STORAGE_BUCKET).remove(paths).catch(() => {
        // ignore storage cleanup errors
      });
    }
    setMetaMap((prev) => {
      const next = { ...prev };
      delete next[entryId];
      saveJournalMetaMap(next);
      return next;
    });
    deleteJournalEntry(entryId);
    startNew();
  };

  const activeEntryKey = isWritingNew || !selectedId ? '__draft__' : selectedId;
  const activeMeta = metaMap[activeEntryKey] || {};
  const activePhotos = activeMeta.photos || [];
  const activePinned = Boolean(activeMeta.pinned);

  // Load signed URLs for attached photos in private soleil-media bucket
  useEffect(() => {
    if (!supabase || activePhotos.length === 0) return;
    const missing = activePhotos.filter((p) => p.path && !p.fallbackDataUrl && !signedUrls[p.path]);
    if (missing.length === 0) return;

    let cancelled = false;
    Promise.all(
      missing.map(async (p) => {
        const { data, error } = await supabase!.storage
          .from(STORAGE_BUCKET)
          .createSignedUrl(p.path, 3600);
        return error || !data?.signedUrl ? null : { path: p.path, url: data.signedUrl };
      })
    ).then((results) => {
      if (cancelled) return;
      const patch: Record<string, string> = {};
      results.forEach((r) => {
        if (r) patch[r.path] = r.url;
      });
      if (Object.keys(patch).length > 0) {
        setSignedUrls((prev) => ({ ...prev, ...patch }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activePhotos, signedUrls]);

  // Persist helper for metadata map
  const updateMeta = (entryKey: string, patch: Partial<JournalLocalMeta>) => {
    setMetaMap((prev) => {
      const next = {
        ...prev,
        [entryKey]: { ...(prev[entryKey] || {}), ...patch },
      };
      saveJournalMetaMap(next);
      return next;
    });
  };

  const updatePhoto = (photoId: string, patch: Partial<JournalPhotoRef>) => {
    setMetaMap((prev) => {
      const current = prev[activeEntryKey] || {};
      const photos = (current.photos || []).map((p) =>
        p.id === photoId ? { ...p, ...patch } : p
      );
      const next = { ...prev, [activeEntryKey]: { ...current, photos } };
      saveJournalMetaMap(next);
      return next;
    });
  };

  // Global pointer handlers for smooth Polaroid drag & corner resize
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const st = dragState.current;
      if (!st) return;
      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;
      if (st.mode === 'move') {
        const maxX = Math.max(20, (canvasRef.current?.clientWidth || 640) - st.origW - 8);
        const nextX = Math.max(0, Math.min(maxX, st.origX + dx));
        const nextY = Math.max(0, Math.min(420, st.origY + dy));
        updatePhoto(st.photoId, { x: Math.round(nextX), y: Math.round(nextY) });
      } else {
        const nextW = Math.max(120, Math.min(340, st.origW + dx));
        updatePhoto(st.photoId, { width: Math.round(nextW) });
      }
    };
    const onUp = () => {
      dragState.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEntryKey]);

  // Filtered + pinned-first entry list
  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.journalEntries
      .filter((e) => {
        if (moodFilter !== 'all' && e.mood !== moodFilter) return false;
        if (
          q &&
          !e.title.toLowerCase().includes(q) &&
          !e.content.toLowerCase().includes(q) &&
          !(e.tags || []).some((t) => t.toLowerCase().includes(q))
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aPin = metaMap[a.id]?.pinned ? 1 : 0;
        const bPin = metaMap[b.id]?.pinned ? 1 : 0;
        if (aPin !== bPin) return bPin - aPin;
        return b.date.localeCompare(a.date);
      });
  }, [state.journalEntries, query, moodFilter, metaMap]);

  // Monthly Mood Heatmap data
  const heatmapDays = useMemo(() => {
    const start = startOfMonth(heatmapMonth);
    const end = endOfMonth(heatmapMonth);
    const leadingBlanks = (getDay(start) + 6) % 7; // Monday start
    const totalDays = end.getDate();
    const byDate: Record<string, JournalEntry> = {};
    state.journalEntries.forEach((entry) => {
      if (!byDate[entry.date]) byDate[entry.date] = entry;
    });
    const monthPrefix = format(heatmapMonth, 'yyyy-MM');
    const cells: { day: number; iso: string; entry?: JournalEntry }[] = [];
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${monthPrefix}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso, entry: byDate[iso] });
    }
    return { leadingBlanks, cells };
  }, [heatmapMonth, state.journalEntries]);

  // "Look Back" / "On This Day" memory entry
  const lookBackEntry = useMemo(() => {
    if (state.journalEntries.length < 2) return null;
    const todayMMDD = format(new Date(), 'MM-dd');
    const others = state.journalEntries.filter((e) => e.id !== selectedId);
    const sameDayPast = others.find((e) => e.date.slice(5) === todayMMDD && e.date !== getTodayISO());
    if (sameDayPast) return { entry: sameDayPast, isOnThisDay: true };
    const sortedOlder = [...others].sort((a, b) => a.date.localeCompare(b.date));
    return sortedOlder[0] ? { entry: sortedOlder[0], isOnThisDay: false } : null;
  }, [state.journalEntries, selectedId]);

  const loadEntry = (entry: JournalEntry) => {
    skipNextAutosave.current = true;
    setIsWritingNew(false);
    setIsEditing(false); // Calm Read Mode for saved entries
    setSelectedId(entry.id);
    setTitle(entry.title);
    setMood(entry.mood);
    setPrompt(entry.prompt || CATEGORIZED_PROMPTS.Gratitude[0]);
    setContent(entry.content);
    setGratitudeText((entry.gratitude || []).join('\n'));
    setTags(entry.tags || []);
    setTagInput('');
    setDate(entry.date);
    setSaveState('saved');
  };

  const startNew = (defaultDate?: string) => {
    skipNextAutosave.current = true;
    setIsWritingNew(true);
    setIsEditing(true);
    setSelectedId(null);
    setTitle('');
    setMood('calm');
    setActiveTemplate('freewrite');
    setPrompt(CATEGORIZED_PROMPTS[promptCategory][promptIdx % CATEGORIZED_PROMPTS[promptCategory].length]);
    setContent('');
    setGratitudeText('');
    setTags([]);
    setTagInput('');
    setDate(defaultDate || getTodayISO());
    setSaveState('idle');
    if (metaMap.__draft__) {
      setMetaMap((prev) => {
        const next = { ...prev };
        delete next.__draft__;
        saveJournalMetaMap(next);
        return next;
      });
    }
  };

  const handleSave = (silent = false) => {
    if (!title.trim() && !content.trim()) return;
    const gratitude = gratitudeText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (isWritingNew || !selectedId) {
      const created = addJournalEntry({
        date,
        title: title.trim() || 'Untitled reflection',
        mood,
        gratitude,
        prompt,
        content: content.trim(),
        tags,
      });
      if (metaMap.__draft__) {
        setMetaMap((prev) => {
          const next = { ...prev, [created.id]: prev.__draft__ };
          delete next.__draft__;
          saveJournalMetaMap(next);
          return next;
        });
      }
      skipNextAutosave.current = true;
      setIsWritingNew(false);
      setSelectedId(created.id);
      setSaveState('saved');
      setIsEditing(false); // Transition gracefully into serene Read Mode
    } else {
      updateJournalEntry(selectedId, {
        date,
        title: title.trim() || 'Untitled reflection',
        mood,
        gratitude,
        prompt,
        content: content.trim(),
        tags,
      });
      setSaveState('saved');
      if (!silent) {
        notify('Entry saved quietly');
        setIsEditing(false); // Switch to Read Mode after explicit Save
      }
    }
  };

  // Debounced autosave while actively editing an existing entry
  useEffect(() => {
    if (!isEditing || isWritingNew || !selectedId) return;
    if (skipNextAutosave.current) {
      skipNextAutosave.current = false;
      return;
    }
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      handleSave(true);
    }, 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, mood, content, gratitudeText, tags, date, prompt, isEditing]);

  // Apply guided ritual template (clean plain text, zero **asterisks**)
  const applyTemplate = (tplId: RitualTemplateId) => {
    const tpl = RITUAL_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    if (tpl.id === 'freewrite') {
      setActiveTemplate('freewrite');
      return;
    }
    if (content.trim().length > 0 && content.trim() !== tpl.body.trim()) {
      const confirmed = window.confirm(
        `Insert the "${tpl.label}" prompts into this entry? Your existing text will be kept below.`
      );
      if (!confirmed) return;
      setContent(`${tpl.body}\n\n${content}`);
    } else {
      setContent(tpl.body);
    }
    setActiveTemplate(tplId);
  };

  // Minimal clean formatting helpers (quote / bullet list only — no raw **)
  const insertFormatting = (type: 'quote' | 'list') => {
    const ta = contentRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = content.slice(start, end);
    const inserted =
      type === 'quote' ? `\n> ${selected || 'A quiet thought...'}\n` : `\n• ${selected || ''}`;
    const next = content.slice(0, start) + inserted + content.slice(end);
    setContent(next);
    window.requestAnimationFrame(() => {
      ta.focus();
      const cursor = start + inserted.length;
      ta.setSelectionRange(cursor, cursor);
    });
  };

  const handleUsePrompt = () => {
    const quoteLine = `> ${prompt}\n\n`;
    setContent((prev) => (prev.trim() ? `${quoteLine}${prev}` : quoteLine));
    contentRef.current?.focus();
  };

  const handleShufflePrompt = () => {
    const pool = CATEGORIZED_PROMPTS[promptCategory];
    const nextIdx = (promptIdx + 1) % pool.length;
    setPromptIdx(nextIdx);
    setPrompt(pool[nextIdx]);
  };

  const handleSelectPromptCategory = (cat: PromptCategory) => {
    setPromptCategory(cat);
    setPromptIdx(0);
    setPrompt(CATEGORIZED_PROMPTS[cat][0]);
  };

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' && e.key !== ',') return;
    e.preventDefault();
    const cleaned = tagInput.trim().replace(/^#+/, '').toLowerCase();
    if (!cleaned || tags.includes(cleaned)) {
      setTagInput('');
      return;
    }
    setTags((prev) => [...prev, cleaned]);
    setTagInput('');
  };

  const handleRemoveTag = (tg: string) => {
    setTags((prev) => prev.filter((t) => t !== tg));
  };

  // Upload Polaroid photo memory (up to 3 per entry, stored in private soleil-media bucket)
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (activePhotos.length >= 3) {
      notify('Limit reached', 'You can place up to 3 Polaroids per entry.', 'info');
      return;
    }
    setUploadingPhoto(true);
    const defaultOffset = activePhotos.length;
    const basePhoto: Omit<JournalPhotoRef, 'id' | 'path' | 'fallbackDataUrl'> = {
      x: defaultOffset === 0 ? 430 : defaultOffset === 1 ? 565 : 495,
      y: defaultOffset === 0 ? 52 : defaultOffset === 1 ? 14 : 185,
      width: 168,
      rotation: defaultOffset === 0 ? -3.2 : defaultOffset === 1 ? 3.4 : -1.8,
      caption: '',
    };

    try {
      const photoId = uid();
      const path = `${user?.id || 'local'}/journal/${activeEntryKey}/${photoId}.jpg`;
      // Always generate a crisp compact JPEG (~35–75 KB) so multiple Polaroids always fit & render instantly
      const compressedDataUrl = await compressImageToDataUrl(file, 640, 0.78);

      if (supabase && user && compressedDataUrl) {
        // Best-effort upload to private soleil-media bucket
        try {
          const blob = await fetch(compressedDataUrl).then((r) => r.blob());
          const { error: uploadErr } = await supabase.storage
            .from(STORAGE_BUCKET)
            .upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
          if (!uploadErr) {
            const { data: urlData } = await supabase.storage
              .from(STORAGE_BUCKET)
              .createSignedUrl(path, 3600);
            if (urlData?.signedUrl) {
              setSignedUrls((prev) => ({ ...prev, [path]: urlData.signedUrl }));
            }
          }
        } catch {
          // Keep compressedDataUrl working cleanly even if storage upload fails
        }
      }

      if (compressedDataUrl) {
        setFailedImages((prev) => {
          const next = { ...prev };
          delete next[photoId];
          return next;
        });
        setMetaMap((prev) => {
          const current = prev[activeEntryKey] || {};
          const existing = current.photos || [];
          const next: Record<string, JournalLocalMeta> = {
            ...prev,
            [activeEntryKey]: {
              ...current,
              photos: [
                ...existing,
                { id: photoId, path, fallbackDataUrl: compressedDataUrl, ...basePhoto },
              ],
            },
          };
          saveJournalMetaMap(next);
          return next;
        });
        notify('Polaroid added', 'Drag it anywhere on the page.');
      } else {
        notify('Could not read image', 'Please try a standard JPG or PNG photo.', 'error');
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async (photo: JournalPhotoRef) => {
    if (photo.path && supabase && user) {
      await supabase.storage.from(STORAGE_BUCKET).remove([photo.path]).catch(() => undefined);
    }
    updateMeta(activeEntryKey, { photos: activePhotos.filter((p) => p.id !== photo.id) });
  };

  const wordCount = useMemo(() => countWords(content), [content]);
  const gratitudeLines = useMemo(
    () => gratitudeText.split('\n').map((s) => s.trim()).filter(Boolean),
    [gratitudeText]
  );

  // Combined lined-paper scrapbook canvas (Polaroids float right over the ruled journal sheet!)
  const renderPolaroidOverlays = (editable: boolean) => {
    if (activePhotos.length === 0) return null;
    return activePhotos.map((photo, idx) => {
      const src = photo.fallbackDataUrl || signedUrls[photo.path];
      const isBroken = Boolean(failedImages[photo.id]) || !src;
      const x = photo.x ?? 420 + (idx % 2) * 145 - Math.floor(idx / 2) * 110;
      const y = photo.y ?? 20 + idx * 36;
      const width = photo.width ?? 168;
      const rotation = photo.rotation ?? (idx % 2 === 0 ? -3.2 : 3.5);
      const usePaperclip = idx % 2 === 1;

      return (
        <div
          key={photo.id}
          onPointerDown={(e) => {
            if (!editable) return;
            if ((e.target as HTMLElement).closest('button,input')) return;
            e.preventDefault();
            dragState.current = {
              photoId: photo.id,
              mode: 'move',
              startX: e.clientX,
              startY: e.clientY,
              origX: x,
              origY: y,
              origW: width,
            };
          }}
          style={{
            left: x,
            top: y,
            width,
            transform: `rotate(${rotation}deg)`,
          }}
          className={cn(
            'group absolute z-20 bg-[#FFFEFB] p-2 pb-4 rounded-[3px] border border-[#292A24]/10 shadow-[0_12px_28px_rgba(41,42,36,0.14)] select-none',
            editable ? 'cursor-grab active:cursor-grabbing touch-none' : 'cursor-zoom-in'
          )}
        >
          {/* Decorative washi tape or silver paperclip */}
          {usePaperclip ? (
            <svg
              aria-hidden="true"
              width="20"
              height="36"
              viewBox="0 0 20 36"
              className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 text-[#9C968A] drop-shadow-xs"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              <path d="M14 9v18a4 4 0 0 1-8 0V8a6 6 0 0 1 12 0v19" />
            </svg>
          ) : (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 rounded-[1px] bg-[#E3DAC4]/85 border border-[#C8BFA8]/50 shadow-xs"
              style={{ transform: `rotate(${idx === 0 ? 1.5 : -2}deg)` }}
            />
          )}

          {isBroken ? (
            <div className="w-full aspect-square rounded-[2px] bg-[#EFE6D7]/70 flex flex-col items-center justify-center p-2 text-center gap-1">
              <ImagePlus className="w-5 h-5 text-[#9C9486]" />
              <span className="text-[10px] text-[#7E786B] leading-tight">
                Photo unavailable
              </span>
            </div>
          ) : (
            <img
              src={src}
              alt={photo.caption || 'Journal memory'}
              draggable={false}
              onError={async () => {
                if (!retriedPhotosRef.current.has(photo.id) && photo.path && supabase) {
                  retriedPhotosRef.current.add(photo.id);
                  const { data } = await supabase.storage
                    .from(STORAGE_BUCKET)
                    .createSignedUrl(photo.path, 3600);
                  if (data?.signedUrl) {
                    setSignedUrls((prev) => ({ ...prev, [photo.path]: data.signedUrl }));
                    return;
                  }
                }
                setFailedImages((prev) => ({ ...prev, [photo.id]: true }));
              }}
              onClick={() => {
                if (!editable && src) setLightboxUrl(src);
              }}
              className="w-full aspect-square object-cover rounded-[2px]"
            />
          )}

          {editable ? (
            <input
              type="text"
              value={photo.caption || ''}
              onChange={(e) => updatePhoto(photo.id, { caption: e.target.value })}
              placeholder="caption..."
              className="mt-2 w-full bg-transparent text-center font-script text-[16px] text-[#3F3B32] placeholder:text-[#B0A79A] focus:outline-none"
            />
          ) : (
            photo.caption && (
              <p className="mt-2 text-center font-script text-[17px] text-[#3F3B32] leading-none">
                {photo.caption}
              </p>
            )
          )}

          {editable && (
            <>
              <button
                type="button"
                onClick={() => handleRemovePhoto(photo)}
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#292A24] text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                aria-label="Remove Polaroid"
              >
                <X className="w-3 h-3" />
              </button>
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  dragState.current = {
                    photoId: photo.id,
                    mode: 'resize',
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: x,
                    origY: y,
                    origW: width,
                  };
                }}
                title="Drag to resize"
                className="absolute bottom-1 right-1 w-4 h-4 cursor-nwse-resize rounded-br-[3px] opacity-0 group-hover:opacity-80 transition-opacity flex items-end justify-end"
              >
                <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-[#7E786B]" />
              </div>
            </>
          )}
        </div>
      );
    });
  };

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      <PageHeroBanner
        eyebrow="Slow Down & Reflect"
        title="Journal"
        scriptLine="A quiet place to think out loud."
        imageSrc="/images/events-poppy.jpg"
        accentColor="#C94F32"
        actions={
          <button
            onClick={() => startNew()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#292A24] text-[#F8F0E2] text-sm font-medium hover:bg-[#C94F32] shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" /> New Entry
          </button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Sidebar (Hidden in Focus Mode) */}
        {!focusMode && (
          <aside className="xl:col-span-4 space-y-4">
            {/* Search & Entry List */}
            <div className="editorial-panel p-4 space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#7E786B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search entries or #tags..."
                  className="w-full pl-8 pr-3 py-2 text-xs editorial-input"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setMoodFilter('all')}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-medium',
                    moodFilter === 'all' ? 'bg-[#292A24] text-white' : 'bg-[#EFE0C9] text-[#5E594D]'
                  )}
                >
                  All
                </button>
                {(Object.keys(MOOD_META) as MoodType[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMoodFilter(m)}
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[11px] capitalize font-medium',
                      moodFilter === m ? 'bg-[#292A24] text-white' : 'bg-[#EFE0C9] text-[#5E594D]'
                    )}
                  >
                    {MOOD_META[m].label}
                  </button>
                ))}
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {filteredEntries.length === 0 && (
                  <div className="py-10 text-center">
                    <p className="font-script text-[22px] text-[#5E594D]">Your story starts here.</p>
                    <p className="text-[11px] text-[#7E786B] mt-1">
                      Write your first reflection on the right.
                    </p>
                  </div>
                )}
                {filteredEntries.map((entry) => {
                  const pinned = Boolean(metaMap[entry.id]?.pinned);
                  const cleanSnippet = stripMarkdown(entry.content);
                  return (
                    <button
                      key={entry.id}
                      onClick={() => loadEntry(entry)}
                      className={cn(
                        'w-full text-left p-3.5 rounded-xl border transition-colors',
                        selectedId === entry.id && !isWritingNew
                          ? 'bg-[#EFE0C9] border-[#C94F32]/40'
                          : 'bg-[#FBF5EA] border-[#292A24]/10 hover:border-[#292A24]/25'
                      )}
                    >
                      <div className="flex items-center justify-between text-[10.5px] text-[#7E786B] mb-1">
                        <span className="inline-flex items-center gap-1.5">
                          {pinned && <Star className="w-3 h-3 text-[#C89332] fill-[#C89332]" />}
                          {entry.date}
                        </span>
                        <span className="inline-flex items-center gap-1 capitalize">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: MOOD_META[entry.mood].color }}
                          />
                          {MOOD_META[entry.mood].label}
                        </span>
                      </div>
                      <p className="font-editorial text-lg font-semibold leading-tight truncate text-[#292A24]">
                        {entry.title}
                      </p>
                      <p className="text-xs text-[#5E594D] line-clamp-2 mt-0.5">{cleanSnippet}</p>
                      {entry.tags && entry.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {entry.tags.slice(0, 3).map((tg) => (
                            <span
                              key={tg}
                              className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#292A24]/6 text-[#5E594D]"
                            >
                              #{tg}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean & Compact Mood Calendar */}
            <div className="editorial-panel p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-xl font-semibold text-[#292A24]">
                  Mood Calendar<span className="text-[#C94F32]">.</span>
                </h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setHeatmapMonth((d) => subMonths(d, 1))}
                    className="p-1 rounded-full hover:bg-[#292A24]/8"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-medium text-[#5E594D] min-w-[68px] text-center">
                    {format(heatmapMonth, 'MMM yyyy')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHeatmapMonth((d) => addMonths(d, 1))}
                    className="p-1 rounded-full hover:bg-[#292A24]/8"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-y-1 text-center text-[9.5px] uppercase text-[#9C9486]">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, idx) => (
                  <span key={idx}>{l}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-1.5 justify-items-center">
                {Array.from({ length: heatmapDays.leadingBlanks }).map((_, i) => (
                  <span key={`blank-${i}`} className="w-7 h-7" />
                ))}
                {heatmapDays.cells.map(({ day, iso, entry }) => {
                  const isToday = isSameDay(parseISO(iso), new Date());
                  const color = entry ? MOOD_META[entry.mood].color : undefined;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => (entry ? loadEntry(entry) : startNew(iso))}
                      title={
                        entry
                          ? `${iso} · ${MOOD_META[entry.mood].label} — ${entry.title}`
                          : `Start writing for ${iso}`
                      }
                      className={cn(
                        'relative w-7 h-7 rounded-full flex items-center justify-center text-[11px] tabular-nums transition-all',
                        entry
                          ? 'text-white font-medium hover:scale-110 shadow-xs'
                          : 'text-[#8C8476] hover:bg-[#292A24]/6 hover:text-[#292A24]',
                        isToday && !entry && 'ring-1 ring-[#C94F32]/50 text-[#C94F32] font-semibold'
                      )}
                      style={color ? { backgroundColor: color } : undefined}
                    >
                      {day}
                      {isToday && !entry && (
                        <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#C94F32]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Subtle Mood Legend */}
              <div className="flex flex-wrap gap-x-2.5 gap-y-1 pt-2 border-t border-[#292A24]/8">
                {(Object.keys(MOOD_META) as MoodType[]).map((m) => (
                  <span key={m} className="inline-flex items-center gap-1 text-[10px] text-[#6E675A]">
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: MOOD_META[m].color }}
                    />
                    {MOOD_META[m].label}
                  </span>
                ))}
              </div>
            </div>

            {/* Look Back / On This Day Memory Card */}
            <div className="editorial-panel-warm p-5 space-y-2">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#C94F32]">
                {lookBackEntry?.isOnThisDay ? 'On This Day' : 'Look Back'}
              </p>
              {!lookBackEntry ? (
                <p className="font-script text-[20px] text-[#5E594D] leading-snug">
                  Your past self will thank you for writing today.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => loadEntry(lookBackEntry.entry)}
                  className="w-full text-left space-y-1 group"
                >
                  <p className="text-[11px] text-[#7E786B] tabular-nums">
                    {safeFormatDate(lookBackEntry.entry.date, 'MMMM d, yyyy')}
                  </p>
                  <p className="font-editorial text-lg font-semibold text-[#292A24] group-hover:text-[#C94F32] transition-colors truncate">
                    {lookBackEntry.entry.title}
                  </p>
                  <p className="text-xs text-[#5E594D] line-clamp-2 leading-relaxed">
                    {stripMarkdown(lookBackEntry.entry.content)}
                  </p>
                </button>
              )}
            </div>
          </aside>
        )}

        {/* Right Column: Serene Read Mode OR Distraction-Free Edit Mode */}
        <section
          className={cn(
            'editorial-panel p-6 sm:p-9 flex flex-col gap-5 transition-all',
            focusMode ? 'xl:col-span-12 max-w-4xl mx-auto w-full' : 'xl:col-span-8'
          )}
        >
          {!isEditing && selectedEntry ? (
            /* ================= READ MODE ================= */
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#292A24]/10">
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#5E594D]">
                  <BookOpen className="w-4 h-4 text-[#C94F32]" />
                  <span className="tabular-nums font-medium">
                    {safeFormatDate(date, 'EEEE, MMMM d, yyyy')}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFE0C9]/75 px-2.5 py-0.5 text-[11px] text-[#292A24]">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: MOOD_META[mood].color }}
                    />
                    {MOOD_META[mood].label}
                  </span>
                  {activePinned && (
                    <Star className="w-3.5 h-3.5 text-[#C89332] fill-[#C89332]" />
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFocusMode((f) => !f)}
                    className="p-2 rounded-full text-[#5E594D] hover:text-[#292A24] hover:bg-[#292A24]/6"
                    title={focusMode ? 'Exit focus mode' : 'Focus mode'}
                  >
                    {focusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedEntry.id)}
                    className="p-2 rounded-full text-[#7E786B] hover:text-[#D94B37]"
                    title="Delete entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      skipNextAutosave.current = true;
                      setIsEditing(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-[#292A24]/18 bg-[#FBF5EA] text-xs font-medium text-[#292A24] hover:border-[#C94F32] hover:text-[#C94F32] transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                </div>
              </div>

              <h2 className="font-editorial text-3xl sm:text-[38px] font-bold text-[#292A24] leading-tight">
                {title || 'Untitled reflection'}
                <span className="inline-block w-2 h-2 rounded-full bg-[#C94F32] ml-2 align-middle" />
              </h2>

              {/* Lined Physical Notebook Sheet with Locked Polaroid Photos */}
              <div
                ref={canvasRef}
                className="relative min-h-[380px] rounded-xl pr-4 sm:pr-6 py-2"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(to bottom, transparent 0px, transparent 31px, rgba(41,42,36,0.065) 31px, rgba(41,42,36,0.065) 32px)',
                }}
              >
                <div className={cn(activePhotos.length > 0 && 'md:pr-[240px]')}>
                  {content.trim() ? (
                    renderCleanBody(content)
                  ) : (
                    <p className="font-script text-[22px] text-[#7E786B]">
                      A quiet page waiting for your words.
                    </p>
                  )}
                </div>
                {renderPolaroidOverlays(false)}
              </div>

              {/* Gratitude List */}
              {gratitudeLines.length > 0 && (
                <div className="pt-4 border-t border-[#292A24]/10 space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C94F32]">
                    <Heart className="w-3.5 h-3.5" /> Gratitude
                  </p>
                  <ul className="space-y-1 text-sm text-[#4D493F]">
                    {gratitudeLines.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-[#C94F32]/70">•</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Tags */}
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {tags.map((tg) => (
                    <span
                      key={tg}
                      className="rounded-full bg-[#EFE0C9]/75 px-2.5 py-0.5 text-[11px] text-[#5E594D]"
                    >
                      #{tg}
                    </span>
                  ))}
                </div>
              )}
            </>
          ) : (
            /* ================= EDIT MODE ================= */
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#292A24]/10">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#C94F32]" />
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="text-xs bg-transparent border border-[#292A24]/15 rounded-full px-3 py-1"
                  />
                  <button
                    type="button"
                    onClick={() => updateMeta(activeEntryKey, { pinned: !activePinned })}
                    title={activePinned ? 'Unpin entry' : 'Star / Pin entry'}
                    className={cn(
                      'p-1.5 rounded-full transition-colors',
                      activePinned
                        ? 'text-[#C89332] bg-[#F7EEDB]'
                        : 'text-[#7E786B] hover:text-[#C89332] hover:bg-[#F7EEDB]/60'
                    )}
                  >
                    <Star className={cn('w-4 h-4', activePinned && 'fill-[#C89332]')} />
                  </button>
                </div>

                {/* Inline Ritual Template Switcher inside Top Bar */}
                <div className="flex flex-wrap items-center gap-1 rounded-full bg-[#EFE0C9]/55 p-1">
                  {RITUAL_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl.id)}
                      className={cn(
                        'px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors',
                        activeTemplate === tpl.id
                          ? 'bg-[#FBF5EA] text-[#292A24] shadow-xs'
                          : 'text-[#5E594D] hover:text-[#292A24]'
                      )}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFocusMode((f) => !f)}
                    title={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
                    className="p-2 rounded-full text-[#5E594D] hover:text-[#292A24] hover:bg-[#292A24]/6 transition-colors"
                    aria-label="Toggle focus mode"
                  >
                    {focusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                  {selectedId && !isWritingNew && (
                    <button
                      onClick={() => setConfirmDeleteId(selectedId)}
                      className="p-2 rounded-full text-[#7E786B] hover:text-[#D94B37]"
                      title="Delete entry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => handleSave(false)}
                    className="px-4 py-1.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-xs font-medium hover:bg-[#AE4127]"
                  >
                    Save Entry
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Title your day..."
                  className="flex-1 min-w-0 font-editorial text-3xl sm:text-[38px] font-bold bg-transparent text-[#292A24] placeholder:text-[#7E786B]/55 focus:outline-none"
                />
                <span className="w-2.5 h-2.5 rounded-full bg-[#C94F32] shrink-0" aria-hidden="true" />
              </div>

              {/* Soft Tinted Mood Selector */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#7E786B] mr-1">Feeling:</span>
                {(Object.keys(MOOD_META) as MoodType[]).map((m) => {
                  const active = mood === m;
                  const metaColor = MOOD_META[m].color;
                  return (
                    <button
                      key={m}
                      onClick={() => setMood(m)}
                      className={cn(
                        'px-3 py-1 rounded-full text-xs border transition-all inline-flex items-center gap-1.5 font-medium',
                        active
                          ? 'text-[#292A24]'
                          : 'border-[#292A24]/15 hover:bg-[#EFE0C9]/50 text-[#5E594D]'
                      )}
                      style={
                        active
                          ? { backgroundColor: `${metaColor}22`, borderColor: `${metaColor}66` }
                          : undefined
                      }
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: metaColor }}
                      />
                      {MOOD_META[m].label}
                    </button>
                  );
                })}
              </div>

              {/* Smart Prompt Vibes Card */}
              <div className="p-4 rounded-2xl bg-[#EFE0C9]/55 border border-[#292A24]/10 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-[0.12em] text-[#C94F32] font-semibold inline-flex items-center gap-1 mr-1">
                      <Sparkles className="w-3 h-3" /> Prompt
                    </span>
                    {PROMPT_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleSelectPromptCategory(cat)}
                        className={cn(
                          'px-2.5 py-0.5 rounded-full text-[10.5px] font-medium transition-colors',
                          promptCategory === cat
                            ? 'bg-[#292A24] text-[#F8F0E2]'
                            : 'bg-white/60 text-[#5E594D] hover:bg-white'
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleUsePrompt}
                      className="text-[11px] font-medium text-[#C94F32] hover:underline"
                    >
                      Use prompt
                    </button>
                    <button
                      type="button"
                      onClick={handleShufflePrompt}
                      className="text-[11px] text-[#5E594D] hover:text-[#292A24] underline"
                    >
                      Shuffle
                    </button>
                  </div>
                </div>
                <p className="font-script text-[25px] text-[#292A24] leading-snug">{prompt}</p>
              </div>

              {/* Lined Physical Notebook Sheet with Draggable/Resizable Polaroids */}
              <div
                ref={canvasRef}
                className="relative min-h-[420px] rounded-xl overflow-hidden py-1"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(to bottom, transparent 0px, transparent 31px, rgba(41,42,36,0.065) 31px, rgba(41,42,36,0.065) 32px)',
                }}
              >
                <textarea
                  ref={contentRef}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={13}
                  placeholder="Write freely. No rules, no audience, just honesty..."
                  className={cn(
                    'w-full bg-transparent text-[15px] leading-[32px] text-[#292A24] placeholder:text-[#7E786B]/55 focus:outline-none resize-none',
                    activePhotos.length > 0 && 'md:pr-[240px]'
                  )}
                />
                {renderPolaroidOverlays(true)}
                {activePhotos.length > 0 && (
                  <span className="absolute bottom-2 right-2 text-[10px] text-[#7E786B] inline-flex items-center gap-1 pointer-events-none">
                    <Move className="w-3 h-3" /> Drag to arrange · Corner to resize
                  </span>
                )}
              </div>

              {/* Lightweight Tags */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {tags.map((tg) => (
                  <span
                    key={tg}
                    className="inline-flex items-center gap-1 rounded-full bg-[#EFE0C9]/75 px-2.5 py-0.5 text-[11px] text-[#5E594D]"
                  >
                    #{tg}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tg)}
                      className="hover:text-[#D94B37]"
                      aria-label={`Remove ${tg}`}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleAddTag}
                  placeholder="+ add tag (Enter)"
                  className="bg-transparent text-[11.5px] text-[#5E594D] placeholder:text-[#9C9486] focus:outline-none w-32 px-1 py-0.5"
                />
              </div>

              {/* Minimal Bottom Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#292A24]/10 text-xs text-[#7E786B]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => insertFormatting('quote')}
                    className="p-1.5 rounded-lg hover:bg-[#292A24]/6 hover:text-[#292A24]"
                    title="Quote"
                  >
                    <Quote className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting('list')}
                    className="p-1.5 rounded-lg hover:bg-[#292A24]/6 hover:text-[#292A24]"
                    title="Bullet list"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                  <span className="h-4 w-[1px] bg-[#292A24]/12 mx-1" />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={uploadingPhoto || activePhotos.length >= 3}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-[#292A24]/6 hover:text-[#292A24] disabled:opacity-45"
                    title="Add a Polaroid photo (up to 3)"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span className="text-[11px]">
                      {uploadingPhoto ? 'Uploading...' : `Add photo (${activePhotos.length}/3)`}
                    </span>
                  </button>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </div>

                <div className="flex items-center gap-4 text-[11px] tabular-nums">
                  <span>
                    {wordCount} {wordCount === 1 ? 'word' : 'words'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#5E594D]">
                    {saveState === 'saving' ? (
                      <>
                        <Clock className="w-3 h-3 animate-pulse" /> Saving...
                      </>
                    ) : saveState === 'saved' ? (
                      <>
                        <Check className="w-3 h-3 text-[#54745A]" /> Saved quietly
                      </>
                    ) : (
                      'Ready to write'
                    )}
                  </span>
                </div>
              </div>

              {/* Gratitude lines */}
              <div className="pt-4 border-t border-[#292A24]/10">
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#5E594D] mb-2">
                  <Heart className="w-3.5 h-3.5 text-[#C94F32]" /> Gratitude (one per line)
                </label>
                <textarea
                  value={gratitudeText}
                  onChange={(e) => setGratitudeText(e.target.value)}
                  rows={2}
                  placeholder="Warm sunlight on the desk&#10;A good cup of coffee..."
                  className="w-full px-3.5 py-2.5 text-sm editorial-input resize-none"
                />
              </div>
            </>
          )}
        </section>
      </div>

      {/* Photo Lightbox Preview */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-[#292A24]/80 backdrop-blur-sm flex items-center justify-center p-6 cursor-zoom-out"
        >
          <img
            src={lightboxUrl}
            alt="Full journal memory"
            className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl"
          />
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-6 right-6 p-2 rounded-full bg-white/15 text-white hover:bg-white/25"
            aria-label="Close preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete journal entry?"
        message="Permanently delete this reflection and any attached Polaroid photos?"
        onConfirm={() => {
          if (confirmDeleteId) handleConfirmedDelete(confirmDeleteId);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
};

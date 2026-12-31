import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  LayoutGrid,
  Link2,
  List,
  Palette,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Square,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Note } from '../types';
import { cn } from '../utils/cn';
import { compressImageToDataUrl } from '../utils/journalHelpers';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

const NOTE_PALETTE = [
  { id: 'cream', label: 'Warm Cream', bg: '#F7EFE2', border: 'rgba(41, 42, 36, 0.12)', tagBg: 'rgba(41, 42, 36, 0.08)' },
  { id: 'sage', label: 'Sage', bg: '#C8D6C0', border: 'rgba(84, 116, 90, 0.24)', tagBg: 'rgba(41, 42, 36, 0.10)' },
  { id: 'sand', label: 'Warm Sand', bg: '#F0DEB6', border: 'rgba(184, 138, 46, 0.24)', tagBg: 'rgba(41, 42, 36, 0.09)' },
  { id: 'blush', label: 'Terracotta Blush', bg: '#E6B5A0', border: 'rgba(201, 79, 50, 0.24)', tagBg: 'rgba(41, 42, 36, 0.10)' },
  { id: 'blue', label: 'Dusty Blue', bg: '#BACAD9', border: 'rgba(72, 108, 138, 0.25)', tagBg: 'rgba(41, 42, 36, 0.10)' },
] as const;

const LEGACY_COLOR_MAP: Record<string, string> = {
  '#FBF5EA': '#F7EFE2',
  '#F8F0E2': '#F7EFE2',
  '#FFFEFB': '#F7EFE2',
};

function resolvePalette(color?: string) {
  const normalized = (color && LEGACY_COLOR_MAP[color.toUpperCase()]) || color || '#F7EFE2';
  return (
    NOTE_PALETTE.find((p) => p.bg.toLowerCase() === normalized.toLowerCase()) || NOTE_PALETTE[0]
  );
}

interface NoteLocalMeta {
  trashed?: boolean;
  italic?: boolean;
  imageUrl?: string;
  imageCaption?: string;
}

const NOTES_META_KEY = 'becoming_me_notes_meta_v1';

function loadNotesMeta(): Record<string, NoteLocalMeta> {
  try {
    const raw = localStorage.getItem(NOTES_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveNotesMeta(map: Record<string, NoteLocalMeta>) {
  try {
    localStorage.setItem(NOTES_META_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

interface ChecklistRow {
  id: string;
  text: string;
  done: boolean;
}

const CHECKBOX_RE = /^\[( |x|X)\]\s*(.*)$/;

function isChecklistContent(content: string): boolean {
  const lines = content.split('\n').map((l) => l.trim()).filter(Boolean);
  return lines.length > 0 && lines.every((l) => CHECKBOX_RE.test(l));
}

function parseChecklist(content: string): ChecklistRow[] {
  return content
    .split('\n')
    .map((line, idx) => {
      const m = line.trim().match(CHECKBOX_RE);
      if (!m) return null;
      return { id: `chk-${idx}-${m[2].slice(0, 8)}`, text: m[2], done: m[1].toLowerCase() === 'x' };
    })
    .filter((x): x is ChecklistRow => x !== null);
}

function serializeChecklist(rows: ChecklistRow[]): string {
  return rows
    .filter((r) => r.text.trim().length > 0)
    .map((r) => `[${r.done ? 'x' : ' '}] ${r.text.trim()}`)
    .join('\n');
}

function toggleChecklistLine(content: string, lineIndex: number): string {
  const lines = content.split('\n');
  let nonEmptyIdx = -1;
  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      nonEmptyIdx += 1;
      const m = trimmed.match(CHECKBOX_RE);
      if (!m || nonEmptyIdx !== lineIndex) return line;
      const nextDone = m[1].toLowerCase() !== 'x';
      return `[${nextDone ? 'x' : ' '}] ${m[2]}`;
    })
    .join('\n');
}

type ViewFilter = 'active' | 'archive' | 'trash';
type LayoutMode = 'grid' | 'list';

interface EditorDraft {
  id: string | null; // null = creating new note
  title: string;
  content: string;
  mode: 'text' | 'checklist';
  checklist: ChecklistRow[];
  tags: string[];
  color: string;
  pinned: boolean;
  archived: boolean;
  italic: boolean;
  imageUrl?: string;
  imageCaption?: string;
}

export const NotesPage: React.FC = () => {
  const { state, addNote, updateNote, deleteNote, notify } = useApp();

  const [query, setQuery] = useState('');
  const [viewFilter, setViewFilter] = useState<ViewFilter>('active');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('grid');
  const [metaMap, setMetaMap] = useState<Record<string, NoteLocalMeta>>(() => loadNotesMeta());

  // Card UI popovers
  const [openColorCardId, setOpenColorCardId] = useState<string | null>(null);
  const [expandedCompleted, setExpandedCompleted] = useState<Record<string, boolean>>({});

  // Quick-add composer state
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickText, setQuickText] = useState('');
  const [quickMode, setQuickMode] = useState<'text' | 'checklist'>('text');
  const [quickChecklist, setQuickChecklist] = useState<ChecklistRow[]>([{ id: 'q1', text: '', done: false }]);
  const [quickColor, setQuickColor] = useState<string>(NOTE_PALETTE[0].bg);
  const [quickTags, setQuickTags] = useState<string[]>([]);
  const [quickTagInput, setQuickTagInput] = useState('');
  const [quickShowTags, setQuickShowTags] = useState(false);
  const [quickShowColors, setQuickShowColors] = useState(false);
  const [quickImageUrl, setQuickImageUrl] = useState<string | undefined>(undefined);
  const [quickImageCaption, setQuickImageCaption] = useState('');
  const [quickShowPhotoUrl, setQuickShowPhotoUrl] = useState(false);
  const [quickPhotoUrlInput, setQuickPhotoUrlInput] = useState('');
  const quickFileRef = useRef<HTMLInputElement>(null);

  // Full Editor modal
  const [draft, setDraft] = useState<EditorDraft | null>(null);
  const [draftTagInput, setDraftTagInput] = useState('');
  const [draftShowPhotoUrl, setDraftShowPhotoUrl] = useState(false);
  const [draftPhotoUrlInput, setDraftPhotoUrlInput] = useState('');
  const draftFileRef = useRef<HTMLInputElement>(null);

  // Sync metadata to localStorage
  useEffect(() => {
    saveNotesMeta(metaMap);
  }, [metaMap]);

  // Close color popover on outside click
  useEffect(() => {
    if (!openColorCardId) return;
    const handler = () => setOpenColorCardId(null);
    window.addEventListener('click', handler);
    return () => window.removeEventListener('click', handler);
  }, [openColorCardId]);

  const updateMeta = (noteId: string, patch: Partial<NoteLocalMeta>) => {
    setMetaMap((prev) => ({
      ...prev,
      [noteId]: { ...(prev[noteId] || {}), ...patch },
    }));
  };

  const resetQuick = () => {
    setQuickOpen(false);
    setQuickTitle('');
    setQuickText('');
    setQuickMode('text');
    setQuickChecklist([{ id: `q-${Date.now()}`, text: '', done: false }]);
    setQuickColor(NOTE_PALETTE[0].bg);
    setQuickTags([]);
    setQuickTagInput('');
    setQuickShowTags(false);
    setQuickShowColors(false);
    setQuickImageUrl(undefined);
    setQuickImageCaption('');
    setQuickShowPhotoUrl(false);
    setQuickPhotoUrlInput('');
  };

  const handleQuickAddTag = (raw: string) => {
    const cleaned = raw.trim().replace(/^#+/, '').toLowerCase();
    if (!cleaned) return;
    if (!quickTags.includes(cleaned)) setQuickTags((prev) => [...prev, cleaned]);
    setQuickTagInput('');
  };

  const handleQuickImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const dataUrl = await compressImageToDataUrl(file, 480, 0.78);
    if (!dataUrl) {
      notify('Could not load photo', 'Please try a JPG or PNG image.', 'error');
      return;
    }
    setQuickImageUrl(dataUrl);
    setQuickOpen(true);
  };

  const handleQuickSave = () => {
    const finalContent =
      quickMode === 'checklist' ? serializeChecklist(quickChecklist) : quickText.trim();
    const finalTitle = quickTitle.trim();
    if (!finalTitle && !finalContent && !quickImageUrl) {
      resetQuick();
      return;
    }
    const created = addNote({
      title: finalTitle || 'Quick Note',
      content: finalContent,
      category: quickTags[0] ? quickTags[0] : 'General',
      tags: quickTags,
      pinned: false,
      archived: false,
      color: quickColor,
    });
    if (quickImageUrl) {
      updateMeta(created.id, {
        imageUrl: quickImageUrl,
        imageCaption: quickImageCaption.trim() || undefined,
      });
    }
    resetQuick();
  };

  const openNewNoteModal = () => {
    setDraft({
      id: null,
      title: '',
      content: '',
      mode: 'text',
      checklist: [{ id: `c-${Date.now()}`, text: '', done: false }],
      tags: [],
      color: NOTE_PALETTE[0].bg,
      pinned: false,
      archived: false,
      italic: false,
    });
    setDraftTagInput('');
    setDraftShowPhotoUrl(false);
    setDraftPhotoUrlInput('');
  };

  const openEditNoteModal = (note: Note) => {
    const meta = metaMap[note.id] || {};
    const checklistMode = isChecklistContent(note.content);
    setDraft({
      id: note.id,
      title: note.title,
      content: note.content,
      mode: checklistMode ? 'checklist' : 'text',
      checklist: checklistMode
        ? parseChecklist(note.content)
        : [{ id: `c-${Date.now()}`, text: '', done: false }],
      tags: [...(note.tags || [])],
      color: resolvePalette(note.color).bg,
      pinned: note.pinned,
      archived: note.archived,
      italic: Boolean(meta.italic),
      imageUrl: meta.imageUrl,
      imageCaption: meta.imageCaption,
    });
    setDraftTagInput('');
    setDraftShowPhotoUrl(false);
    setDraftPhotoUrlInput('');
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    const finalContent =
      draft.mode === 'checklist' ? serializeChecklist(draft.checklist) : draft.content;
    const finalTitle = draft.title.trim() || 'Untitled Note';
    const pendingTag = draftTagInput.trim().replace(/^#+/, '').toLowerCase();
    const finalTags =
      pendingTag && !draft.tags.includes(pendingTag) ? [...draft.tags, pendingTag] : draft.tags;

    if (draft.id) {
      updateNote(draft.id, {
        title: finalTitle,
        content: finalContent,
        tags: finalTags,
        category: finalTags[0] || 'General',
        color: draft.color,
        pinned: draft.pinned,
        archived: draft.archived,
      });
      updateMeta(draft.id, {
        italic: draft.italic,
        imageUrl: draft.imageUrl,
        imageCaption: draft.imageCaption?.trim() || undefined,
      });
    } else {
      const created = addNote({
        title: finalTitle,
        content: finalContent,
        tags: finalTags,
        category: finalTags[0] || 'General',
        color: draft.color,
        pinned: draft.pinned,
        archived: draft.archived,
      });
      updateMeta(created.id, {
        italic: draft.italic,
        imageUrl: draft.imageUrl,
        imageCaption: draft.imageCaption?.trim() || undefined,
      });
    }
    setDraft(null);
  };

  const handleDraftImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !draft) return;
    e.target.value = '';
    const dataUrl = await compressImageToDataUrl(file, 480, 0.78);
    if (!dataUrl) {
      notify('Could not load photo', 'Please try a JPG or PNG image.', 'error');
      return;
    }
    setDraft((prev) => (prev ? { ...prev, imageUrl: dataUrl } : prev));
  };

  const handleMoveToTrash = (note: Note) => {
    updateNote(note.id, { pinned: false });
    updateMeta(note.id, { trashed: true });
    notify('Moved to Trash', `"${note.title}" can be restored from Trash.`);
  };

  const handleRestoreFromTrash = (note: Note) => {
    updateMeta(note.id, { trashed: false });
    notify('Note restored', `"${note.title}" is back on your board.`);
  };

  const [confirmDeleteNote, setConfirmDeleteNote] = useState<Note | null>(null);
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);

  const handleDeleteForever = (note: Note) => {
    setConfirmDeleteNote(note);
  };

  const executeDeleteForever = (note: Note) => {
    deleteNote(note.id);
    setMetaMap((prev) => {
      const next = { ...prev };
      delete next[note.id];
      return next;
    });
  };

  const trashCount = useMemo(
    () => state.notes.filter((n) => metaMap[n.id]?.trashed).length,
    [state.notes, metaMap]
  );

  const archiveCount = useMemo(
    () => state.notes.filter((n) => n.archived && !metaMap[n.id]?.trashed).length,
    [state.notes, metaMap]
  );

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, '');
    return state.notes
      .filter((n) => {
        const isTrashed = Boolean(metaMap[n.id]?.trashed);
        if (viewFilter === 'trash') return isTrashed;
        if (isTrashed) return false;
        if (viewFilter === 'archive') return n.archived;
        return !n.archived;
      })
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q) ||
          (n.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  }, [state.notes, metaMap, query, viewFilter]);

  const pinnedNotes = useMemo(
    () => (viewFilter === 'active' ? filteredNotes.filter((n) => n.pinned) : []),
    [filteredNotes, viewFilter]
  );
  const otherNotes = useMemo(
    () => (viewFilter === 'active' ? filteredNotes.filter((n) => !n.pinned) : filteredNotes),
    [filteredNotes, viewFilter]
  );

  const handleEmptyTrash = () => {
    setConfirmEmptyTrash(true);
  };

  const executeEmptyTrash = () => {
    const trashed = state.notes.filter((n) => metaMap[n.id]?.trashed);
    trashed.forEach((n) => deleteNote(n.id));
    setMetaMap((prev) => {
      const next = { ...prev };
      trashed.forEach((n) => delete next[n.id]);
      return next;
    });
    notify('Trash emptied', 'All deleted notes were removed permanently.');
  };

  const renderNoteCard = (note: Note, featured = false) => {
    const palette = resolvePalette(note.color);
    const meta = metaMap[note.id] || {};
    const checklistMode = isChecklistContent(note.content);
    const parsedRows = checklistMode ? parseChecklist(note.content) : [];
    const activeItems = parsedRows.map((row, idx) => ({ row, idx })).filter((x) => !x.row.done);
    const completedItems = parsedRows.map((row, idx) => ({ row, idx })).filter((x) => x.row.done);
    const showCompleted = Boolean(expandedCompleted[note.id]);
    const isList = layoutMode === 'list';

    return (
      <article
        key={note.id}
        onClick={() => viewFilter !== 'trash' && openEditNoteModal(note)}
        style={{
          backgroundColor: palette.bg,
          borderColor: palette.border,
        }}
        className={cn(
          'group relative flex flex-col justify-between rounded-[18px] border transition-all duration-200 shadow-[0_3px_12px_rgba(41,42,36,0.06)] hover:shadow-[0_10px_24px_rgba(41,42,36,0.11)] hover:-translate-y-0.5',
          viewFilter !== 'trash' && 'cursor-pointer',
          featured ? 'p-5 min-h-[195px]' : 'p-4 min-h-[168px]',
          isList && 'min-h-0 flex-row items-start gap-6'
        )}
      >
        {/* Main content area */}
        <div className={cn('flex-1 min-w-0', meta.imageUrl && !isList && 'pr-0')}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <h3
                className={cn(
                  'font-editorial font-bold text-[#292A24] leading-[1.2] break-words',
                  featured ? 'text-[21px]' : 'text-[19px]'
                )}
              >
                {note.title || 'Untitled Note'}
              </h3>

              {/* Body or Checklist */}
              <div className="mt-2.5 text-[13px] text-[#3B3932] leading-[1.5]">
                {checklistMode ? (
                  <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                    {activeItems.map(({ row, idx }) => (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() =>
                          updateNote(note.id, { content: toggleChecklistLine(note.content, idx) })
                        }
                        className="w-full flex items-start gap-2 text-left hover:opacity-80 transition-opacity"
                      >
                        <Square className="w-4 h-4 text-[#5E594D] shrink-0 mt-0.5" strokeWidth={1.7} />
                        <span className="break-words">{row.text}</span>
                      </button>
                    ))}
                    {completedItems.length > 0 && (
                      <div className="pt-1.5">
                        {activeItems.length === 0 ? (
                          <div className="space-y-1.5">
                            {(showCompleted ? completedItems : completedItems.slice(0, 3)).map(
                              ({ row, idx }) => (
                                <button
                                  key={row.id}
                                  type="button"
                                  onClick={() =>
                                    updateNote(note.id, {
                                      content: toggleChecklistLine(note.content, idx),
                                    })
                                  }
                                  className="w-full flex items-start gap-2 text-left opacity-75 hover:opacity-100"
                                >
                                  <span className="w-4 h-4 rounded-[4px] bg-[#5E6D76] text-[#FBF5EA] flex items-center justify-center shrink-0 mt-0.5">
                                    <Check className="w-3 h-3" strokeWidth={2.5} />
                                  </span>
                                  <span className="line-through text-[#4E514A] break-words">
                                    {row.text}
                                  </span>
                                </button>
                              )
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCompleted((p) => ({ ...p, [note.id]: !p[note.id] }))
                              }
                              className="inline-flex items-center gap-1 text-[11.5px] text-[#5E594D] hover:text-[#292A24] pt-1"
                            >
                              {showCompleted ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                              Completed ({completedItems.length}{' '}
                              {completedItems.length === 1 ? 'item' : 'items'})
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCompleted((p) => ({ ...p, [note.id]: !p[note.id] }))
                              }
                              className="inline-flex items-center gap-1 text-[11.5px] text-[#5E594D] hover:text-[#292A24]"
                            >
                              {showCompleted ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                              Completed ({completedItems.length}{' '}
                              {completedItems.length === 1 ? 'item' : 'items'})
                            </button>
                            {showCompleted && (
                              <div className="mt-1.5 space-y-1.5">
                                {completedItems.map(({ row, idx }) => (
                                  <button
                                    key={row.id}
                                    type="button"
                                    onClick={() =>
                                      updateNote(note.id, {
                                        content: toggleChecklistLine(note.content, idx),
                                      })
                                    }
                                    className="w-full flex items-start gap-2 text-left opacity-70 hover:opacity-100"
                                  >
                                    <span className="w-4 h-4 rounded-[4px] bg-[#5E6D76] text-[#FBF5EA] flex items-center justify-center shrink-0 mt-0.5">
                                      <Check className="w-3 h-3" strokeWidth={2.5} />
                                    </span>
                                    <span className="line-through text-[#4E514A] break-words">
                                      {row.text}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ) : note.content.trim() ? (
                  <div className={cn('space-y-1', meta.italic && 'italic text-[#46423A]')}>
                    {note.content
                      .split('\n')
                      .slice(0, featured ? 6 : 5)
                      .map((line, i) => {
                        const t = line.trim();
                        if (!t) return <div key={i} className="h-1.5" />;
                        if (/^[-•*]\s+/.test(t)) {
                          return (
                            <p key={i} className="flex items-start gap-2">
                              <span className="text-[#4A473F] mt-[1px]">•</span>
                              <span className="break-words">{t.replace(/^[-•*]\s+/, '')}</span>
                            </p>
                          );
                        }
                        return (
                          <p key={i} className="break-words">
                            {line}
                          </p>
                        );
                      })}
                  </div>
                ) : (
                  <p className="font-script text-[18px] text-[#5E594D]/80">Empty note...</p>
                )}
              </div>
            </div>

            {/* Optional Polaroid photo thumbnail on the right (matching reference) */}
            {meta.imageUrl && (
              <div className="relative shrink-0 -rotate-2 bg-[#FFFEFB] p-1.5 pb-4 rounded-[4px] shadow-[0_6px_14px_rgba(41,42,36,0.16)] w-[94px] sm:w-[106px]">
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-8 h-3 bg-[#EFE0C9]/85 rotate-1 rounded-[1px] shadow-xs" />
                <img
                  src={meta.imageUrl}
                  alt={meta.imageCaption || note.title}
                  className="w-full h-[64px] object-cover rounded-[2px]"
                />
                {meta.imageCaption && (
                  <p className="font-script text-[13px] text-[#4E4A40] text-center leading-tight mt-1 truncate">
                    {meta.imageCaption}
                  </p>
                )}
              </div>
            )}

            {/* Subtle pin badge on pinned cards without photo */}
            {!meta.imageUrl && note.pinned && viewFilter === 'active' && (
              <Pin
                className={cn(
                  'w-4 h-4 shrink-0 rotate-12',
                  palette.id === 'sage' ? 'text-[#54745A] fill-[#54745A]/75' : 'text-[#C94F32] fill-[#C94F32]/75'
                )}
              />
            )}
          </div>
        </div>

        {/* Footer: Tags + Action Bar */}
        <div
          className={cn(
            'mt-4 flex flex-col gap-2.5',
            isList && 'mt-0 items-end justify-between shrink-0 self-stretch'
          )}
        >
          {/* Tags */}
          {note.tags && note.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {note.tags.slice(0, 4).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setQuery(tag);
                  }}
                  style={{ backgroundColor: palette.tagBg }}
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-medium text-[#3C3932] hover:opacity-80 transition-opacity"
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          {/* Action icons */}
          <div
            className="flex items-center justify-end gap-1 pt-1"
            onClick={(e) => e.stopPropagation()}
          >
            {viewFilter === 'trash' ? (
              <>
                <button
                  type="button"
                  onClick={() => handleRestoreFromTrash(note)}
                  title="Restore note"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium text-[#292A24] bg-white/55 hover:bg-white/85"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restore
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteForever(note)}
                  title="Delete permanently"
                  className="p-1.5 rounded-full text-[#C94F32] hover:bg-[#C94F32]/15"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => updateNote(note.id, { pinned: !note.pinned })}
                  title={note.pinned ? 'Unpin' : 'Pin'}
                  className={cn(
                    'p-1.5 rounded-full transition-colors',
                    note.pinned
                      ? 'text-[#292A24] bg-black/8'
                      : 'text-[#4E4A40]/80 hover:text-[#292A24] hover:bg-black/8'
                  )}
                >
                  <Pin className={cn('w-3.5 h-3.5', note.pinned && 'fill-current')} />
                </button>

                {/* Color Palette Swatch Popover */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenColorCardId((cur) => (cur === note.id ? null : note.id))
                    }
                    title="Change color"
                    className="p-1.5 rounded-full text-[#4E4A40]/80 hover:text-[#292A24] hover:bg-black/8 transition-colors"
                  >
                    <Palette className="w-3.5 h-3.5" />
                  </button>
                  {openColorCardId === note.id && (
                    <div className="absolute bottom-full right-0 mb-1.5 flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-[#FBF5EA] border border-[#292A24]/15 shadow-lg z-30">
                      {NOTE_PALETTE.map((swatch) => (
                        <button
                          key={swatch.id}
                          type="button"
                          onClick={() => {
                            updateNote(note.id, { color: swatch.bg });
                            setOpenColorCardId(null);
                          }}
                          title={swatch.label}
                          style={{ backgroundColor: swatch.bg }}
                          className={cn(
                            'w-5 h-5 rounded-full border border-[#292A24]/25 transition-transform hover:scale-110',
                            palette.id === swatch.id && 'ring-2 ring-[#C94F32] ring-offset-1'
                          )}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateNote(note.id, { archived: !note.archived, pinned: false })
                  }
                  title={note.archived ? 'Unarchive' : 'Archive'}
                  className="p-1.5 rounded-full text-[#4E4A40]/80 hover:text-[#292A24] hover:bg-black/8 transition-colors"
                >
                  {note.archived ? (
                    <RotateCcw className="w-3.5 h-3.5" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openEditNoteModal(note)}
                  title="Edit"
                  className="p-1.5 rounded-full text-[#4E4A40]/80 hover:text-[#292A24] hover:bg-black/8 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleMoveToTrash(note)}
                  title="Move to trash"
                  className="p-1.5 rounded-full text-[#4E4A40]/80 hover:text-[#C94F32] hover:bg-[#C94F32]/12 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen paper-texture px-5 sm:px-8 lg:px-10 py-6 sm:py-8 space-y-6">
      {/* Illustrated Hero Banner */}
      <PageHeroBanner
        eyebrow="Thoughts & Ideas · Autosaved"
        title="Notes"
        scriptLine="Capture fleeting sparks of inspiration."
        imageSrc="/images/events-poppy.jpg"
        accentColor="#C94F32"
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setViewFilter((v) => (v === 'archive' ? 'active' : 'archive'))}
              className={cn(
                'px-4 py-2 rounded-full text-xs font-medium border shadow-sm transition-colors',
                viewFilter === 'archive'
                  ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]'
                  : 'border-[#292A24]/18 bg-[#FBF5EA]/95 text-[#292A24] hover:bg-[#EFE0C9]/70'
              )}
            >
              {viewFilter === 'archive' ? 'Active notes' : `Archive${archiveCount > 0 ? ` (${archiveCount})` : ''}`}
            </button>
            <button
              type="button"
              onClick={openNewNoteModal}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" /> New Note
            </button>
          </div>
        }
      />

      {/* Compact Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 sm:flex-none min-w-[220px] sm:w-[270px]">
          <Search className="w-3.5 h-3.5 text-[#7E786B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, tags..."
            className="w-full pl-9 pr-7 py-2 rounded-full bg-[#FFFEFB] border border-[#292A24]/14 text-[13px] text-[#292A24] placeholder:text-[#8E8678] focus:outline-none focus:border-[#C94F32]/50 shadow-xs"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8678] hover:text-[#292A24]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewFilter((v) => (v === 'trash' ? 'active' : 'trash'))}
            className={cn(
              'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium border transition-colors shadow-xs',
              viewFilter === 'trash'
                ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]'
                : 'bg-[#FFFEFB] text-[#3E3A32] border-[#292A24]/14 hover:bg-[#EFE0C9]/55'
            )}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Trash
            {trashCount > 0 && <span className="text-[11px] opacity-70">({trashCount})</span>}
          </button>

          <div className="inline-flex items-center p-0.5 rounded-full bg-[#EFE7D9] border border-[#292A24]/12 shadow-xs">
            <button
              type="button"
              onClick={() => setLayoutMode('grid')}
              title="Grid view"
              className={cn(
                'p-1.5 rounded-full transition-colors',
                layoutMode === 'grid'
                  ? 'bg-[#FFFEFB] text-[#292A24] shadow-xs'
                  : 'text-[#6E685C] hover:text-[#292A24]'
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('list')}
              title="List view"
              className={cn(
                'p-1.5 rounded-full transition-colors',
                layoutMode === 'list'
                  ? 'bg-[#FFFEFB] text-[#292A24] shadow-xs'
                  : 'text-[#6E685C] hover:text-[#292A24]'
              )}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Active View Quick-Add Bar (exact match to screenshot) */}
      {viewFilter === 'active' && (
        <section
          style={{ backgroundColor: quickOpen ? quickColor : '#FFFEFB' }}
          className="rounded-[18px] border border-[#292A24]/14 shadow-[0_3px_14px_rgba(41,42,36,0.05)] transition-colors"
        >
          {!quickOpen ? (
            <div className="flex items-center justify-between gap-3 px-5 py-3">
              <input
                type="text"
                value={quickText}
                onFocus={() => setQuickOpen(true)}
                onChange={(e) => {
                  setQuickText(e.target.value);
                  setQuickOpen(true);
                }}
                placeholder="Take a note..."
                className="flex-1 bg-transparent text-[15px] text-[#292A24] placeholder:text-[#7E786B] focus:outline-none"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setQuickMode('checklist');
                    setQuickOpen(true);
                  }}
                  title="New checklist"
                  className="p-2 rounded-full text-[#5E594D] hover:bg-black/6 hover:text-[#292A24]"
                >
                  <CheckSquare className="w-[18px] h-[18px]" strokeWidth={1.7} />
                </button>
                <button
                  type="button"
                  onClick={() => quickFileRef.current?.click()}
                  title="Add photo"
                  className="p-2 rounded-full text-[#5E594D] hover:bg-black/6 hover:text-[#292A24]"
                >
                  <ImagePlus className="w-[18px] h-[18px]" strokeWidth={1.7} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuickShowColors(true);
                    setQuickOpen(true);
                  }}
                  title="Pick color"
                  className="p-2 rounded-full text-[#5E594D] hover:bg-black/6 hover:text-[#292A24]"
                >
                  <Palette className="w-[18px] h-[18px]" strokeWidth={1.7} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuickShowTags(true);
                    setQuickOpen(true);
                  }}
                  title="Add tag"
                  className="p-2 rounded-full text-[#5E594D] hover:bg-black/6 hover:text-[#292A24]"
                >
                  <Tag className="w-[18px] h-[18px]" strokeWidth={1.7} />
                </button>
                <button
                  type="button"
                  onClick={() => setQuickOpen(true)}
                  className="ml-1 inline-flex items-center gap-1 px-4 py-1.5 rounded-full border border-[#292A24]/15 bg-[#FBF5EA] text-[13px] font-medium text-[#292A24] hover:bg-[#EFE0C9]/70"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <input
                    type="text"
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    placeholder="Title"
                    className="w-full font-editorial text-xl font-bold bg-transparent text-[#292A24] placeholder:text-[#7E786B]/75 focus:outline-none"
                  />

                  {quickMode === 'checklist' ? (
                    <div className="space-y-1.5">
                      {quickChecklist.map((row, idx) => (
                        <div key={row.id} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setQuickChecklist((prev) =>
                                prev.map((r) => (r.id === row.id ? { ...r, done: !r.done } : r))
                              )
                            }
                            className="text-[#5E594D] hover:text-[#292A24]"
                          >
                            {row.done ? (
                              <span className="w-4 h-4 rounded-[4px] bg-[#5E6D76] text-white flex items-center justify-center">
                                <Check className="w-3 h-3" />
                              </span>
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                          <input
                            type="text"
                            value={row.text}
                            autoFocus={idx === quickChecklist.length - 1}
                            onChange={(e) =>
                              setQuickChecklist((prev) =>
                                prev.map((r) =>
                                  r.id === row.id ? { ...r, text: e.target.value } : r
                                )
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                setQuickChecklist((prev) => [
                                  ...prev,
                                  { id: `q-${Date.now()}`, text: '', done: false },
                                ]);
                              }
                            }}
                            placeholder="List item..."
                            className={cn(
                              'flex-1 bg-transparent text-[14px] text-[#292A24] placeholder:text-[#7E786B]/70 focus:outline-none',
                              row.done && 'line-through opacity-65'
                            )}
                          />
                          {quickChecklist.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setQuickChecklist((prev) => prev.filter((r) => r.id !== row.id))
                              }
                              className="text-[#7E786B] hover:text-[#C94F32]"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setQuickChecklist((prev) => [
                            ...prev,
                            { id: `q-${Date.now()}`, text: '', done: false },
                          ])
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#5E594D] hover:text-[#292A24] pt-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add item
                      </button>
                    </div>
                  ) : (
                    <textarea
                      value={quickText}
                      onChange={(e) => setQuickText(e.target.value)}
                      rows={3}
                      autoFocus
                      placeholder="Take a note... (use '- ' for bullets)"
                      className="w-full bg-transparent text-[14px] leading-relaxed text-[#292A24] placeholder:text-[#7E786B]/75 focus:outline-none resize-none"
                    />
                  )}
                </div>

                {quickImageUrl && (
                  <div className="relative shrink-0 bg-[#FFFEFB] p-1.5 pb-3 rounded-[4px] shadow-md w-[108px]">
                    <button
                      type="button"
                      onClick={() => setQuickImageUrl(undefined)}
                      className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#292A24] text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    <img
                      src={quickImageUrl}
                      alt="Attachment"
                      className="w-full h-[68px] object-cover rounded-[2px]"
                    />
                    <input
                      type="text"
                      value={quickImageCaption}
                      onChange={(e) => setQuickImageCaption(e.target.value)}
                      placeholder="caption..."
                      className="w-full font-script text-[13px] text-center bg-transparent focus:outline-none mt-1"
                    />
                  </div>
                )}
              </div>

              {/* Quick photo URL box */}
              {quickShowPhotoUrl && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="url"
                    value={quickPhotoUrlInput}
                    onChange={(e) => setQuickPhotoUrlInput(e.target.value)}
                    placeholder="Paste image address..."
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-full bg-white/75 border border-[#292A24]/15 text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (/^https?:\/\//i.test(quickPhotoUrlInput.trim())) {
                        setQuickImageUrl(quickPhotoUrlInput.trim());
                        setQuickPhotoUrlInput('');
                        setQuickShowPhotoUrl(false);
                      } else {
                        notify('Invalid image address', 'Right-click any image → Copy image address.', 'error');
                      }
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#292A24] text-white text-xs font-medium"
                  >
                    Attach
                  </button>
                </div>
              )}

              {/* Quick tags */}
              {(quickShowTags || quickTags.length > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {quickTags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/8 text-[11px] font-medium text-[#292A24]"
                    >
                      #{t}
                      <button
                        type="button"
                        onClick={() => setQuickTags((p) => p.filter((x) => x !== t))}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={quickTagInput}
                    onChange={(e) => setQuickTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        handleQuickAddTag(quickTagInput);
                      }
                    }}
                    placeholder="Add tag + Enter..."
                    className="px-2.5 py-1 text-xs bg-transparent focus:outline-none text-[#292A24] placeholder:text-[#7E786B]"
                  />
                </div>
              )}

              {/* Quick color row */}
              {quickShowColors && (
                <div className="flex items-center gap-2 pt-1">
                  {NOTE_PALETTE.map((swatch) => (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => setQuickColor(swatch.bg)}
                      title={swatch.label}
                      style={{ backgroundColor: swatch.bg }}
                      className={cn(
                        'w-6 h-6 rounded-full border border-[#292A24]/25 transition-transform hover:scale-110',
                        quickColor === swatch.bg && 'ring-2 ring-[#C94F32] ring-offset-1'
                      )}
                    />
                  ))}
                </div>
              )}

              {/* Quick composer bottom bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#292A24]/10">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setQuickMode((m) => (m === 'text' ? 'checklist' : 'text'))
                    }
                    title="Toggle checklist"
                    className={cn(
                      'p-1.5 rounded-full text-[#4E4A40] hover:bg-black/8',
                      quickMode === 'checklist' && 'bg-black/10 text-[#292A24]'
                    )}
                  >
                    <CheckSquare className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => quickFileRef.current?.click()}
                    title="Upload photo"
                    className="p-1.5 rounded-full text-[#4E4A40] hover:bg-black/8"
                  >
                    <ImagePlus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickShowPhotoUrl((s) => !s)}
                    title="Paste image address"
                    className="p-1.5 rounded-full text-[#4E4A40] hover:bg-black/8"
                  >
                    <Link2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickShowColors((s) => !s)}
                    title="Note color"
                    className="p-1.5 rounded-full text-[#4E4A40] hover:bg-black/8"
                  >
                    <Palette className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickShowTags((s) => !s)}
                    title="Tags"
                    className="p-1.5 rounded-full text-[#4E4A40] hover:bg-black/8"
                  >
                    <Tag className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={resetQuick}
                    className="px-3 py-1.5 rounded-full text-xs font-medium text-[#5E594D] hover:text-[#292A24]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickSave}
                    className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-xs font-medium hover:bg-[#AE4127]"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>
            </div>
          )}
          <input
            ref={quickFileRef}
            type="file"
            accept="image/*"
            onChange={handleQuickImageUpload}
            className="hidden"
          />
        </section>
      )}

      {/* Archive / Trash Banner */}
      {viewFilter === 'archive' && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[#EFE7D9]/80 border border-[#292A24]/10 text-xs text-[#4E4A40]">
          <span>Viewing archived notes. Restore any note to return it to your board.</span>
          <button
            type="button"
            onClick={() => setViewFilter('active')}
            className="font-medium text-[#C94F32] hover:underline"
          >
            Back to Notes
          </button>
        </div>
      )}

      {viewFilter === 'trash' && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[#F4E3DC] border border-[#C94F32]/20 text-xs text-[#5E3A2F]">
          <span>Notes in Trash can be restored or deleted permanently.</span>
          <div className="flex items-center gap-3">
            {trashCount > 0 && (
              <button
                type="button"
                onClick={handleEmptyTrash}
                className="font-medium text-[#C94F32] hover:underline"
              >
                Empty Trash
              </button>
            )}
            <button
              type="button"
              onClick={() => setViewFilter('active')}
              className="font-medium text-[#292A24] hover:underline"
            >
              Back to Notes
            </button>
          </div>
        </div>
      )}

      {/* Main Note Grids */}
      {filteredNotes.length === 0 ? (
        <div className="py-20 text-center space-y-2">
          <p className="font-editorial text-2xl font-semibold text-[#292A24]">
            {viewFilter === 'trash'
              ? 'Trash is empty.'
              : viewFilter === 'archive'
                ? 'Nothing archived yet.'
                : query
                  ? 'No matching notes.'
                  : 'No notes yet.'}
          </p>
          <p className="font-script text-[24px] text-[#5E594D]">
            {query
              ? 'Try searching for another word or tag.'
              : 'Nothing here yet — catch a quiet thought above.'}
          </p>
        </div>
      ) : (
        <div className="space-y-7">
          {/* PINNED */}
          {pinnedNotes.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-1.5 px-0.5">
                <Pin className="w-3.5 h-3.5 text-[#C94F32] fill-[#C94F32]/75 rotate-12" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4E4A40]">
                  Pinned
                </span>
              </div>
              <div
                className={cn(
                  layoutMode === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 items-stretch'
                    : 'flex flex-col gap-3'
                )}
              >
                {pinnedNotes.map((n) => renderNoteCard(n, true))}
              </div>
            </section>
          )}

          {/* OTHERS (or Archive / Trash items) */}
          {otherNotes.length > 0 && (
            <section className="space-y-3">
              {viewFilter === 'active' && (
                <div className="px-0.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4E4A40]">
                    Others
                  </span>
                </div>
              )}
              <div
                className={cn(
                  layoutMode === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-3.5 items-start'
                    : 'flex flex-col gap-3'
                )}
              >
                {otherNotes.map((n) => renderNoteCard(n, false))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Note Editor Modal */}
      {draft && (
        <div
          className="fixed inset-0 z-50 bg-[#292A24]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setDraft(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: draft.color }}
            className="w-full max-w-2xl rounded-[24px] border border-[#292A24]/18 shadow-2xl p-6 sm:p-7 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center p-0.5 rounded-full bg-black/8">
                <button
                  type="button"
                  onClick={() => setDraft((d) => (d ? { ...d, mode: 'text' } : d))}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-medium transition-colors',
                    draft.mode === 'text'
                      ? 'bg-[#FFFEFB] text-[#292A24] shadow-xs'
                      : 'text-[#4E4A40]'
                  )}
                >
                  Text
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((d) => {
                      if (!d) return d;
                      const rows =
                        d.checklist.length > 0 && d.checklist.some((r) => r.text.trim())
                          ? d.checklist
                          : d.content
                              .split('\n')
                              .map((l) => l.trim().replace(/^[-•*]\s+/, '').replace(CHECKBOX_RE, '$2'))
                              .filter(Boolean)
                              .map((text, i) => ({ id: `m-${i}-${Date.now()}`, text, done: false }));
                      return {
                        ...d,
                        mode: 'checklist',
                        checklist: rows.length > 0 ? rows : [{ id: `m-${Date.now()}`, text: '', done: false }],
                      };
                    })
                  }
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-medium transition-colors',
                    draft.mode === 'checklist'
                      ? 'bg-[#FFFEFB] text-[#292A24] shadow-xs'
                      : 'text-[#4E4A40]'
                  )}
                >
                  Checklist
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDraft((d) => (d ? { ...d, italic: !d.italic } : d))}
                  title="Italic quote style"
                  className={cn(
                    'w-8 h-8 rounded-full text-sm font-editorial italic flex items-center justify-center transition-colors',
                    draft.italic ? 'bg-[#292A24] text-[#FBF5EA]' : 'text-[#4E4A40] hover:bg-black/8'
                  )}
                >
                  I
                </button>
                <button
                  type="button"
                  onClick={() => setDraft((d) => (d ? { ...d, pinned: !d.pinned } : d))}
                  title="Pin note"
                  className={cn(
                    'p-2 rounded-full transition-colors',
                    draft.pinned ? 'bg-black/10 text-[#C94F32]' : 'text-[#4E4A40] hover:bg-black/8'
                  )}
                >
                  <Pin className={cn('w-4 h-4', draft.pinned && 'fill-current')} />
                </button>
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="p-2 rounded-full text-[#4E4A40] hover:bg-black/8"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Title + Body + optional Polaroid */}
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 space-y-3">
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((d) => (d ? { ...d, title: e.target.value } : d))}
                  placeholder="Note title..."
                  className="w-full font-editorial text-2xl sm:text-3xl font-bold bg-transparent text-[#292A24] placeholder:text-[#7E786B]/70 focus:outline-none"
                />

                {draft.mode === 'checklist' ? (
                  <div className="space-y-2">
                    {draft.checklist.map((row) => (
                      <div key={row.id} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((d) =>
                              d
                                ? {
                                    ...d,
                                    checklist: d.checklist.map((r) =>
                                      r.id === row.id ? { ...r, done: !r.done } : r
                                    ),
                                  }
                                : d
                            )
                          }
                          className="shrink-0"
                        >
                          {row.done ? (
                            <span className="w-4 h-4 rounded-[4px] bg-[#5E6D76] text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          ) : (
                            <Square className="w-4 h-4 text-[#5E594D]" />
                          )}
                        </button>
                        <input
                          type="text"
                          value={row.text}
                          onChange={(e) =>
                            setDraft((d) =>
                              d
                                ? {
                                    ...d,
                                    checklist: d.checklist.map((r) =>
                                      r.id === row.id ? { ...r, text: e.target.value } : r
                                    ),
                                  }
                                : d
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              setDraft((d) =>
                                d
                                  ? {
                                      ...d,
                                      checklist: [
                                        ...d.checklist,
                                        { id: `m-${Date.now()}`, text: '', done: false },
                                      ],
                                    }
                                  : d
                              );
                            }
                          }}
                          placeholder="Checklist item..."
                          className={cn(
                            'flex-1 bg-transparent text-[14px] text-[#292A24] placeholder:text-[#7E786B]/65 focus:outline-none',
                            row.done && 'line-through opacity-65'
                          )}
                        />
                        {draft.checklist.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((d) =>
                                d
                                  ? {
                                      ...d,
                                      checklist: d.checklist.filter((r) => r.id !== row.id),
                                    }
                                  : d
                              )
                            }
                            className="text-[#7E786B] hover:text-[#C94F32]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) =>
                          d
                            ? {
                                ...d,
                                checklist: [
                                  ...d.checklist,
                                  { id: `m-${Date.now()}`, text: '', done: false },
                                ],
                              }
                            : d
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#4E4A40] hover:text-[#292A24] pt-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add item
                    </button>
                  </div>
                ) : (
                  <textarea
                    value={draft.content}
                    onChange={(e) => setDraft((d) => (d ? { ...d, content: e.target.value } : d))}
                    rows={8}
                    placeholder="Write your thoughts... (start a line with '- ' for bullets)"
                    className={cn(
                      'w-full bg-transparent text-[14.5px] leading-[1.65] text-[#292A24] placeholder:text-[#7E786B]/70 focus:outline-none resize-none',
                      draft.italic && 'italic'
                    )}
                  />
                )}
              </div>

              {draft.imageUrl && (
                <div className="relative shrink-0 self-start rotate-1 bg-[#FFFEFB] p-2 pb-4 rounded-[5px] shadow-md w-[150px]">
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-3 bg-[#EFE0C9]/85 rounded-[1px]" />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) =>
                        d ? { ...d, imageUrl: undefined, imageCaption: undefined } : d
                      )
                    }
                    className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#292A24] text-white flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                  <img
                    src={draft.imageUrl}
                    alt="Note memory"
                    className="w-full h-[96px] object-cover rounded-[2px]"
                  />
                  <input
                    type="text"
                    value={draft.imageCaption || ''}
                    onChange={(e) =>
                      setDraft((d) => (d ? { ...d, imageCaption: e.target.value } : d))
                    }
                    placeholder="caption..."
                    className="w-full font-script text-[14px] text-center bg-transparent focus:outline-none mt-1.5 text-[#3B3932]"
                  />
                </div>
              )}
            </div>

            {/* Optional photo attachment controls */}
            {draftShowPhotoUrl && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={draftPhotoUrlInput}
                    onChange={(e) => setDraftPhotoUrlInput(e.target.value)}
                    placeholder="Paste image address..."
                    className="flex-1 px-3 py-1.5 rounded-full bg-white/75 border border-[#292A24]/15 text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (/^https?:\/\//i.test(draftPhotoUrlInput.trim())) {
                        setDraft((d) =>
                          d ? { ...d, imageUrl: draftPhotoUrlInput.trim() } : d
                        );
                        setDraftPhotoUrlInput('');
                        setDraftShowPhotoUrl(false);
                      } else {
                        notify(
                          'Invalid image address',
                          'Right-click any image → Copy image address.',
                          'error'
                        );
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#292A24] text-white text-xs font-medium"
                  >
                    Add
                  </button>
                </div>
                <p className="text-[10.5px] text-[#5E594D] pl-2">
                  Tip: Right-click any image → Copy image address
                </p>
              </div>
            )}

            {/* Tags editor */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#292A24]/10">
              <Tag className="w-3.5 h-3.5 text-[#5E594D] mr-1" />
              {draft.tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/8 text-[11px] font-medium text-[#292A24]"
                >
                  #{t}
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) =>
                        d ? { ...d, tags: d.tags.filter((x) => x !== t) } : d
                      )
                    }
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={draftTagInput}
                onChange={(e) => setDraftTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    const cleaned = draftTagInput.trim().replace(/^#+/, '').toLowerCase();
                    if (cleaned && !draft.tags.includes(cleaned)) {
                      setDraft((d) => (d ? { ...d, tags: [...d.tags, cleaned] } : d));
                    }
                    setDraftTagInput('');
                  }
                }}
                placeholder="Add tag + Enter..."
                className="px-2 py-1 text-xs bg-transparent focus:outline-none text-[#292A24] placeholder:text-[#7E786B]"
              />
            </div>

            {/* Footer: Color swatches + Photo + Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#292A24]/10">
              <div className="flex items-center gap-2">
                {NOTE_PALETTE.map((swatch) => (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => setDraft((d) => (d ? { ...d, color: swatch.bg } : d))}
                    title={swatch.label}
                    style={{ backgroundColor: swatch.bg }}
                    className={cn(
                      'w-6 h-6 rounded-full border border-[#292A24]/25 transition-transform hover:scale-110',
                      draft.color.toLowerCase() === swatch.bg.toLowerCase() &&
                        'ring-2 ring-[#C94F32] ring-offset-1'
                    )}
                  />
                ))}
                <span className="h-4 w-[1px] bg-[#292A24]/15 mx-1" />
                <button
                  type="button"
                  onClick={() => draftFileRef.current?.click()}
                  title="Upload photo"
                  className="p-1.5 rounded-full text-[#4E4A40] hover:bg-black/8"
                >
                  <Upload className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDraftShowPhotoUrl((s) => !s)}
                  title="Paste image address"
                  className="p-1.5 rounded-full text-[#4E4A40] hover:bg-black/8"
                >
                  <Link2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="px-4 py-2 rounded-full text-xs font-medium text-[#4E4A40] hover:text-[#292A24]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="px-5 py-2 rounded-full bg-[#C94F32] text-[#FBF5EA] text-xs font-medium hover:bg-[#AE4127] shadow-sm"
                >
                  Save Note
                </button>
              </div>
            </div>
            <input
              ref={draftFileRef}
              type="file"
              accept="image/*"
              onChange={handleDraftImageUpload}
              className="hidden"
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteNote)}
        title="Delete note forever?"
        message={confirmDeleteNote ? `Permanently delete "${confirmDeleteNote.title}"? This cannot be undone.` : ''}
        confirmLabel="Delete Forever"
        onConfirm={() => {
          if (confirmDeleteNote) executeDeleteForever(confirmDeleteNote);
        }}
        onCancel={() => setConfirmDeleteNote(null)}
      />

      <ConfirmDialog
        open={confirmEmptyTrash}
        title="Empty Trash?"
        message={`Permanently delete all ${trashCount} ${trashCount === 1 ? 'note' : 'notes'} in Trash? This cannot be undone.`}
        confirmLabel="Empty Trash"
        onConfirm={executeEmptyTrash}
        onCancel={() => setConfirmEmptyTrash(false)}
      />
    </div>
  );
};

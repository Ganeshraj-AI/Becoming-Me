import React, { useMemo, useState } from 'react';
import { Plus, Search, Pin, Archive, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

export const NotesPage: React.FC = () => {
  const { state, addNote, updateNote, deleteNote } = useApp();
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(state.notes[0]?.id || null);

  const visibleNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.notes
      .filter((n) => (showArchived ? n.archived : !n.archived))
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  }, [state.notes, query, showArchived]);

  const activeNote = state.notes.find((n) => n.id === selectedId) || visibleNotes[0] || null;

  const createNote = () => {
    const created = addNote({
      title: 'Untitled Note',
      content: '',
      category: 'General',
      tags: [],
      pinned: false,
      archived: false,
      color: '#FBF5EA',
    });
    setSelectedId(created.id);
    setShowArchived(false);
  };

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      <PageHeroBanner
        eyebrow="Thoughts & Ideas · Autosaved"
        title="Notes"
        scriptLine="Capture fleeting sparks of inspiration."
        imageSrc="/images/events-poppy.jpg"
        accentColor="#C94F32"
        actions={
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowArchived((s) => !s)}
              className="px-4 py-2 rounded-full text-xs font-medium border border-[#292A24]/18 bg-[#FBF5EA]/95 shadow-sm"
            >
              {showArchived ? 'Active notes' : 'Archive'}
            </button>
            <button
              onClick={createNote}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm"
            >
              <Plus className="w-4 h-4" /> New Note
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[540px]">
        <aside className="lg:col-span-4 editorial-panel p-4 flex flex-col gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7E786B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notes..."
              className="w-full pl-8 pr-3 py-2 text-xs editorial-input"
            />
          </div>
          <div className="space-y-2 overflow-y-auto max-h-[480px] pr-1">
            {visibleNotes.length === 0 && (
              <div className="py-10 text-center">
                <p className="font-editorial text-lg text-[#5E594D]">No notes yet.</p>
                <p className="text-[11px] text-[#7E786B] mt-1">Capture your first thought or idea.</p>
              </div>
            )}
            {visibleNotes.map((n) => (
              <button
                key={n.id}
                onClick={() => setSelectedId(n.id)}
                className={cn(
                  'w-full text-left p-3.5 rounded-xl border transition-colors',
                  activeNote?.id === n.id
                    ? 'bg-[#EFE0C9] border-[#C94F32]/40'
                    : 'bg-[#FBF5EA] border-[#292A24]/10 hover:border-[#292A24]/25'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-editorial text-lg font-semibold truncate">{n.title}</p>
                  {n.pinned && <Pin className="w-3.5 h-3.5 text-[#C94F32] shrink-0 fill-[#C94F32]" />}
                </div>
                <p className="text-xs text-[#5E594D] line-clamp-2 mt-1">{n.content || 'Empty note...'}</p>
                <p className="text-[10px] text-[#7E786B] mt-2">{n.category} · Updated {n.updatedAt}</p>
              </button>
            ))}
          </div>
        </aside>

        <section className="lg:col-span-8 editorial-panel p-6 sm:p-8 flex flex-col gap-4">
          {activeNote ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#292A24]/10">
                <input
                  type="text"
                  value={activeNote.category}
                  onChange={(e) => updateNote(activeNote.id, { category: e.target.value })}
                  className="text-xs px-3 py-1 rounded-full bg-[#EFE0C9]/70 border border-[#292A24]/10 w-36 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateNote(activeNote.id, { pinned: !activeNote.pinned })}
                    className={cn('p-2 rounded-full border border-[#292A24]/12', activeNote.pinned && 'bg-[#C94F32]/15 text-[#C94F32]')}
                    title="Pin note"
                  >
                    <Pin className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => updateNote(activeNote.id, { archived: !activeNote.archived })}
                    className="p-2 rounded-full border border-[#292A24]/12 text-[#5E594D]"
                    title={activeNote.archived ? 'Restore' : 'Archive'}
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      deleteNote(activeNote.id);
                      setSelectedId(null);
                    }}
                    className="p-2 rounded-full border border-[#292A24]/12 text-[#7E786B] hover:text-[#D94B37]"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={activeNote.title}
                onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                className="font-editorial text-3xl font-bold bg-transparent focus:outline-none text-[#292A24]"
                placeholder="Note title..."
              />

              <textarea
                value={activeNote.content}
                onChange={(e) => updateNote(activeNote.id, { content: e.target.value })}
                rows={14}
                className="w-full flex-1 bg-transparent text-[15px] leading-[1.75] text-[#292A24] focus:outline-none resize-none"
                placeholder="Start typing — changes save automatically..."
              />
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-[#7E786B]">
              Select or create a note to begin writing.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

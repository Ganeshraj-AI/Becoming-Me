import React, { useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { Plus, Search, Trash2, Sparkles, BookOpen, Heart } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { JOURNAL_PROMPTS } from '../data/seed';
import { getTodayISO } from '../utils/format';
import type { JournalEntry, MoodType } from '../types';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

const MOOD_META: Record<MoodType, { label: string; score: number; color: string }> = {
  radiant: { label: 'Radiant', score: 5, color: '#E8B84C' },
  calm: { label: 'Calm', score: 4, color: '#54745A' },
  content: { label: 'Content', score: 4, color: '#668B9D' },
  reflective: { label: 'Reflective', score: 3, color: '#8E735B' },
  tired: { label: 'Tired', score: 2, color: '#9E9384' },
  stressed: { label: 'Stressed', score: 1, color: '#C94F32' },
};

export const JournalPage: React.FC = () => {
  const { state, addJournalEntry, updateJournalEntry, deleteJournalEntry, notify } = useApp();
  const [selectedId, setSelectedId] = useState<string | null>(state.journalEntries[0]?.id || null);
  const [query, setQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<'all' | MoodType>('all');

  const selectedEntry = state.journalEntries.find((j) => j.id === selectedId) || null;

  // Draft editor state synced to selectedEntry
  const [isWritingNew, setIsWritingNew] = useState(false);
  const [title, setTitle] = useState(selectedEntry?.title || '');
  const [mood, setMood] = useState<MoodType>(selectedEntry?.mood || 'calm');
  const [prompt, setPrompt] = useState(selectedEntry?.prompt || JOURNAL_PROMPTS[0]);
  const [content, setContent] = useState(selectedEntry?.content || '');
  const [gratitudeText, setGratitudeText] = useState((selectedEntry?.gratitude || []).join('\n'));
  const [date, setDate] = useState(selectedEntry?.date || getTodayISO());

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.journalEntries
      .filter((e) => {
        if (moodFilter !== 'all' && e.mood !== moodFilter) return false;
        if (q && !e.title.toLowerCase().includes(q) && !e.content.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.journalEntries, query, moodFilter]);

  const moodChartData = useMemo(
    () =>
      [...state.journalEntries]
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-10)
        .map((e) => ({ date: e.date.slice(5), score: MOOD_META[e.mood].score, mood: MOOD_META[e.mood].label })),
    [state.journalEntries]
  );

  const loadEntry = (entry: JournalEntry) => {
    setIsWritingNew(false);
    setSelectedId(entry.id);
    setTitle(entry.title);
    setMood(entry.mood);
    setPrompt(entry.prompt);
    setContent(entry.content);
    setGratitudeText(entry.gratitude.join('\n'));
    setDate(entry.date);
  };

  const startNew = () => {
    setIsWritingNew(true);
    setSelectedId(null);
    setTitle('');
    setMood('calm');
    setPrompt(JOURNAL_PROMPTS[Math.floor(Math.random() * JOURNAL_PROMPTS.length)]);
    setContent('');
    setGratitudeText('');
    setDate(getTodayISO());
  };

  const handleSave = () => {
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
        tags: [],
      });
      setIsWritingNew(false);
      setSelectedId(created.id);
    } else {
      updateJournalEntry(selectedId, {
        date,
        title: title.trim() || 'Untitled reflection',
        mood,
        gratitude,
        prompt,
        content: content.trim(),
      });
      notify('Journal entry updated');
    }
  };

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      <PageHeroBanner
        eyebrow="Slow Down & Reflect"
        title="Journal"
        scriptLine="Put quiet thoughts onto warm paper."
        imageSrc="/images/events-poppy.jpg"
        accentColor="#C94F32"
        actions={
          <button
            onClick={startNew}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#292A24] text-[#F8F0E2] text-sm font-medium hover:bg-[#C94F32] shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" /> New Entry
          </button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* History Sidebar */}
        <aside className="xl:col-span-4 space-y-4">
          <div className="editorial-panel p-4 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7E786B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search entries..."
                className="w-full pl-8 pr-3 py-2 text-xs editorial-input"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setMoodFilter('all')}
                className={cn('px-2.5 py-1 rounded-full text-[11px]', moodFilter === 'all' ? 'bg-[#292A24] text-white' : 'bg-[#EFE0C9] text-[#5E594D]')}
              >
                All
              </button>
              {(Object.keys(MOOD_META) as MoodType[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setMoodFilter(m)}
                  className={cn('px-2.5 py-1 rounded-full text-[11px] capitalize', moodFilter === m ? 'bg-[#292A24] text-white' : 'bg-[#EFE0C9] text-[#5E594D]')}
                >
                  {MOOD_META[m].label}
                </button>
              ))}
            </div>
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {filteredEntries.length === 0 && (
                <div className="py-10 text-center">
                  <p className="font-editorial text-lg text-[#5E594D]">Your story starts here.</p>
                  <p className="text-[11px] text-[#7E786B] mt-1">Write your first reflection on the right.</p>
                </div>
              )}
              {filteredEntries.map((entry) => (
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
                    <span>{entry.date}</span>
                    <span className="inline-flex items-center gap-1 capitalize">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: MOOD_META[entry.mood].color }} />
                      {MOOD_META[entry.mood].label}
                    </span>
                  </div>
                  <p className="font-editorial text-lg font-semibold leading-tight truncate">{entry.title}</p>
                  <p className="text-xs text-[#5E594D] line-clamp-2 mt-0.5">{entry.content}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Mood Trend Mini-Chart */}
          <div className="editorial-panel p-5">
            <h3 className="font-editorial text-xl font-semibold mb-3">Mood Trend</h3>
            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={moodChartData}>
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#7E786B' }} />
                  <YAxis domain={[1, 5]} hide />
                  <Tooltip
                    formatter={(val, _name, item) => [
                      (item?.payload as { mood?: string } | undefined)?.mood ?? val,
                      'Mood',
                    ]}
                    contentStyle={{ background: '#FBF5EA', border: '1px solid rgba(41,42,36,0.15)', borderRadius: 10, fontSize: 12 }}
                  />
                  <Line type="monotone" dataKey="score" stroke="#C94F32" strokeWidth={2.5} dot={{ r: 3.5, fill: '#C94F32' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </aside>

        {/* Calm Writing Space */}
        <section className="xl:col-span-8 editorial-panel p-6 sm:p-8 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#292A24]/10">
            <div className="flex items-center gap-3">
              <BookOpen className="w-4 h-4 text-[#C94F32]" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="text-xs bg-transparent border border-[#292A24]/15 rounded-full px-3 py-1"
              />
            </div>
            <div className="flex items-center gap-2">
              {selectedId && !isWritingNew && (
                <button
                  onClick={() => {
                    deleteJournalEntry(selectedId);
                    startNew();
                  }}
                  className="p-2 rounded-full text-[#7E786B] hover:text-[#D94B37]"
                  title="Delete entry"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={handleSave}
                className="px-5 py-2 rounded-full bg-[#C94F32] text-[#FBF5EA] text-xs font-medium hover:bg-[#AE4127]"
              >
                Save Entry
              </button>
            </div>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title your day..."
            className="font-editorial text-3xl sm:text-4xl font-semibold bg-transparent text-[#292A24] placeholder:text-[#7E786B]/60 focus:outline-none"
          />

          {/* Mood selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#7E786B] mr-1">Feeling:</span>
            {(Object.keys(MOOD_META) as MoodType[]).map((m) => (
              <button
                key={m}
                onClick={() => setMood(m)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs border transition-colors inline-flex items-center gap-1.5',
                  mood === m ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]' : 'border-[#292A24]/15 hover:bg-[#EFE0C9]/60'
                )}
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: MOOD_META[m].color }} />
                {MOOD_META[m].label}
              </button>
            ))}
          </div>

          {/* Reflection Prompt */}
          <div className="p-4 rounded-2xl bg-[#EFE0C9]/55 border border-[#292A24]/10 flex items-start justify-between gap-3">
            <div>
              <p className="text-[10.5px] uppercase tracking-wider text-[#C94F32] font-semibold flex items-center gap-1.5 mb-1">
                <Sparkles className="w-3 h-3" /> Reflection Prompt
              </p>
              <p className="font-cormorant italic text-xl text-[#292A24]">{prompt}</p>
            </div>
            <button
              onClick={() => setPrompt(JOURNAL_PROMPTS[(JOURNAL_PROMPTS.indexOf(prompt) + 1) % JOURNAL_PROMPTS.length])}
              className="text-[11px] text-[#5E594D] hover:text-[#C94F32] shrink-0 underline"
            >
              Shuffle
            </button>
          </div>

          {/* Free writing area */}
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={9}
            placeholder="Write freely. No rules, no audience, just honesty..."
            className="w-full bg-transparent text-[15.5px] leading-[1.8] text-[#292A24] placeholder:text-[#7E786B]/55 focus:outline-none resize-y"
          />

          {/* Gratitude lines */}
          <div className="pt-4 border-t border-[#292A24]/10">
            <label className="flex items-center gap-1.5 text-xs font-medium text-[#5E594D] mb-2">
              <Heart className="w-3.5 h-3.5 text-[#C94F32]" /> Gratitude (one per line)
            </label>
            <textarea
              value={gratitudeText}
              onChange={(e) => setGratitudeText(e.target.value)}
              rows={3}
              placeholder="Warm sunlight on the desk&#10;A good cup of coffee..."
              className="w-full px-3.5 py-2.5 text-sm editorial-input resize-none"
            />
          </div>
        </section>
      </div>
    </div>
  );
};

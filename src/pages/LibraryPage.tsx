import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, BookOpen, Star, Trash2, Quote } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { Book, BookStatus } from '../types';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

const COVER_COLORS = ['#668B9D', '#54745A', '#C94F32', '#E8B84C', '#3C5541', '#8E5A6A', '#4A6E80'];

export const LibraryPage: React.FC = () => {
  const { state, stats, addBook, updateBook, deleteBook, logReadingSession, addBookHighlight } = useApp();
  const [filter, setFilter] = useState<'all' | BookStatus>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [confirmDeleteBook, setConfirmDeleteBook] = useState<Book | null>(null);
  const [annualTarget, setAnnualTarget] = useState(12);

  // Add book form
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [totalPages, setTotalPages] = useState('240');
  const [genre, setGenre] = useState('Fiction');
  const [status, setStatus] = useState<BookStatus>('reading');
  const [coverColor, setCoverColor] = useState('#668B9D');

  // Session & highlight state
  const [pagesInput, setPagesInput] = useState('20');
  const [highlightText, setHighlightText] = useState('');
  const [highlightPage, setHighlightPage] = useState('');

  const activeBook: Book | undefined = state.books.find((b) => b.id === activeBookId);

  const currentlyReading = useMemo(() => state.books.filter((b) => b.status === 'reading'), [state.books]);
  const completedBooks = useMemo(() => state.books.filter((b) => b.status === 'completed'), [state.books]);
  const wantToRead = useMemo(() => state.books.filter((b) => b.status === 'want_to_read'), [state.books]);
  const visibleBooks = useMemo(
    () => state.books.filter((b) => filter === 'all' || b.status === filter),
    [state.books, filter]
  );

  const year = new Date().getFullYear();
  const annualPct = Math.min(100, Math.round((completedBooks.length / Math.max(1, annualTarget)) * 100));
  const ringR = 26;
  const ringC = 2 * Math.PI * ringR;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !author.trim()) return;
    const pages = Math.max(1, parseInt(totalPages, 10) || 200);
    addBook({
      title: title.trim(),
      author: author.trim(),
      totalPages: pages,
      currentPage: status === 'completed' ? pages : 0,
      status,
      genre,
      coverColor,
    });
    setTitle('');
    setAuthor('');
    setAddOpen(false);
  };

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      <PageHeroBanner
        eyebrow="Personal Reading Shelf"
        title="Library"
        scriptLine="Ideas worth keeping close."
        imageSrc="/images/hero-lemons.jpg"
        accentColor="#668B9D"
        actions={
          <button
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Book
          </button>
        }
      >
        <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/14">
          {completedBooks.length} finished this year
        </span>
        <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/14">
          {stats.pagesReadTotal} pages read
        </span>
      </PageHeroBanner>

      {/* =====================================================================
          SIGNATURE WOODEN BOOKSHELF (Matching Reference Composition)
      ====================================================================== */}
      <section className="rounded-[28px] overflow-hidden border border-[#3E2717]/40 shadow-[0_18px_40px_rgba(62,39,23,0.22)] bg-gradient-to-b from-[#6B4429] via-[#593720] to-[#4A2D1A] p-6 sm:p-8 text-[#F8F0E2] space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2 className="font-editorial text-3xl font-semibold tracking-tight text-[#FBF5EA]">
              Library
            </h2>
            <span className="text-xs text-[#EAD7BC]/80">
              {completedBooks.length} finished in {year}
            </span>
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/15 flex items-center justify-center transition-colors"
            title="Add book to shelf"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* TOP SHELF — Face-Out Currently Reading + Want to Read Spines + Potted Plant */}
        <div>
          <div className="flex flex-wrap items-end justify-between gap-6 px-2 min-h-[156px]">
            <div className="flex flex-wrap items-end gap-6">
              {currentlyReading.length === 0 ? (
                <div className="pb-4 text-sm text-[#EAD7BC]/75 italic">
                  Add a book you're currently reading to display its cover here.
                </div>
              ) : (
                currentlyReading.slice(0, 3).map((book) => (
                  <button
                    key={book.id}
                    onClick={() => setActiveBookId(book.id)}
                    className="group flex items-end gap-3.5 text-left"
                  >
                    <motion.div
                      whileHover={{ y: -6, rotate: -1 }}
                      className="relative w-[96px] h-[138px] rounded-[6px] shadow-[6px_8px_18px_rgba(0,0,0,0.38)] p-3 flex flex-col justify-between border-l-[5px] border-black/20 overflow-hidden"
                      style={{ backgroundColor: book.coverColor }}
                    >
                      {/* Red bookmark ribbon */}
                      <span className="absolute top-0 right-2.5 w-2 h-6 bg-[#C94F32] rounded-b-sm shadow-sm" />
                      <p className="font-editorial text-[12px] font-bold leading-tight text-[#FBF5EA] line-clamp-3 pr-2">
                        {book.title}
                      </p>
                      <div className="space-y-1">
                        <p className="text-[9px] text-white/75 truncate">{book.author}</p>
                        <div className="h-1 rounded-full bg-white/25 overflow-hidden">
                          <div
                            className="h-full bg-[#F8E1A6] rounded-full"
                            style={{ width: `${Math.min(100, Math.round((book.currentPage / Math.max(1, book.totalPages)) * 100))}%` }}
                          />
                        </div>
                      </div>
                    </motion.div>
                    <div className="pb-2 max-w-[130px] hidden sm:block">
                      <p className="font-editorial text-sm font-semibold text-[#FBF5EA] line-clamp-2 leading-tight group-hover:text-[#F3DFB4]">
                        {book.title}
                      </p>
                      <p className="text-[11px] text-[#EAD7BC]/75 mt-1 tabular-nums">
                        Page {book.currentPage} of {book.totalPages}
                      </p>
                    </div>
                  </button>
                ))
              )}

              {/* Want to read vertical spines */}
              {wantToRead.length > 0 && (
                <div className="flex items-end gap-1.5 pl-2">
                  {wantToRead.slice(0, 6).map((b, idx) => (
                    <motion.button
                      key={b.id}
                      whileHover={{ y: -8 }}
                      onClick={() => setActiveBookId(b.id)}
                      style={{
                        backgroundColor: b.coverColor,
                        height: `${112 + (idx % 3) * 14}px`,
                      }}
                      title={`${b.title} — Want to read`}
                      className="w-7 rounded-t-[4px] rounded-b-[2px] shadow-[2px_4px_10px_rgba(0,0,0,0.3)] border-t border-white/25 flex items-center justify-center overflow-hidden"
                    >
                      <span
                        className="text-[9px] font-medium text-[#FBF5EA] tracking-wide whitespace-nowrap"
                        style={{ writingMode: 'vertical-rl' }}
                      >
                        {b.title.slice(0, 18)}
                      </span>
                    </motion.button>
                  ))}
                </div>
              )}
            </div>

            {/* Decorative Potted Sage Plant */}
            <svg viewBox="0 0 64 76" className="w-14 h-16 shrink-0 hidden sm:block">
              <path d="M32 48 Q20 30, 14 18 Q28 24, 32 44" fill="#6D9470" />
              <path d="M32 48 Q44 26, 52 14 Q42 28, 34 46" fill="#4E7352" />
              <path d="M32 46 Q28 22, 32 6 Q36 22, 34 46" fill="#7EA680" />
              <path d="M18 48 L46 48 L42 74 L22 74 Z" fill="#F2E6D3" />
              <rect x="15" y="45" width="34" height="6" rx="2" fill="#E6D6BC" />
            </svg>
          </div>
          {/* Wooden Shelf Plank */}
          <div className="h-3.5 rounded-full bg-gradient-to-b from-[#9E704D] via-[#805536] to-[#52331D] shadow-[0_6px_14px_rgba(0,0,0,0.35)]" />
        </div>

        {/* BOTTOM SHELF — Completed Spines + Framed Annual Challenge + Flickering Candle */}
        <div>
          <div className="flex flex-wrap items-end justify-between gap-6 px-2 min-h-[144px]">
            <div className="flex items-end gap-1.5 flex-wrap">
              {completedBooks.length === 0 ? (
                <p className="pb-4 text-xs text-[#EAD7BC]/70 italic">
                  Finished books will line up here with gold-foil spines.
                </p>
              ) : (
                completedBooks.map((b, idx) => (
                  <motion.button
                    key={b.id}
                    whileHover={{ y: -8 }}
                    onClick={() => setActiveBookId(b.id)}
                    style={{
                      backgroundColor: b.coverColor,
                      height: `${108 + (idx % 4) * 10}px`,
                    }}
                    className="w-8 rounded-t-[4px] rounded-b-[2px] shadow-[2px_4px_10px_rgba(0,0,0,0.35)] border-t-2 border-white/25 flex items-center justify-center overflow-hidden"
                    title={`${b.title} by ${b.author}`}
                  >
                    <span
                      className="text-[9.5px] font-medium text-[#FBF5EA] tracking-wide whitespace-nowrap"
                      style={{ writingMode: 'vertical-rl' }}
                    >
                      {b.title.slice(0, 20)}
                    </span>
                  </motion.button>
                ))
              )}
            </div>

            <div className="flex items-end gap-5">
              {/* Framed Annual Reading Goal Ring */}
              <div className="w-[82px] h-[94px] rounded-[6px] bg-[#F8F0E2] border-[4px] border-[#EAD7BC] shadow-[0_6px_14px_rgba(0,0,0,0.35)] flex flex-col items-center justify-center p-1">
                <div className="relative w-14 h-14">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
                    <circle cx="32" cy="32" r={ringR} fill="none" stroke="#E5D5BC" strokeWidth="4.5" />
                    <circle
                      cx="32"
                      cy="32"
                      r={ringR}
                      fill="none"
                      stroke="#C94F32"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeDasharray={ringC}
                      strokeDashoffset={ringC - (annualPct / 100) * ringC}
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center font-editorial text-lg font-bold text-[#292A24]">
                    {completedBooks.length}
                  </span>
                </div>
                <span className="text-[8.5px] font-medium text-[#5E594D] -mt-0.5">
                  of {annualTarget} in {year}
                </span>
              </div>

              {/* Warm Flickering Pillar Candle */}
              <div className="flex flex-col items-center pb-0.5 hidden sm:flex">
                <motion.div
                  animate={{ scale: [1, 1.14, 0.96, 1.08, 1], opacity: [0.85, 1, 0.8, 0.95, 0.85] }}
                  transition={{ duration: 2.2, repeat: Infinity }}
                  className="w-3.5 h-5 rounded-full bg-gradient-to-t from-[#E8B84C] via-[#F9DC7E] to-white shadow-[0_0_18px_rgba(248,210,100,0.85)] -mb-1"
                />
                <div className="w-6 h-12 rounded-t-[3px] rounded-b-[4px] bg-gradient-to-b from-[#FBF5EA] via-[#FBF5EA] to-[#C94F32] shadow-md" />
              </div>
            </div>
          </div>
          {/* Wooden Shelf Plank */}
          <div className="h-3.5 rounded-full bg-gradient-to-b from-[#9E704D] via-[#805536] to-[#52331D] shadow-[0_6px_14px_rgba(0,0,0,0.35)]" />
        </div>
      </section>

      {/* Filter & Annual Goal Control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {([
            ['all', 'All Books'],
            ['reading', 'Currently Reading'],
            ['want_to_read', 'Want to Read'],
            ['completed', 'Completed'],
          ] as ['all' | BookStatus, string][]).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={cn(
                'px-4 py-1.5 rounded-full text-xs font-medium border transition-colors',
                filter === key ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]' : 'bg-[#FBF5EA] border-[#292A24]/14 text-[#5E594D]'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="text-xs text-[#5E594D] inline-flex items-center gap-2">
          Annual goal:
          <input
            type="number"
            min="1"
            max="200"
            value={annualTarget}
            onChange={(e) => setAnnualTarget(Math.max(1, Number(e.target.value) || 12))}
            className="w-16 px-2.5 py-1 text-xs rounded-full editorial-input text-center"
          />
          books
        </label>
      </div>

      {/* Detailed Book Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {visibleBooks.length === 0 ? (
          <div className="md:col-span-2 xl:col-span-3 editorial-panel py-14 text-center space-y-2">
            <BookOpen className="w-8 h-8 text-[#668B9D]/65 mx-auto" />
            <p className="font-editorial text-2xl text-[#292A24]">Your bookshelf is waiting.</p>
            <p className="text-xs text-[#7E786B]">Add a book you are reading or dreaming of reading next.</p>
          </div>
        ) : (
          visibleBooks.map((book) => {
            const pct = Math.min(100, Math.round((book.currentPage / Math.max(1, book.totalPages)) * 100));
            return (
              <div
                key={book.id}
                onClick={() => setActiveBookId(book.id)}
                className="editorial-panel p-5 flex gap-4 cursor-pointer hover:border-[#C94F32]/45 transition-all"
              >
                <div
                  className="w-20 h-28 rounded-lg shrink-0 flex flex-col justify-between p-2.5 text-[#FBF5EA] shadow-md border-l-4 border-black/15"
                  style={{ backgroundColor: book.coverColor }}
                >
                  <span className="text-[9px] uppercase tracking-wider opacity-80">{book.genre}</span>
                  <p className="font-editorial text-xs font-semibold leading-tight line-clamp-3">{book.title}</p>
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <h3 className="font-editorial text-xl font-semibold leading-tight truncate">{book.title}</h3>
                    <p className="text-xs text-[#5E594D] mt-0.5">{book.author}</p>
                    {book.rating && (
                      <div className="flex gap-0.5 mt-1.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={cn('w-3 h-3', i < (book.rating || 0) ? 'text-[#E8B84C] fill-[#E8B84C]' : 'text-[#292A24]/15')}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-[#7E786B] mb-1">
                      <span>{book.currentPage} / {book.totalPages} pages</span>
                      <span className="font-medium text-[#292A24]">{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EAD7BC] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700 ease-out"
                        style={{ width: `${pct}%`, backgroundColor: book.coverColor }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Book Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Book to Library">
        <form onSubmit={handleAdd} className="space-y-4">
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Book title" className="w-full px-3.5 py-2.5 text-sm editorial-input" required />
          <input type="text" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Author" className="w-full px-3.5 py-2.5 text-sm editorial-input" required />
          <div className="grid grid-cols-3 gap-3">
            <input type="number" min="1" value={totalPages} onChange={(e) => setTotalPages(e.target.value)} placeholder="Pages" className="w-full px-3 py-2 text-sm editorial-input" />
            <input type="text" value={genre} onChange={(e) => setGenre(e.target.value)} placeholder="Genre" className="w-full px-3 py-2 text-sm editorial-input" />
            <select value={status} onChange={(e) => setStatus(e.target.value as BookStatus)} className="w-full px-3 py-2 text-sm editorial-input">
              <option value="reading">Reading</option>
              <option value="want_to_read">Want to Read</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div className="flex gap-2">
            {COVER_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCoverColor(c)}
                className={cn('w-7 h-7 rounded-full border-2', coverColor === c ? 'border-[#292A24]' : 'border-transparent')}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white">Add book</button>
          </div>
        </form>
      </Modal>

      {/* Book Detail Modal */}
      <Modal
        open={Boolean(activeBook)}
        onClose={() => setActiveBookId(null)}
        title={activeBook?.title || ''}
        subtitle={activeBook ? `${activeBook.author} · ${activeBook.genre}` : ''}
        maxWidthClass="max-w-xl"
      >
        {activeBook && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <select
                value={activeBook.status}
                onChange={(e) => updateBook(activeBook.id, { status: e.target.value as BookStatus })}
                className="text-xs px-3 py-1.5 rounded-full editorial-input"
              >
                <option value="want_to_read">Want to Read</option>
                <option value="reading">Currently Reading</option>
                <option value="completed">Completed</option>
              </select>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((r) => (
                  <button key={r} onClick={() => updateBook(activeBook.id, { rating: r })} className="p-0.5">
                    <Star className={cn('w-4 h-4', r <= (activeBook.rating || 0) ? 'text-[#E8B84C] fill-[#E8B84C]' : 'text-[#292A24]/20')} />
                  </button>
                ))}
              </div>
              <button
                onClick={() => setConfirmDeleteBook(activeBook)}
                className="text-xs text-[#D94B37] inline-flex items-center gap-1 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#EFE0C9]/55 border border-[#292A24]/10 flex flex-wrap items-center gap-3">
              <BookOpen className="w-4 h-4 text-[#54745A]" />
              <span className="text-xs font-medium flex-1">Log reading progress ({activeBook.currentPage}/{activeBook.totalPages})</span>
              <input type="number" min="1" value={pagesInput} onChange={(e) => setPagesInput(e.target.value)} className="w-20 px-2.5 py-1 text-xs editorial-input" />
              <button
                onClick={() => logReadingSession(activeBook.id, Math.max(1, parseInt(pagesInput, 10) || 10))}
                className="px-3.5 py-1.5 rounded-full bg-[#3C5541] text-white text-xs font-medium"
              >
                + Log pages
              </button>
            </div>

            <div className="space-y-3">
              <h4 className="font-editorial text-xl font-semibold flex items-center gap-1.5">
                <Quote className="w-4 h-4 text-[#C94F32]" /> Highlights & Notes
              </h4>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={highlightText}
                  onChange={(e) => setHighlightText(e.target.value)}
                  placeholder="Save a favorite passage..."
                  className="flex-1 px-3 py-2 text-xs editorial-input"
                />
                <input
                  type="number"
                  value={highlightPage}
                  onChange={(e) => setHighlightPage(e.target.value)}
                  placeholder="p."
                  className="w-16 px-2.5 py-2 text-xs editorial-input"
                />
                <button
                  onClick={() => {
                    if (!highlightText.trim()) return;
                    addBookHighlight(activeBook.id, highlightText.trim(), highlightPage ? Number(highlightPage) : undefined);
                    setHighlightText('');
                    setHighlightPage('');
                  }}
                  className="px-3.5 py-2 rounded-full bg-[#292A24] text-[#F8F0E2] text-xs"
                >
                  Save
                </button>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {activeBook.highlights.map((h) => (
                  <blockquote key={h.id} className="p-3 rounded-xl bg-[#FBF5EA] border-l-2 border-[#C94F32] text-xs italic text-[#292A24]">
                    "{h.text}" {h.page && <span className="not-italic text-[#7E786B]">— p. {h.page}</span>}
                  </blockquote>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteBook)}
        title="Remove book?"
        message={confirmDeleteBook ? `Remove "${confirmDeleteBook.title}" and all its highlights?` : ''}
        confirmLabel="Remove"
        onConfirm={() => {
          if (confirmDeleteBook) {
            deleteBook(confirmDeleteBook.id);
            setActiveBookId(null);
          }
        }}
        onCancel={() => setConfirmDeleteBook(null)}
      />
    </div>
  );
};

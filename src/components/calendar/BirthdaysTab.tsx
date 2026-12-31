import React, { useMemo, useState } from 'react';
import { Cake, Plus, Trash2 } from 'lucide-react';
import { getBirthdayInfo, getMaxDayForMonth, type BirthdayEntry } from '../../utils/calendarLayers';
import { cn } from '../../utils/cn';
import { ConfirmDialog } from '../ui/ConfirmDialog';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

interface BirthdaysTabProps {
  birthdays: BirthdayEntry[];
  onAddBirthday: (entry: Omit<BirthdayEntry, 'id'>) => void;
  onDeleteBirthday: (id: string) => void;
}

export const BirthdaysTab: React.FC<BirthdaysTabProps> = ({
  birthdays,
  onAddBirthday,
  onDeleteBirthday,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [day, setDay] = useState(new Date().getDate());
  const [birthYear, setBirthYear] = useState('');
  const [pendingDelete, setPendingDelete] = useState<BirthdayEntry | null>(null);
  const maxDay = getMaxDayForMonth(month);

  const sortedBirthdays = useMemo(() => {
    const today = new Date();
    return birthdays
      .map((entry) => ({ entry, info: getBirthdayInfo(entry, today) }))
      .sort((a, b) => a.info.daysUntil - b.info.daysUntil);
  }, [birthdays]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const yr = birthYear.trim() ? parseInt(birthYear.trim(), 10) : undefined;
    const validYear = yr && yr >= 1900 && yr <= new Date().getFullYear() ? yr : undefined;
    const safeMonth = Math.min(12, Math.max(1, month));
    const safeDay = Math.min(getMaxDayForMonth(safeMonth), Math.max(1, day));
    onAddBirthday({
      name: name.trim(),
      month: safeMonth,
      day: safeDay,
      birthYear: validYear,
    });
    setName('');
    setBirthYear('');
    setFormOpen(false);
  };

  return (
    <div className="editorial-panel p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-editorial text-2xl font-semibold text-[#292A24]">
            Birthdays<span className="text-[#C94F32]">.</span>
          </h3>
          <p className="font-script text-[19px] text-[#5E594D] leading-snug mt-0.5">
            Never miss the people who matter most.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen((o) => !o)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#C89332] px-4 py-2 text-xs font-medium text-white hover:bg-[#B28129] transition-colors"
        >
          <Plus className="h-3.5 w-3.5" /> Add Birthday
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#C89332]/25 bg-[#F7EEDB]/45 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#5E594D] mb-1">Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Chets"
                className="w-full px-3 py-2 text-xs editorial-input"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#5E594D] mb-1">Month</label>
              <select
                value={month}
                onChange={(e) => {
                  const nextMonth = Number(e.target.value);
                  setMonth(nextMonth);
                  setDay((d) => Math.min(d, getMaxDayForMonth(nextMonth)));
                }}
                className="w-full px-2.5 py-2 text-xs editorial-input"
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-[#5E594D] mb-1">Day</label>
                <input
                  type="number"
                  min={1}
                  max={maxDay}
                  value={day}
                  onChange={(e) => setDay(Math.min(maxDay, Math.max(1, Number(e.target.value) || 1)))}
                  className="w-full px-2.5 py-2 text-xs editorial-input"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#5E594D] mb-1">Year (opt.)</label>
                <input
                  type="number"
                  min={1900}
                  max={new Date().getFullYear()}
                  value={birthYear}
                  onChange={(e) => setBirthYear(e.target.value)}
                  placeholder="2005"
                  className="w-full px-2.5 py-2 text-xs editorial-input"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-full px-3.5 py-1.5 text-xs text-[#5E594D] hover:text-[#292A24]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#C89332] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#B28129]"
            >
              Save Birthday
            </button>
          </div>
        </form>
      )}

      {sortedBirthdays.length === 0 ? (
        <div className="py-12 text-center rounded-2xl border border-dashed border-[#292A24]/14 bg-[#FBF5EA]/50">
          <Cake className="h-7 w-7 text-[#C89332]/70 mx-auto mb-2" />
          <p className="font-script text-[21px] text-[#5E594D]">No birthdays saved yet — enjoy the quiet.</p>
          <p className="text-xs text-[#7E786B] mt-1">
            Add people you love to see annual reminders and countdowns here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#292A24]/8">
          {sortedBirthdays.map(({ entry, info }) => (
            <div
              key={entry.id}
              className="py-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={cn(
                    'w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 border',
                    info.isToday
                      ? 'bg-[#C89332] text-white border-[#C89332]'
                      : 'bg-[#F7EEDB] text-[#8E651C] border-[#C89332]/25'
                  )}
                >
                  <span className="text-[9px] uppercase leading-none opacity-85">
                    {MONTHS[entry.month - 1].slice(0, 3)}
                  </span>
                  <span className="font-editorial text-base font-bold leading-none mt-0.5">
                    {entry.day}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#292A24] truncate">{info.summaryText}</p>
                  <p className="text-[11px] text-[#7E786B]">
                    {info.dateLabel} · Repeats yearly
                    {entry.birthYear ? ` · Born ${entry.birthYear}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingDelete(entry)}
                className="p-2 rounded-full text-[#7E786B] hover:text-[#D94B37] hover:bg-[#D94B37]/8 transition-colors"
                aria-label={`Remove ${entry.name}'s birthday`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete birthday?"
        message={pendingDelete ? `Remove ${pendingDelete.name}'s birthday reminder?` : ''}
        onConfirm={() => {
          if (pendingDelete) onDeleteBirthday(pendingDelete.id);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};

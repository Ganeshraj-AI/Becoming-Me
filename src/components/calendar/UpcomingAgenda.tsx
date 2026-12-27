import React, { useMemo } from 'react';
import { addDays, format, isSameDay, parseISO } from 'date-fns';
import { Cake, CheckSquare } from 'lucide-react';
import type { CalendarEvent, Task } from '../../types';
import { formatTime12h, getTodayISO, toISODate } from '../../utils/format';
import { getBirthdayInfo, type BirthdayEntry } from '../../utils/calendarLayers';

type AgendaItem =
  | {
      kind: 'event';
      id: string;
      dateISO: string;
      sortKey: string;
      title: string;
      subtitle: string;
      color: string;
      event: CalendarEvent;
    }
  | {
      kind: 'task';
      id: string;
      dateISO: string;
      sortKey: string;
      title: string;
      subtitle: string;
      color: string;
      task: Task;
    }
  | {
      kind: 'birthday';
      id: string;
      dateISO: string;
      sortKey: string;
      title: string;
      subtitle: string;
      color: string;
      birthday: BirthdayEntry;
    };

function getDateGroupLabel(dateISO: string, today: Date): string {
  try {
    const d = parseISO(dateISO);
    if (isSameDay(d, today)) return 'Today';
    if (isSameDay(d, addDays(today, 1))) return 'Tomorrow';
    return format(d, 'EEE, MMM d');
  } catch {
    return dateISO;
  }
}

interface UpcomingAgendaProps {
  events: CalendarEvent[];
  tasks: Task[];
  birthdays: BirthdayEntry[];
  onSelectEvent: (ev: CalendarEvent) => void;
  onDoubleClickEvent: (ev: CalendarEvent) => void;
  onSelectTask: (task: Task) => void;
  onSelectBirthday: (birthday: BirthdayEntry) => void;
}

export const UpcomingAgenda: React.FC<UpcomingAgendaProps> = ({
  events,
  tasks,
  birthdays,
  onSelectEvent,
  onDoubleClickEvent,
  onSelectTask,
  onSelectBirthday,
}) => {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const todayISO = getTodayISO();
  const endWindowISO = toISODate(addDays(today, 14));

  const groupedItems = useMemo(() => {
    const items: AgendaItem[] = [];

    // 1. Regular calendar events (today..+14 days)
    events.forEach((ev) => {
      if (ev.date < todayISO || ev.date > endWindowISO) return;
      items.push({
        kind: 'event',
        id: `ev-${ev.id}`,
        dateISO: ev.date,
        sortKey: `${ev.date}-${ev.allDay ? '00:00' : ev.startTime}-1`,
        title: ev.title,
        subtitle: ev.allDay ? 'All day' : `${formatTime12h(ev.startTime)} – ${formatTime12h(ev.endTime)}`,
        color: ev.color || '#C94F32',
        event: ev,
      });
    });

    // 2. Incomplete tasks with due dates (today..+14 days)
    tasks.forEach((task) => {
      if (task.completed || !task.dueDate) return;
      if (task.dueDate < todayISO || task.dueDate > endWindowISO) return;
      items.push({
        kind: 'task',
        id: `task-${task.id}`,
        dateISO: task.dueDate,
        sortKey: `${task.dueDate}-00:01-2`,
        title: task.title,
        subtitle: `Task · ${task.priority} priority`,
        color: '#5C7B8E',
        task,
      });
    });

    // 3. Birthdays occurring strictly within next 14 days
    birthdays.forEach((b) => {
      const info = getBirthdayInfo(b, today);
      if (info.daysUntil < 0 || info.daysUntil > 14) return;
      const dateISO = toISODate(info.nextDate);
      const detail =
        info.turningAge !== null
          ? info.isToday
            ? `Turning ${info.turningAge} · Today!`
            : `Turning ${info.turningAge} (${info.countdownLabel})`
          : info.isToday
          ? 'Birthday Today!'
          : `Birthday ${info.countdownLabel}`;
      items.push({
        kind: 'birthday',
        id: `bday-${b.id}`,
        dateISO,
        sortKey: `${dateISO}-00:00-0`,
        title: b.name,
        subtitle: detail,
        color: '#C89332',
        birthday: b,
      });
    });

    items.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

    const groups: { dateISO: string; label: string; items: AgendaItem[] }[] = [];
    items.forEach((item) => {
      const existing = groups[groups.length - 1];
      if (existing && existing.dateISO === item.dateISO) {
        existing.items.push(item);
      } else {
        groups.push({
          dateISO: item.dateISO,
          label: getDateGroupLabel(item.dateISO, today),
          items: [item],
        });
      }
    });

    return groups;
  }, [events, tasks, birthdays, today, todayISO, endWindowISO]);

  return (
    <aside className="xl:col-span-3 editorial-panel p-5 h-fit space-y-4">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-editorial text-2xl font-semibold text-[#292A24]">
            Upcoming<span className="text-[#C94F32]">.</span>
          </h3>
          <span className="text-[10.5px] text-[#7E786B]">Next 14 days</span>
        </div>
        <p className="font-script text-[18px] text-[#5E594D] leading-snug mt-0.5">
          What’s quietly ahead.
        </p>
      </div>

      {groupedItems.length === 0 ? (
        <div className="py-8 text-center rounded-2xl border border-dashed border-[#292A24]/14 bg-[#FBF5EA]/45 px-3">
          <p className="font-script text-[18px] text-[#7E786B]">
            Nothing coming up — enjoy the quiet.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedItems.map((group) => (
            <div key={group.dateISO} className="space-y-1.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#7E786B] px-1">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const p = parseISO(item.dateISO);
                  const handleClick = () => {
                    if (item.kind === 'event') onSelectEvent(item.event);
                    else if (item.kind === 'task') onSelectTask(item.task);
                    else onSelectBirthday(item.birthday);
                  };
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={handleClick}
                      onDoubleClick={() => {
                        if (item.kind === 'event') onDoubleClickEvent(item.event);
                      }}
                      className="w-full text-left flex items-center gap-3 p-2 rounded-xl hover:bg-[#EAD7BC]/40 transition-colors"
                    >
                      <div
                        className="w-10 h-10 rounded-xl flex flex-col items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: item.color }}
                      >
                        <span className="text-[9px] uppercase leading-none opacity-85">
                          {format(p, 'MMM')}
                        </span>
                        <span className="font-editorial text-base font-bold leading-none mt-0.5">
                          {format(p, 'd')}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#292A24] truncate inline-flex items-center gap-1.5 max-w-full">
                          {item.kind === 'birthday' && (
                            <Cake className="w-3.5 h-3.5 text-[#C89332] shrink-0" />
                          )}
                          {item.kind === 'task' && (
                            <CheckSquare className="w-3 h-3 text-[#5C7B8E] shrink-0" />
                          )}
                          <span className="truncate">{item.title}</span>
                        </p>
                        <p className="text-[11px] text-[#7E786B] tabular-nums truncate">
                          {item.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
};

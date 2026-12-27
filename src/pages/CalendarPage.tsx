import React, { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Clock, MapPin, Trash2, Calendar as CalIcon, Repeat, RefreshCw, Cake } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatTime12h, getTodayISO, toISODate, uid } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import type { CalendarEvent, EventCategory, RecurrenceType } from '../types';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';
import { computeCycleSummary } from '../utils/cycle';
import {
  LAYER_BY_ID,
  LIFE_RHYTHM_LAYERS,
  birthdayOccursOnDate,
  getBirthdayInfo,
  loadActiveLayers,
  loadBirthdays,
  loadEventLayerMap,
  loadGoogleCalendarConnected,
  resolveEventLayer,
  saveActiveLayers,
  saveBirthdays,
  saveEventLayerMap,
  saveGoogleCalendarConnected,
  type BirthdayEntry,
  type LifeRhythmLayerId,
  type ParsedIcsEvent,
} from '../utils/calendarLayers';
import { SyncImportModal } from '../components/calendar/SyncImportModal';
import { BirthdaysTab } from '../components/calendar/BirthdaysTab';

const CATEGORY_COLORS: Record<EventCategory, string> = {
  Routine: '#C94F32',
  Work: '#C94F32',
  Personal: '#5C7B8E',
  Health: '#54745A',
  Social: '#C89332',
  Learning: '#C94F32',
  Travel: '#C89332',
};

export const CalendarPage: React.FC = () => {
  const { state, addEvent, updateEvent, deleteEvent, notify } = useApp();
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day' | 'birthdays'>('month');
  const [cursorDate, setCursorDate] = useState<Date>(new Date());
  const [draggingEventId, setDraggingEventId] = useState<string | null>(null);

  // Life Rhythm layers & external sync state (persisted locally)
  const [activeLayers, setActiveLayers] = useState<Record<LifeRhythmLayerId, boolean>>(() => loadActiveLayers());
  const [eventLayerMap, setEventLayerMap] = useState<Record<string, LifeRhythmLayerId>>(() => loadEventLayerMap());
  const [birthdays, setBirthdays] = useState<BirthdayEntry[]>(() => loadBirthdays());
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [googleConnected, setGoogleConnected] = useState<boolean>(() => loadGoogleCalendarConnected());

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [allDay, setAllDay] = useState(false);
  const [layerId, setLayerId] = useState<LifeRhythmLayerId>('focus');
  const [category, setCategory] = useState<EventCategory>('Work');
  const [color, setColor] = useState('#C94F32');
  const [recurrence, setRecurrence] = useState<RecurrenceType>('none');
  const [reminderMinutes, setReminderMinutes] = useState<number>(15);
  const [location, setLocation] = useState('');

  const weekStartsOn = state.profile.weekStart === 'sunday' ? 0 : 1;

  const cycleSummary = useMemo(
    () =>
      state.cycleSettings.enabled
        ? computeCycleSummary(state.periodLogs, state.cycleSettings, getTodayISO())
        : null,
    [state.cycleSettings, state.periodLogs]
  );

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursorDate), { weekStartsOn });
    const end = endOfWeek(endOfMonth(cursorDate), { weekStartsOn });
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [cursorDate, weekStartsOn]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursorDate, { weekStartsOn });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [cursorDate, weekStartsOn]);

  const toggleLayer = (id: LifeRhythmLayerId) => {
    setActiveLayers((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      saveActiveLayers(next);
      return next;
    });
  };

  const assignEventLayer = (eventId: string, nextLayer: LifeRhythmLayerId) => {
    setEventLayerMap((prev) => {
      const next = { ...prev, [eventId]: nextLayer };
      saveEventLayerMap(next);
      return next;
    });
  };

  const handleImportIcsEvents = (items: ParsedIcsEvent[], targetLayer: LifeRhythmLayerId) => {
    const layer = LAYER_BY_ID[targetLayer];
    const nextMap = { ...eventLayerMap };
    items.forEach((it) => {
      const created = addEvent({
        title: it.title,
        description: it.description,
        date: it.date,
        startTime: it.startTime,
        endTime: it.endTime,
        allDay: it.allDay,
        category: layer.defaultCategory,
        color: layer.color,
        recurrence: it.recurrence,
        location: it.location,
      });
      nextMap[created.id] = targetLayer;
    });
    setEventLayerMap(nextMap);
    saveEventLayerMap(nextMap);
    notify('Calendar imported', `Added ${items.length} ${items.length === 1 ? 'event' : 'events'} to ${layer.label}.`);
  };

  const handleToggleGoogleSync = () => {
    // Stubbed handler ready for future OAuth / two-way Google Calendar API integration
    setGoogleConnected((prev) => {
      const next = !prev;
      saveGoogleCalendarConnected(next);
      notify(
        next ? 'Google Calendar connected (preview)' : 'Google Calendar disconnected',
        next ? 'Ready for two-way OAuth sync once API credentials are added.' : undefined,
        'info'
      );
      return next;
    });
  };

  const handleAddBirthday = (entry: Omit<BirthdayEntry, 'id'>) => {
    const next: BirthdayEntry[] = [{ ...entry, id: uid() }, ...birthdays];
    setBirthdays(next);
    saveBirthdays(next);
    notify('Birthday added', `${entry.name} will repeat every year.`);
  };

  const handleDeleteBirthday = (id: string) => {
    const next = birthdays.filter((b) => b.id !== id);
    setBirthdays(next);
    saveBirthdays(next);
  };

  const visibleEvents = useMemo(
    () => state.events.filter((ev) => activeLayers[resolveEventLayer(ev, eventLayerMap)]),
    [state.events, activeLayers, eventLayerMap]
  );

  const dayEvents = useMemo(() => {
    const iso = toISODate(cursorDate);
    return visibleEvents
      .filter((e) => e.date === iso)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [visibleEvents, cursorDate]);

  const dayBirthdays = useMemo(
    () => birthdays.filter((b) => birthdayOccursOnDate(b, cursorDate)),
    [birthdays, cursorDate]
  );

  const upcomingEvents = useMemo(() => {
    const today = getTodayISO();
    return visibleEvents
      .filter((e) => e.date >= today)
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))
      .slice(0, 6);
  }, [visibleEvents]);

  const upcomingBirthdays = useMemo(() => {
    const today = new Date();
    return birthdays
      .map((entry) => ({ entry, info: getBirthdayInfo(entry, today) }))
      .sort((a, b) => a.info.daysUntil - b.info.daysUntil)
      .slice(0, 4);
  }, [birthdays]);

  const openCreateModal = (defaultDate?: string, defaultStart?: string) => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setDate(defaultDate || toISODate(cursorDate));
    setStartTime(defaultStart || '10:00');
    setEndTime(defaultStart ? `${String((parseInt(defaultStart, 10) + 1) % 24).padStart(2, '0')}:00` : '11:00');
    setAllDay(false);
    setLayerId('focus');
    setCategory(LAYER_BY_ID.focus.defaultCategory);
    setColor(LAYER_BY_ID.focus.color);
    setRecurrence('none');
    setReminderMinutes(15);
    setLocation('');
    setModalOpen(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    const resolved = resolveEventLayer(ev, eventLayerMap);
    setEditing(ev);
    setTitle(ev.title);
    setDescription(ev.description || '');
    setDate(ev.date);
    setStartTime(ev.startTime);
    setEndTime(ev.endTime);
    setAllDay(Boolean(ev.allDay));
    setLayerId(resolved);
    setCategory(ev.category);
    setColor(ev.color);
    setRecurrence(ev.recurrence);
    setReminderMinutes(ev.reminderMinutes ?? 15);
    setLocation(ev.location || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const selectedLayer = LAYER_BY_ID[layerId];
    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      date,
      startTime: allDay ? '00:00' : startTime,
      endTime: allDay ? '23:59' : endTime,
      allDay,
      category: selectedLayer.defaultCategory,
      color,
      recurrence,
      reminderMinutes,
      location: location.trim() || undefined,
    };
    if (editing) {
      updateEvent(editing.id, payload);
      assignEventLayer(editing.id, layerId);
      notify('Event updated');
    } else {
      const created = addEvent(payload);
      assignEventLayer(created.id, layerId);
    }
    setModalOpen(false);
  };

  const handleDropOnDate = (targetDateISO: string) => {
    if (!draggingEventId) return;
    updateEvent(draggingEventId, { date: targetDateISO });
    notify('Event moved', `Rescheduled to ${format(parseISO(targetDateISO), 'MMM d')}`);
    setDraggingEventId(null);
  };

  const stepPrev = () => {
    if (viewMode === 'month') setCursorDate(subMonths(cursorDate, 1));
    else if (viewMode === 'week') setCursorDate(addDays(cursorDate, -7));
    else setCursorDate(addDays(cursorDate, -1));
  };

  const stepNext = () => {
    if (viewMode === 'month') setCursorDate(addMonths(cursorDate, 1));
    else if (viewMode === 'week') setCursorDate(addDays(cursorDate, 7));
    else setCursorDate(addDays(cursorDate, 1));
  };

  const dayHeaders = weekStartsOn === 0 ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      {/* Illustrated Hero Banner */}
      <PageHeroBanner
        eyebrow="Time Blocking & Rhythm"
        title="Calendar"
        scriptLine="Plan your hours, protect your peace."
        imageSrc="/images/hero-coast.jpg"
        accentColor="#C94F32"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/14 p-1 shadow-sm">
              {(['month', 'week', 'day', 'birthdays'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setViewMode(m)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-xs font-medium capitalize transition-colors',
                    viewMode === m ? 'bg-[#292A24] text-[#F8F0E2]' : 'text-[#5E594D] hover:text-[#292A24]'
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" /> New Event
            </button>
          </div>
        }
      />

      {/* Date Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 editorial-panel px-5 py-3">
        <div className="flex items-center gap-3">
          <button onClick={stepPrev} className="p-1.5 rounded-full hover:bg-[#292A24]/8">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="font-editorial text-xl sm:text-2xl font-semibold min-w-[190px] text-center">
            {(viewMode === 'month' || viewMode === 'birthdays') && format(cursorDate, 'MMMM yyyy')}
            {viewMode === 'week' && `${format(weekDays[0], 'MMM d')} – ${format(weekDays[6], 'MMM d, yyyy')}`}
            {viewMode === 'day' && format(cursorDate, 'EEEE, MMMM d')}
          </h2>
          <button onClick={stepNext} className="p-1.5 rounded-full hover:bg-[#292A24]/8">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSyncModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border border-[#292A24]/16 text-[#5E594D] hover:text-[#292A24] hover:bg-[#EAD7BC]/50 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync / Import
          </button>
          <button
            onClick={() => setCursorDate(new Date())}
            className="px-3.5 py-1.5 rounded-full text-xs font-medium border border-[#292A24]/16 hover:bg-[#EAD7BC]/60"
          >
            Today
          </button>
        </div>
      </div>

      {/* Life Rhythm Layer Toggles */}
      {viewMode !== 'birthdays' && (
        <div className="flex flex-wrap items-center gap-2">
          {LIFE_RHYTHM_LAYERS.map((layer) => {
            const active = activeLayers[layer.id];
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => toggleLayer(layer.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors',
                  active
                    ? 'text-[#292A24] border-transparent'
                    : 'bg-transparent text-[#7E786B] border-[#292A24]/18 hover:text-[#292A24]'
                )}
                style={
                  active
                    ? { backgroundColor: layer.tint, borderColor: `${layer.color}40` }
                    : undefined
                }
              >
                <span
                  className={cn('w-2 h-2 rounded-full transition-opacity', !active && 'opacity-40')}
                  style={{ backgroundColor: layer.color }}
                />
                {layer.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Grid + Upcoming Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-9">
          {/* MONTH VIEW */}
          {viewMode === 'month' && (
            <div className="editorial-panel overflow-hidden">
              <div className="grid grid-cols-7 border-b border-[#292A24]/12 bg-[#EFE0C9]/50">
                {dayHeaders.map((h) => (
                  <div key={h} className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[#5E594D]">
                    {h}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {monthDays.map((day) => {
                  const iso = toISODate(day);
                  const inMonth = isSameMonth(day, cursorDate);
                  const isToday = isSameDay(day, new Date());
                  const eventsForDay = visibleEvents
                    .filter((e) => e.date === iso)
                    .sort((a, b) => a.startTime.localeCompare(b.startTime));
                  const birthdaysForDay = activeLayers.social
                    ? birthdays.filter((b) => birthdayOccursOnDate(b, day))
                    : [];
                  const isLoggedPeriod = Boolean(cycleSummary?.loggedDatesSet.has(iso));
                  const isEstPeriod = !isLoggedPeriod && Boolean(cycleSummary?.estimatedDatesSet.has(iso));

                  return (
                    <div
                      key={iso}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropOnDate(iso)}
                      onDoubleClick={() => openCreateModal(iso)}
                      className={cn(
                        'min-h-[106px] p-2 border-r border-b border-[#292A24]/10 transition-colors cursor-pointer hover:bg-[#EAD7BC]/25',
                        !inMonth && 'opacity-45 bg-[#EFE0C9]/25',
                        isLoggedPeriod && 'bg-[#F7E7EA]/55',
                        isEstPeriod && 'bg-[#FCF4F5]/65'
                      )}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1">
                          <span
                            className={cn(
                              'text-xs font-medium w-6 h-6 rounded-full flex items-center justify-center',
                              isToday ? 'bg-[#C94F32] text-white font-semibold' : 'text-[#292A24]'
                            )}
                          >
                            {format(day, 'd')}
                          </span>
                          {isLoggedPeriod && (
                            <span
                              className="w-2 h-2 rounded-full bg-[#B55B6A]"
                              title="Logged period day"
                            />
                          )}
                          {isEstPeriod && (
                            <span
                              className="w-2 h-2 rounded-full border border-dashed border-[#B55B6A] bg-[#F7E7EA]"
                              title="Estimated upcoming period day"
                            />
                          )}
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openCreateModal(iso);
                          }}
                          className="opacity-0 hover:opacity-100 focus:opacity-100 p-0.5 text-[#7E786B] hover:text-[#C94F32]"
                          title="Add event"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="space-y-1">
                        {birthdaysForDay.map((b) => (
                          <div
                            key={b.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setViewMode('birthdays');
                            }}
                            className="inline-flex w-full items-center gap-1 text-[10.5px] px-1.5 py-0.5 rounded-full bg-[#F7EEDB] text-[#8E651C] border border-[#C89332]/25 truncate"
                            title={getBirthdayInfo(b, day).summaryText}
                          >
                            <Cake className="w-2.5 h-2.5 shrink-0 text-[#C89332]" />
                            <span className="truncate font-medium">{b.name}</span>
                          </div>
                        ))}
                        {eventsForDay.slice(0, 3).map((ev) => (
                          <div
                            key={ev.id}
                            draggable
                            onDragStart={() => setDraggingEventId(ev.id)}
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(ev);
                            }}
                            className="text-[11px] px-2 py-0.5 rounded-md text-white truncate cursor-grab active:cursor-grabbing hover:opacity-90"
                            style={{ backgroundColor: ev.color || '#C94F32' }}
                            title={`${ev.title} (${formatTime12h(ev.startTime)}) — Drag to reschedule`}
                          >
                            {!ev.allDay && <span className="opacity-85 mr-1">{ev.startTime}</span>}
                            {ev.title}
                          </div>
                        ))}
                        {eventsForDay.length > 3 && (
                          <p className="text-[10px] text-[#7E786B] px-1">+{eventsForDay.length - 3} more</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#F3E8D6]/40">
                <p className="text-[11px] text-[#7E786B]">
                  Tip: Drag any event card onto another day to reschedule, or double-click a day to add an event.
                </p>
                {state.cycleSettings.enabled && (
                  <div className="flex items-center gap-3 text-[10.5px] text-[#6B5B58]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#B55B6A]" />
                      Logged period
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full border border-dashed border-[#B55B6A] bg-[#F7E7EA]" />
                      Estimated
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* WEEK VIEW */}
          {viewMode === 'week' && (
            <div className="editorial-panel p-4 overflow-x-auto">
              <div className="grid grid-cols-7 gap-3 min-w-[700px]">
                {weekDays.map((day) => {
                  const iso = toISODate(day);
                  const isToday = isSameDay(day, new Date());
                  const evs = visibleEvents
                    .filter((e) => e.date === iso)
                    .sort((a, b) => a.startTime.localeCompare(b.startTime));
                  const bdays = activeLayers.social
                    ? birthdays.filter((b) => birthdayOccursOnDate(b, day))
                    : [];
                  return (
                    <div
                      key={iso}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropOnDate(iso)}
                      className={cn(
                        'rounded-2xl p-3 border min-h-[360px] flex flex-col',
                        isToday
                          ? 'bg-[#C94F32]/5 border-[#C94F32]/40'
                          : 'bg-[#FBF5EA]/60 border-[#292A24]/10'
                      )}
                    >
                      <div className="text-center pb-2 mb-3 border-b border-[#292A24]/10">
                        <p className="text-[10px] uppercase tracking-wider text-[#7E786B]">
                          {format(day, 'EEE')}
                        </p>
                        <div className="inline-flex items-center gap-1">
                          <p className={cn('font-editorial text-2xl font-bold', isToday && 'text-[#C94F32]')}>
                            {format(day, 'd')}
                          </p>
                          {cycleSummary?.loggedDatesSet.has(iso) && (
                            <span className="w-2 h-2 rounded-full bg-[#B55B6A]" title="Logged period day" />
                          )}
                          {!cycleSummary?.loggedDatesSet.has(iso) && cycleSummary?.estimatedDatesSet.has(iso) && (
                            <span
                              className="w-2 h-2 rounded-full border border-dashed border-[#B55B6A] bg-[#F7E7EA]"
                              title="Estimated upcoming period day"
                            />
                          )}
                        </div>
                      </div>
                      <div className="space-y-2 flex-1">
                        {bdays.map((b) => (
                          <div
                            key={b.id}
                            onClick={() => setViewMode('birthdays')}
                            className="inline-flex w-full items-center gap-1.5 px-2 py-1 rounded-full bg-[#F7EEDB] text-[#8E651C] border border-[#C89332]/25 text-[11px] font-medium cursor-pointer"
                            title={getBirthdayInfo(b, day).summaryText}
                          >
                            <Cake className="w-3 h-3 shrink-0 text-[#C89332]" />
                            <span className="truncate">{b.name}</span>
                          </div>
                        ))}
                        {evs.map((ev) => (
                          <div
                            key={ev.id}
                            draggable
                            onDragStart={() => setDraggingEventId(ev.id)}
                            onClick={() => openEditModal(ev)}
                            className="p-2.5 rounded-xl text-white text-xs cursor-grab hover:opacity-95 shadow-sm"
                            style={{ backgroundColor: ev.color || '#C94F32' }}
                          >
                            <p className="font-semibold leading-snug">{ev.title}</p>
                            <p className="opacity-85 text-[10.5px] mt-0.5 tabular-nums">
                              {ev.allDay ? 'All day' : `${formatTime12h(ev.startTime)} – ${formatTime12h(ev.endTime)}`}
                            </p>
                          </div>
                        ))}
                      </div>
                      <button
                        onClick={() => openCreateModal(iso)}
                        className="mt-2 py-1.5 text-[11px] text-[#7E786B] hover:text-[#C94F32] border border-dashed border-[#292A24]/18 rounded-xl"
                      >
                        + Add
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* DAY VIEW */}
          {viewMode === 'day' && (
            <div className="editorial-panel p-6 space-y-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-[#5E594D]">
                  {dayEvents.length} scheduled {dayEvents.length === 1 ? 'block' : 'blocks'}
                </p>
                <button
                  onClick={() => openCreateModal(toISODate(cursorDate))}
                  className="text-xs font-medium text-[#C94F32] hover:underline"
                >
                  + Add block
                </button>
              </div>
              {activeLayers.social && dayBirthdays.length > 0 && (
                <div className="flex flex-wrap gap-2 pb-1">
                  {dayBirthdays.map((b) => {
                    const info = getBirthdayInfo(b, cursorDate);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setViewMode('birthdays')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F7EEDB] border border-[#C89332]/30 px-3 py-1 text-xs font-medium text-[#8E651C]"
                      >
                        <Cake className="w-3.5 h-3.5 text-[#C89332]" />
                        {info.summaryText}
                      </button>
                    );
                  })}
                </div>
              )}
              {dayEvents.length === 0 ? (
                <div className="py-14 text-center">
                  <CalIcon className="w-8 h-8 text-[#7E786B]/50 mx-auto mb-2" />
                  <p className="font-editorial text-xl text-[#5E594D]">A serene, unscheduled day.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {dayEvents.map((ev) => (
                    <button
                      key={ev.id}
                      onClick={() => openEditModal(ev)}
                      className="w-full text-left flex items-start gap-4 p-4 rounded-2xl border border-[#292A24]/12 bg-[#FBF5EA] hover:border-[#C94F32]/50 transition-colors"
                    >
                      <div className="w-1.5 self-stretch rounded-full shrink-0" style={{ backgroundColor: ev.color }} />
                      <div className="w-24 shrink-0 text-xs text-[#5E594D] tabular-nums pt-0.5">
                        {ev.allDay ? 'All day' : formatTime12h(ev.startTime)}
                        {!ev.allDay && <div className="text-[11px] opacity-70">{formatTime12h(ev.endTime)}</div>}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-medium text-[#292A24]">{ev.title}</h3>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EFE0C9] text-[#5E594D]">
                            {ev.category}
                          </span>
                          {ev.recurrence !== 'none' && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-[#54745A]">
                              <Repeat className="w-3 h-3" /> {ev.recurrence}
                            </span>
                          )}
                        </div>
                        {ev.description && <p className="text-xs text-[#5E594D] mt-1">{ev.description}</p>}
                        {ev.location && (
                          <p className="text-[11px] text-[#7E786B] mt-1 inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {ev.location}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* BIRTHDAYS TAB */}
          {viewMode === 'birthdays' && (
            <BirthdaysTab
              birthdays={birthdays}
              onAddBirthday={handleAddBirthday}
              onDeleteBirthday={handleDeleteBirthday}
            />
          )}
        </div>

        {/* Upcoming Sidebar */}
        <aside className="xl:col-span-3 editorial-panel p-5 h-fit space-y-4">
          <h3 className="font-editorial text-2xl font-semibold">Upcoming</h3>
          {upcomingBirthdays.length > 0 && (
            <div className="space-y-2 pb-3 border-b border-[#292A24]/10">
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8E651C]">
                Birthdays
              </p>
              {upcomingBirthdays.map(({ entry, info }) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setViewMode('birthdays')}
                  className="w-full text-left flex items-center gap-2.5 p-2 rounded-xl bg-[#F7EEDB]/55 hover:bg-[#F7EEDB] transition-colors"
                >
                  <Cake className="w-4 h-4 text-[#C89332] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#292A24] truncate">{info.summaryText}</p>
                    <p className="text-[10.5px] text-[#7E786B]">{info.dateLabel}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
          <div className="space-y-3">
            {upcomingEvents.map((ev) => {
              const p = parseISO(ev.date);
              return (
                <button
                  key={ev.id}
                  onClick={() => openEditModal(ev)}
                  className="w-full text-left flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#EAD7BC]/40 transition-colors"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex flex-col items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: ev.color }}
                  >
                    <span className="text-[9px] uppercase leading-none opacity-85">{format(p, 'MMM')}</span>
                    <span className="font-editorial text-base font-bold leading-none">{format(p, 'd')}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{ev.title}</p>
                    <p className="text-[11px] text-[#7E786B] tabular-nums">
                      {ev.allDay ? 'All day' : `${formatTime12h(ev.startTime)} – ${formatTime12h(ev.endTime)}`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Event' : 'Create Event'}
        subtitle="Protect time for what matters most."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">Event title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm editorial-input"
              placeholder="Deep work block, Lunch at Trattoria..."
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 text-sm editorial-input" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1">Life Rhythm Layer</label>
              <select
                value={layerId}
                onChange={(e) => {
                  const nextLayer = e.target.value as LifeRhythmLayerId;
                  setLayerId(nextLayer);
                  setCategory(LAYER_BY_ID[nextLayer].defaultCategory);
                  setColor(LAYER_BY_ID[nextLayer].color);
                }}
                className="w-full px-3 py-2 text-sm editorial-input"
              >
                {LIFE_RHYTHM_LAYERS.map((l) => (
                  <option key={l.id} value={l.id}>{l.label}</option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#5E594D] cursor-pointer">
            <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="accent-[#C94F32]" />
            All-day event
          </label>

          {!allDay && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5E594D] mb-1">
                  <Clock className="w-3 h-3 inline mr-1" /> Start
                </label>
                <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full px-3 py-2 text-sm editorial-input" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5E594D] mb-1">End</label>
                <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-full px-3 py-2 text-sm editorial-input" />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1">Recurrence</label>
              <select value={recurrence} onChange={(e) => setRecurrence(e.target.value as RecurrenceType)} className="w-full px-3 py-2 text-sm editorial-input">
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1">Reminder</label>
              <select value={reminderMinutes} onChange={(e) => setReminderMinutes(Number(e.target.value))} className="w-full px-3 py-2 text-sm editorial-input">
                <option value={0}>At start time</option>
                <option value={10}>10 mins before</option>
                <option value={15}>15 mins before</option>
                <option value={30}>30 mins before</option>
                <option value={60}>1 hour before</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">Color accent</label>
            <div className="flex gap-2">
              {Object.values(CATEGORY_COLORS).map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  className={cn('w-7 h-7 rounded-full border-2 transition-transform', color === hex ? 'border-[#292A24] scale-110' : 'border-transparent')}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">Location</label>
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} className="w-full px-3.5 py-2 text-sm editorial-input" placeholder="Optional" />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">Notes</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="w-full px-3.5 py-2 text-sm editorial-input resize-none" />
          </div>

          <div className="flex items-center justify-between pt-2">
            {editing ? (
              <button
                type="button"
                onClick={() => {
                  deleteEvent(editing.id);
                  setModalOpen(false);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D94B37] hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            ) : <span />}
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white hover:bg-[#AE4127]">
                {editing ? 'Save event' : 'Create event'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <SyncImportModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        googleConnected={googleConnected}
        onToggleGoogleSync={handleToggleGoogleSync}
        onImportEvents={handleImportIcsEvents}
      />
    </div>
  );
};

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
import { ChevronLeft, ChevronRight, Plus, Clock, Trash2, Calendar as CalIcon, Repeat, Upload, Cake, SlidersHorizontal, Edit3, X } from 'lucide-react';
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
  UNIQUE_EVENT_COLORS,
  birthdayOccursOnDate,
  getBirthdayInfo,
  loadActiveLayers,
  loadBirthdays,
  loadEventLayerMap,
  loadIcsImports,
  loadLayerLabels,
  resolveEventLayer,
  saveActiveLayers,
  saveBirthdays,
  saveEventLayerMap,
  saveIcsImports,
  saveLayerLabels,
  type BirthdayEntry,
  type ImportedIcsRecord,
  type LifeRhythmLayerId,
  type ParsedIcsEvent,
} from '../utils/calendarLayers';
import { SyncImportModal } from '../components/calendar/SyncImportModal';
import { BirthdaysTab } from '../components/calendar/BirthdaysTab';
import { UpcomingAgenda } from '../components/calendar/UpcomingAgenda';

export const CalendarPage: React.FC = () => {
  const { state, addEvent, updateEvent, deleteEvent, notify } = useApp();
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day' | 'birthdays'>('month');
  const [cursorDate, setCursorDate] = useState<Date>(new Date());
  const [draggingEventId, setDraggingEventId] = useState<string | null>(null);

  // Life Rhythm layers & customization state (persisted locally)
  const [activeLayers, setActiveLayers] = useState<Record<LifeRhythmLayerId, boolean>>(() => loadActiveLayers());
  const [layerLabels, setLayerLabels] = useState<Record<LifeRhythmLayerId, string>>(() => loadLayerLabels());
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [eventLayerMap, setEventLayerMap] = useState<Record<string, LifeRhythmLayerId>>(() => loadEventLayerMap());
  const [importedRecords, setImportedRecords] = useState<ImportedIcsRecord[]>(() => loadIcsImports());
  const [birthdays, setBirthdays] = useState<BirthdayEntry[]>(() => loadBirthdays());
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [previewEvent, setPreviewEvent] = useState<CalendarEvent | null>(null);
  const [previewBirthday, setPreviewBirthday] = useState<BirthdayEntry | null>(null);
  const [previewTaskTitle, setPreviewTaskTitle] = useState<{ title: string; date: string; description?: string; priority: string } | null>(null);

  // Edit / Create modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [allDay, setAllDay] = useState(false);
  const [layerId, setLayerId] = useState<LifeRhythmLayerId>('focus');
  const [color, setColor] = useState('#C94F32');
  const [recurrence, setRecurrence] = useState<RecurrenceType>('none');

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

  const updateLayerLabel = (id: LifeRhythmLayerId, label: string) => {
    setLayerLabels((prev) => {
      const next = { ...prev, [id]: label };
      saveLayerLabels(next);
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

  const handleImportIcsEvents = (items: ParsedIcsEvent[], targetLayer: LifeRhythmLayerId, fileName: string) => {
    const layer = LAYER_BY_ID[targetLayer];
    const nextMap = { ...eventLayerMap };
    const createdIds: string[] = [];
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
      });
      nextMap[created.id] = targetLayer;
      createdIds.push(created.id);
    });
    setEventLayerMap(nextMap);
    saveEventLayerMap(nextMap);

    const record: ImportedIcsRecord = {
      id: uid(),
      fileName,
      importedAt: getTodayISO(),
      eventCount: createdIds.length,
      layerId: targetLayer,
      eventIds: createdIds,
    };
    const nextImports = [record, ...importedRecords];
    setImportedRecords(nextImports);
    saveIcsImports(nextImports);

    notify('Calendar imported', `Added ${items.length} ${items.length === 1 ? 'event' : 'events'} from ${fileName}.`);
  };

  const handleRemoveImport = (recordId: string) => {
    const target = importedRecords.find((r) => r.id === recordId);
    if (!target) return;

    target.eventIds.forEach((id) => {
      deleteEvent(id);
    });

    const nextMap = { ...eventLayerMap };
    target.eventIds.forEach((id) => {
      delete nextMap[id];
    });
    setEventLayerMap(nextMap);
    saveEventLayerMap(nextMap);

    const nextImports = importedRecords.filter((r) => r.id !== recordId);
    setImportedRecords(nextImports);
    saveIcsImports(nextImports);
    notify('Imported calendar removed', `Deleted ${target.eventCount} events from ${target.fileName}.`, 'info');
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

  const openCreateModal = (defaultDate?: string, defaultStart?: string) => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setDate(defaultDate || toISODate(cursorDate));
    setStartTime(defaultStart || '10:00');
    setEndTime(defaultStart ? `${String((parseInt(defaultStart, 10) + 1) % 24).padStart(2, '0')}:00` : '11:00');
    setAllDay(false);
    setLayerId('focus');
    setColor(LAYER_BY_ID.focus.color);
    setRecurrence('none');
    setModalOpen(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    const resolved = resolveEventLayer(ev, eventLayerMap);
    setPreviewEvent(null);
    setEditing(ev);
    setTitle(ev.title);
    setDescription(ev.description || '');
    setDate(ev.date);
    setStartTime(ev.startTime);
    setEndTime(ev.endTime);
    setAllDay(Boolean(ev.allDay));
    setLayerId(resolved);
    setColor(ev.color);
    setRecurrence(ev.recurrence);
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
      category: selectedLayer.defaultCategory as EventCategory,
      color,
      recurrence,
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

        <div className="flex items-center gap-2 relative">
          <button
            type="button"
            onClick={() => setCustomizeOpen((o) => !o)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors',
              customizeOpen
                ? 'border-[#C94F32]/40 bg-[#F8E8E2] text-[#292A24]'
                : 'border-[#292A24]/16 text-[#5E594D] hover:text-[#292A24] hover:bg-[#EAD7BC]/50'
            )}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Customize
          </button>
          <button
            onClick={() => setSyncModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border border-[#292A24]/16 text-[#5E594D] hover:text-[#292A24] hover:bg-[#EAD7BC]/50 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            Import .ics
          </button>
          <button
            onClick={() => setCursorDate(new Date())}
            className="px-3.5 py-1.5 rounded-full text-xs font-medium border border-[#292A24]/16 hover:bg-[#EAD7BC]/60"
          >
            Today
          </button>

          {customizeOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-[#FBF5EA] border border-[#292A24]/16 shadow-xl p-4 z-40 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-editorial text-lg font-semibold text-[#292A24]">Calendar Layers</p>
                <button
                  type="button"
                  onClick={() => setCustomizeOpen(false)}
                  className="p-1 rounded-full text-[#7E786B] hover:text-[#292A24]"
                  aria-label="Close customize menu"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-[#7E786B] -mt-1.5">
                Show, hide, or rename sections to suit your rhythm.
              </p>
              <div className="space-y-2.5 pt-1">
                {LIFE_RHYTHM_LAYERS.map((layer) => {
                  const enabled = activeLayers[layer.id];
                  return (
                    <div key={layer.id} className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: layer.color, opacity: enabled ? 1 : 0.3 }}
                      />
                      <input
                        type="text"
                        value={layerLabels[layer.id]}
                        onChange={(e) => updateLayerLabel(layer.id, e.target.value)}
                        className="flex-1 min-w-0 bg-transparent border-b border-[#292A24]/12 focus:border-[#C94F32] text-xs text-[#292A24] py-0.5 focus:outline-none"
                      />
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        onClick={() => toggleLayer(layer.id)}
                        className={cn(
                          'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors',
                          enabled ? 'bg-[#C94F32]' : 'bg-[#DED4C7]'
                        )}
                      >
                        <span
                          className={cn(
                            'inline-block h-4 w-4 rounded-full bg-white shadow-sm transform transition-transform mt-0.5',
                            enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                          )}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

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
                              setPreviewEvent(ev);
                            }}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              openEditModal(ev);
                            }}
                            className="text-[11px] px-2 py-0.5 rounded-md text-white truncate cursor-grab active:cursor-grabbing hover:opacity-90"
                            style={{ backgroundColor: ev.color || '#C94F32' }}
                            title={`${ev.title} (${formatTime12h(ev.startTime)}) — Click to view, double-click to edit`}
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
                            onClick={() => setPreviewEvent(ev)}
                            onDoubleClick={() => openEditModal(ev)}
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
                      onClick={() => setPreviewEvent(ev)}
                      onDoubleClick={() => openEditModal(ev)}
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
                            {layerLabels[resolveEventLayer(ev, eventLayerMap)]}
                          </span>
                          {ev.recurrence !== 'none' && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-[#54745A]">
                              <Repeat className="w-3 h-3" /> {ev.recurrence}
                            </span>
                          )}
                        </div>
                        {ev.description && <p className="text-xs text-[#5E594D] mt-1">{ev.description}</p>}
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

        {/* Unified 14-Day Upcoming Agenda */}
        <UpcomingAgenda
          events={visibleEvents}
          tasks={state.tasks}
          birthdays={activeLayers.social ? birthdays : []}
          onSelectEvent={(ev) => setPreviewEvent(ev)}
          onDoubleClickEvent={(ev) => openEditModal(ev)}
          onSelectTask={(t) =>
            setPreviewTaskTitle({
              title: t.title,
              date: t.dueDate,
              description: t.description,
              priority: t.priority,
            })
          }
          onSelectBirthday={(b) => setPreviewBirthday(b)}
        />
      </div>

      {/* Single-Tap Event Preview Modal */}
      {previewEvent && (
        <Modal
          open={Boolean(previewEvent)}
          onClose={() => setPreviewEvent(null)}
          title={previewEvent.title}
          subtitle={format(parseISO(previewEvent.date), 'EEEE, MMMM d, yyyy')}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-white"
                style={{ backgroundColor: previewEvent.color || '#C94F32' }}
              >
                {layerLabels[resolveEventLayer(previewEvent, eventLayerMap)]}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFE0C9]/70 px-3 py-1 text-xs text-[#5E594D] tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                {previewEvent.allDay
                  ? 'All day'
                  : `${formatTime12h(previewEvent.startTime)} – ${formatTime12h(previewEvent.endTime)}`}
              </span>
              {previewEvent.recurrence !== 'none' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E7EFE8] px-3 py-1 text-xs text-[#3C5641] capitalize">
                  <Repeat className="w-3 h-3" /> {previewEvent.recurrence}
                </span>
              )}
            </div>

            <div className="rounded-2xl border border-[#292A24]/10 bg-[#FBF5EA]/70 p-4 min-h-[72px]">
              {previewEvent.description ? (
                <p className="text-sm leading-relaxed text-[#292A24] whitespace-pre-wrap">
                  {previewEvent.description}
                </p>
              ) : (
                <p className="text-xs italic text-[#7E786B]">No additional notes for this event.</p>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[#7E786B]">
                Tip: Double-click any event to edit directly.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewEvent(null)}
                  className="rounded-full px-4 py-1.5 text-xs font-medium border border-[#292A24]/16 text-[#5E594D] hover:text-[#292A24]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(previewEvent)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#C94F32] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#AE4127] transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Refined Editorial Create / Edit Event Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#292A24]/35 backdrop-blur-[2px] p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-[26px] bg-[#F8F0E2] border border-[#292A24]/14 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Subtle top color bar matching active accent */}
            <div className="h-1.5 w-full transition-colors" style={{ backgroundColor: color }} />

            {/* Clean Header */}
            <div className="flex items-center justify-between px-6 pt-5 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <h2 className="font-editorial text-2xl font-semibold text-[#292A24]">
                  {editing ? 'Edit Event' : 'New Event'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full text-[#7E786B] hover:text-[#292A24] hover:bg-[#292A24]/6 transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="px-6 pb-6 space-y-5 overflow-y-auto flex-1">
                {/* Large Paper-Style Serif Title Input */}
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-transparent border-b border-[#292A24]/16 focus:border-[#C94F32] pb-2 font-editorial text-3xl font-semibold text-[#292A24] placeholder:text-[#9E9484] focus:outline-none transition-colors"
                  placeholder="Write event title..."
                  required
                />

                {/* Grouped Date / All-Day Pill Toggle / Time Row */}
                <div className="rounded-2xl border border-[#292A24]/12 bg-[#FBF5EA]/85 p-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex-1 min-w-[160px]">
                      <label className="block text-[10.5px] font-medium uppercase tracking-wider text-[#7E786B] mb-1">
                        Date
                      </label>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full px-3 py-1.5 text-sm editorial-input"
                      />
                    </div>

                    <div className="flex items-center gap-2.5 pt-4">
                      <span className="text-xs font-medium text-[#5E594D]">All day</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={allDay}
                        onClick={() => setAllDay((v) => !v)}
                        className={cn(
                          'relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors',
                          allDay ? 'bg-[#C94F32]' : 'bg-[#DED4C7]'
                        )}
                      >
                        <span
                          className={cn(
                            'inline-block h-5 w-5 rounded-full bg-white shadow-sm transform transition-transform mt-0.5',
                            allDay ? 'translate-x-5.5' : 'translate-x-0.5'
                          )}
                        />
                      </button>
                    </div>
                  </div>

                  {!allDay && (
                    <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#292A24]/8">
                      <div>
                        <label className="block text-[10.5px] font-medium uppercase tracking-wider text-[#7E786B] mb-1">
                          Start
                        </label>
                        <input
                          type="time"
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          className="w-full px-3 py-1.5 text-sm editorial-input tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10.5px] font-medium uppercase tracking-wider text-[#7E786B] mb-1">
                          End
                        </label>
                        <input
                          type="time"
                          value={endTime}
                          onChange={(e) => setEndTime(e.target.value)}
                          className="w-full px-3 py-1.5 text-sm editorial-input tabular-nums"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Life Rhythm Layer & Recurrence Side-by-Side */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-medium text-[#5E594D] mb-1.5">
                      Life Rhythm Layer
                    </label>
                    <select
                      value={layerId}
                      onChange={(e) => {
                        const nextLayer = e.target.value as LifeRhythmLayerId;
                        setLayerId(nextLayer);
                        setColor(LAYER_BY_ID[nextLayer].color);
                      }}
                      className="w-full px-3.5 py-2 text-sm editorial-input"
                    >
                      {LIFE_RHYTHM_LAYERS.map((l) => (
                        <option key={l.id} value={l.id}>
                          {layerLabels[l.id] || l.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#5E594D] mb-1.5">
                      Recurrence
                    </label>
                    <select
                      value={recurrence}
                      onChange={(e) => setRecurrence(e.target.value as RecurrenceType)}
                      className="w-full px-3.5 py-2 text-sm editorial-input"
                    >
                      <option value="none">Does not repeat</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                </div>

                {/* Deduplicated Unique Color Accent Swatches */}
                <div>
                  <label className="block text-[11px] font-medium text-[#5E594D] mb-2">
                    Color Accent
                  </label>
                  <div className="flex items-center gap-3">
                    {UNIQUE_EVENT_COLORS.map((swatch) => {
                      const active = color.toLowerCase() === swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          onClick={() => setColor(swatch.hex)}
                          title={swatch.name}
                          className={cn(
                            'w-8 h-8 rounded-full transition-transform',
                            active ? 'ring-2 ring-offset-2 ring-offset-[#F8F0E2] ring-[#292A24] scale-105' : 'hover:scale-105'
                          )}
                          style={{ backgroundColor: swatch.hex }}
                          aria-label={swatch.name}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Spacious Notes / Description */}
                <div>
                  <label className="block text-[11px] font-medium text-[#5E594D] mb-1.5">
                    Notes
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={4}
                    className="w-full px-4 py-3 text-sm editorial-input resize-none leading-relaxed"
                    placeholder="Add details, context, or thoughts..."
                  />
                </div>
              </div>

              {/* Sticky Bottom Action Bar */}
              <div className="sticky bottom-0 flex items-center justify-between px-6 py-4 bg-[#F3E9D8] border-t border-[#292A24]/10">
                {editing ? (
                  <button
                    type="button"
                    onClick={() => {
                      deleteEvent(editing.id);
                      setModalOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B8432E] hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium rounded-full border border-[#292A24]/18 text-[#5E594D] hover:text-[#292A24] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-medium rounded-full bg-[#C94F32] text-white hover:bg-[#AE4127] shadow-sm transition-colors"
                  >
                    {editing ? 'Save changes' : 'Create event'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <SyncImportModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        layerLabels={layerLabels}
        importedRecords={importedRecords}
        onImportEvents={handleImportIcsEvents}
        onRemoveImport={handleRemoveImport}
      />

      {/* Upcoming Birthday Preview */}
      {previewBirthday && (
        <Modal
          open={Boolean(previewBirthday)}
          onClose={() => setPreviewBirthday(null)}
          title={previewBirthday.name}
          subtitle={getBirthdayInfo(previewBirthday).dateLabel}
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-2xl bg-[#F7EEDB]/60 border border-[#C89332]/25 p-4 text-sm text-[#8E651C]">
              <Cake className="w-4 h-4 text-[#C89332] shrink-0" />
              <span>{getBirthdayInfo(previewBirthday).summaryText}</span>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewBirthday(null)}
                className="rounded-full px-4 py-1.5 text-xs font-medium border border-[#292A24]/16 text-[#5E594D]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewBirthday(null);
                  setViewMode('birthdays');
                }}
                className="rounded-full px-4 py-1.5 text-xs font-medium bg-[#C89332] text-white hover:bg-[#B28129]"
              >
                Open Birthdays
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Upcoming Task Preview */}
      {previewTaskTitle && (
        <Modal
          open={Boolean(previewTaskTitle)}
          onClose={() => setPreviewTaskTitle(null)}
          title={previewTaskTitle.title}
          subtitle={`Due ${format(parseISO(previewTaskTitle.date), 'EEEE, MMM d')}`}
        >
          <div className="space-y-4">
            <span className="inline-flex rounded-full bg-[#E7EEF2] px-3 py-1 text-xs font-medium text-[#4B6677] capitalize">
              {previewTaskTitle.priority} priority task
            </span>
            {previewTaskTitle.description ? (
              <p className="text-sm leading-relaxed text-[#292A24] rounded-2xl bg-[#FBF5EA]/70 border border-[#292A24]/10 p-4">
                {previewTaskTitle.description}
              </p>
            ) : (
              <p className="text-xs italic text-[#7E786B]">No notes attached to this task.</p>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewTaskTitle(null)}
                className="rounded-full px-4 py-1.5 text-xs font-medium border border-[#292A24]/16 text-[#5E594D]"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

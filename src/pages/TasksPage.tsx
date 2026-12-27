import React, { useMemo, useState } from 'react';
import { Plus, Search, Check, Star, Trash2, Calendar as CalIcon, Target, Repeat, Filter } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatFriendlyDate, getTodayISO, uid } from '../utils/format';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import type { PriorityLevel, RecurrenceType, Subtask, Task } from '../types';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

type TabFilter = 'all' | 'today' | 'upcoming' | 'overdue' | 'completed';

const PRIORITY_STYLES: Record<PriorityLevel, string> = {
  high: 'bg-[#D94B37]/15 text-[#AE3524]',
  medium: 'bg-[#E8B84C]/25 text-[#8A6518]',
  low: 'bg-[#54745A]/15 text-[#3C5541]',
};

export const TasksPage: React.FC = () => {
  const { state, addTask, updateTask, deleteTask, toggleTask, notify } = useApp();
  const [tab, setTab] = useState<TabFilter>('all');
  const [query, setQuery] = useState('');
  const [listFilter, setListFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority'>('dueDate');

  // Task Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [category, setCategory] = useState('Personal');
  const [listName, setListName] = useState('Personal');
  const [tagsText, setTagsText] = useState('');
  const [recurrence, setRecurrence] = useState<RecurrenceType>('none');
  const [isFocus, setIsFocus] = useState(false);
  const [goalId, setGoalId] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState('');

  const [confirmDelete, setConfirmDelete] = useState<Task | null>(null);

  const todayISO = getTodayISO();
  const customLists = useMemo(() => {
    const set = new Set<string>(['Personal', 'Studio', 'Life', 'Admin', 'Home']);
    state.tasks.forEach((t) => set.add(t.listName));
    return ['All', ...Array.from(set)];
  }, [state.tasks]);

  const counts = useMemo(() => {
    const today = state.tasks.filter((t) => !t.completed && t.dueDate === todayISO).length;
    const upcoming = state.tasks.filter((t) => !t.completed && t.dueDate > todayISO).length;
    const overdue = state.tasks.filter((t) => !t.completed && t.dueDate < todayISO).length;
    const completed = state.tasks.filter((t) => t.completed).length;
    return { all: state.tasks.filter((t) => !t.completed).length, today, upcoming, overdue, completed };
  }, [state.tasks, todayISO]);

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const prioWeight: Record<PriorityLevel, number> = { high: 0, medium: 1, low: 2 };
    return state.tasks
      .filter((t) => {
        if (tab === 'today' && (t.completed || t.dueDate !== todayISO)) return false;
        if (tab === 'upcoming' && (t.completed || t.dueDate <= todayISO)) return false;
        if (tab === 'overdue' && (t.completed || t.dueDate >= todayISO)) return false;
        if (tab === 'completed' && !t.completed) return false;
        if (tab === 'all' && t.completed) return false;
        if (listFilter !== 'All' && t.listName !== listFilter) return false;
        if (q && !t.title.toLowerCase().includes(q) && !(t.description || '').toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) =>
        sortBy === 'priority'
          ? prioWeight[a.priority] - prioWeight[b.priority]
          : a.dueDate.localeCompare(b.dueDate)
      );
  }, [state.tasks, tab, listFilter, query, sortBy, todayISO]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setDueDate(todayISO);
    setPriority('medium');
    setCategory('Personal');
    setListName(listFilter !== 'All' ? listFilter : 'Personal');
    setTagsText('');
    setRecurrence('none');
    setIsFocus(false);
    setGoalId('');
    setSubtasks([]);
    setNewSubtask('');
    setModalOpen(true);
  };

  const openEdit = (t: Task) => {
    setEditing(t);
    setTitle(t.title);
    setDescription(t.description || '');
    setDueDate(t.dueDate);
    setPriority(t.priority);
    setCategory(t.category);
    setListName(t.listName);
    setTagsText(t.tags.join(', '));
    setRecurrence(t.recurrence);
    setIsFocus(Boolean(t.isFocusPriority));
    setGoalId(t.goalId || '');
    setSubtasks(t.subtasks || []);
    setNewSubtask('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      dueDate,
      priority,
      category,
      listName,
      tags,
      recurrence,
      isFocusPriority: isFocus,
      goalId: goalId || undefined,
      subtasks,
      completed: editing ? editing.completed : false,
    };
    if (editing) {
      updateTask(editing.id, payload);
      notify('Task updated');
    } else {
      addTask(payload);
    }
    setModalOpen(false);
  };

  const addSubtaskRow = () => {
    if (!newSubtask.trim()) return;
    setSubtasks((prev) => [...prev, { id: uid('st'), title: newSubtask.trim(), completed: false }]);
    setNewSubtask('');
  };

  const toggleSubtaskOnTask = (task: Task, stId: string) => {
    updateTask(task.id, {
      subtasks: task.subtasks.map((s) => (s.id === stId ? { ...s, completed: !s.completed } : s)),
    });
  };

  const toggleFocusStar = (task: Task) => {
    const currentFocus = state.tasks.filter((t) => t.isFocusPriority);
    if (!task.isFocusPriority && currentFocus.length >= 3) {
      notify('Focus limit reached', 'Home shows your top 3 priorities. Unstar one first.', 'warning');
      return;
    }
    updateTask(task.id, { isFocusPriority: !task.isFocusPriority });
    notify(!task.isFocusPriority ? 'Added to Today\'s Focus' : 'Removed from Focus');
  };

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      <PageHeroBanner
        eyebrow="Clarity & Intention"
        title="Tasks"
        scriptLine="One meaningful step at a time."
        imageSrc="/images/focus-bust.jpg"
        accentColor="#C94F32"
        actions={
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" /> New Task
          </button>
        }
      >
        <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#E9D39D]/80 text-[#292A24]">
          {counts.today} due today
        </span>
        <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/14 text-[#292A24]">
          {counts.completed} completed
        </span>
      </PageHeroBanner>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {([
            ['all', 'Active'],
            ['today', 'Today'],
            ['upcoming', 'Upcoming'],
            ['overdue', 'Overdue'],
            ['completed', 'Completed'],
          ] as [TabFilter, string][]).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={cn(
                'px-4 py-1.5 rounded-full text-xs font-medium border transition-colors inline-flex items-center gap-2',
                tab === key
                  ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]'
                  : 'bg-[#FBF5EA] text-[#5E594D] border-[#292A24]/14 hover:border-[#292A24]/30'
              )}
            >
              {label}
              <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full', tab === key ? 'bg-white/20' : 'bg-[#EAD7BC]')}>
                {counts[key]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7E786B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tasks..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-full editorial-input w-44"
            />
          </div>
          <select
            value={listFilter}
            onChange={(e) => setListFilter(e.target.value)}
            className="text-xs px-3 py-1.5 rounded-full editorial-input"
          >
            {customLists.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
          <button
            onClick={() => setSortBy((s) => (s === 'dueDate' ? 'priority' : 'dueDate'))}
            className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border border-[#292A24]/15 bg-[#FBF5EA] hover:bg-[#EAD7BC]/40"
          >
            <Filter className="w-3 h-3" /> {sortBy === 'dueDate' ? 'Date' : 'Priority'}
          </button>
        </div>
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="editorial-panel py-12 text-center flex flex-col items-center">
            <img
              src="/images/teddy/teddy-sleep.png"
              alt="Teddy assistant waiting gently"
              className="w-28 h-24 object-contain mb-2"
            />
            <p className="font-editorial text-2xl text-[#5E594D]">Everything looks quiet here.</p>
            <p className="text-xs text-[#7E786B] mt-1 mb-4">Add a task when you are ready, without pressure.</p>
            <button onClick={openCreate} className="text-xs font-medium text-[#C94F32] hover:underline">
              + Create a task
            </button>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const linkedGoal = state.goals.find((g) => g.id === task.goalId);
            const isOverdue = !task.completed && task.dueDate < todayISO;
            return (
              <div
                key={task.id}
                className="editorial-panel p-4 sm:p-5 flex flex-col gap-3"
              >
                <div className="flex items-start gap-3.5">
                  <button
                    onClick={() => toggleTask(task.id)}
                    className={cn(
                      'w-5 h-5 mt-0.5 rounded-full border-[1.5px] shrink-0 flex items-center justify-center transition-colors',
                      task.completed
                        ? 'bg-[#3C5541] border-[#3C5541] text-white'
                        : 'border-[#292A24]/40 hover:border-[#C94F32]'
                    )}
                  >
                    {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => openEdit(task)}
                        className={cn(
                          'text-[15.5px] font-medium text-left hover:text-[#C94F32] transition-colors',
                          task.completed && 'line-through text-[#7E786B]'
                        )}
                      >
                        {task.title}
                      </button>
                      <span className={cn('text-[10px] font-medium px-2 py-0.5 rounded-full capitalize', PRIORITY_STYLES[task.priority])}>
                        {task.priority}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EFE0C9] text-[#5E594D]">
                        {task.listName}
                      </span>
                      {task.recurrence !== 'none' && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-[#54745A]">
                          <Repeat className="w-3 h-3" /> {task.recurrence}
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="text-xs text-[#5E594D] mt-1 leading-relaxed">{task.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 mt-2 text-[11.5px] text-[#7E786B]">
                      <span className={cn('inline-flex items-center gap-1', isOverdue && 'text-[#D94B37] font-medium')}>
                        <CalIcon className="w-3 h-3" />
                        {formatFriendlyDate(task.dueDate)}
                      </span>
                      {linkedGoal && (
                        <span className="inline-flex items-center gap-1 text-[#668B9D]">
                          <Target className="w-3 h-3" /> {linkedGoal.title}
                        </span>
                      )}
                      {task.tags.map((tg) => (
                        <span key={tg} className="text-[#7E786B]">#{tg}</span>
                      ))}
                    </div>

                    {/* Subtasks inline */}
                    {task.subtasks.length > 0 && (
                      <div className="mt-3 pl-2 border-l border-[#292A24]/15 space-y-1.5">
                        {task.subtasks.map((st) => (
                          <button
                            key={st.id}
                            onClick={() => toggleSubtaskOnTask(task, st.id)}
                            className="flex items-center gap-2 text-xs text-[#5E594D] hover:text-[#292A24]"
                          >
                            <span
                              className={cn(
                                'w-3.5 h-3.5 rounded border flex items-center justify-center',
                                st.completed ? 'bg-[#54745A] border-[#54745A] text-white' : 'border-[#292A24]/30'
                              )}
                            >
                              {st.completed && <Check className="w-2.5 h-2.5" />}
                            </span>
                            <span className={cn(st.completed && 'line-through text-[#7E786B]')}>{st.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => toggleFocusStar(task)}
                      className={cn(
                        'p-1.5 rounded-full hover:bg-[#E9D39D]/40 transition-colors',
                        task.isFocusPriority ? 'text-[#C28D28]' : 'text-[#7E786B]/60'
                      )}
                      title="Pin to Today's Focus on Home"
                    >
                      <Star className={cn('w-4 h-4', task.isFocusPriority && 'fill-[#E8B84C]')} />
                    </button>
                    <button
                      onClick={() => setConfirmDelete(task)}
                      className="p-1.5 rounded-full text-[#7E786B] hover:text-[#D94B37] hover:bg-[#D94B37]/10 transition-colors"
                      title="Delete task"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add/Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Task' : 'New Task'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">Title</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3.5 py-2.5 text-sm editorial-input" required />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="w-full px-3.5 py-2 text-sm editorial-input resize-none" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1">Due date</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full px-3 py-2 text-sm editorial-input" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1">Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value as PriorityLevel)} className="w-full px-3 py-2 text-sm editorial-input">
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1">List</label>
              <input type="text" value={listName} onChange={(e) => setListName(e.target.value)} className="w-full px-3 py-2 text-sm editorial-input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1">Recurrence</label>
              <select value={recurrence} onChange={(e) => setRecurrence(e.target.value as RecurrenceType)} className="w-full px-3 py-2 text-sm editorial-input">
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E594D] mb-1">Link to Goal</label>
              <select value={goalId} onChange={(e) => setGoalId(e.target.value)} className="w-full px-3 py-2 text-sm editorial-input">
                <option value="">None</option>
                {state.goals.map((g) => (
                  <option key={g.id} value={g.id}>{g.title}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1">Tags (comma separated)</label>
            <input type="text" value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="focus, creative, home" className="w-full px-3.5 py-2 text-sm editorial-input" />
          </div>

          {/* Subtasks editor */}
          <div>
            <label className="block text-xs font-medium text-[#5E594D] mb-1.5">Subtasks</label>
            <div className="space-y-1.5 mb-2">
              {subtasks.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-xs bg-[#F3E8D6]/60 px-3 py-1.5 rounded-lg">
                  <span>{s.title}</span>
                  <button type="button" onClick={() => setSubtasks((p) => p.filter((x) => x.id !== s.id))} className="text-[#7E786B] hover:text-[#D94B37]">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Add a subtask..."
                className="flex-1 px-3 py-1.5 text-xs editorial-input"
              />
              <button type="button" onClick={addSubtaskRow} className="px-3 py-1.5 text-xs rounded-full border border-[#292A24]/18 hover:bg-[#EAD7BC]/40">
                Add
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#5E594D] cursor-pointer">
            <input type="checkbox" checked={isFocus} onChange={(e) => setIsFocus(e.target.checked)} className="accent-[#C94F32]" />
            Feature in Today's Focus on Home dashboard
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white">
              {editing ? 'Save changes' : 'Create task'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete task?"
        message={`"${confirmDelete?.title}" will be permanently removed.`}
        onConfirm={() => confirmDelete && deleteTask(confirmDelete.id)}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};

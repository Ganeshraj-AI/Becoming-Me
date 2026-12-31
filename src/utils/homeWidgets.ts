export type HomeWidgetId =
  | 'today_focus'
  | 'your_day'
  | 'habit_tracker'
  | 'habits_grid'
  | 'your_progress'
  | 'upcoming_events'
  | 'moment_for_you'
  | 'cycle_care'
  | 'consistency_heatmap'
  | 'breathe_widget'
  | 'water_widget'
  | 'mini_library';

export interface HomeWidgetConfig {
  id: HomeWidgetId;
  visible: boolean;
  order: number;
  colSpan: 1 | 2 | 3;
}

export interface HomeWidgetMeta {
  id: HomeWidgetId;
  title: string;
  description: string;
}

export const HOME_WIDGET_REGISTRY: HomeWidgetMeta[] = [
  { id: 'today_focus', title: "Today's Focus", description: 'Your top daily priorities' },
  { id: 'your_day', title: 'Your Day', description: 'Schedule & time blocks' },
  { id: 'habit_tracker', title: 'Habit Tracker', description: 'Compact daily rhythm strip' },
  { id: 'habits_grid', title: 'Habits', description: 'Full 4-column botanical card row' },
  { id: 'your_progress', title: 'Your Progress', description: 'Weekly completion ring' },
  { id: 'upcoming_events', title: 'Upcoming Events', description: 'Next scheduled moments' },
  { id: 'moment_for_you', title: 'A Moment for You', description: 'Daily prompt & journal link' },
  { id: 'cycle_care', title: 'Cycle Care', description: 'Private optional wellness card' },
  { id: 'consistency_heatmap', title: 'Consistency Heatmap', description: '37-week habit & task activity grid' },
  { id: 'breathe_widget', title: 'Breathe', description: 'Guided 4-4-6 breathing mini-ritual' },
  { id: 'water_widget', title: 'Water & Hydration', description: 'Quick-tap daily water tracker' },
  { id: 'mini_library', title: 'Mini Library Shelf', description: 'Currently reading wooden shelf' },
];

export const DEFAULT_HOME_LAYOUT: HomeWidgetConfig[] = [
  { id: 'today_focus', visible: true, order: 0, colSpan: 1 },
  { id: 'your_day', visible: true, order: 1, colSpan: 1 },
  { id: 'habit_tracker', visible: true, order: 2, colSpan: 1 },
  { id: 'habits_grid', visible: true, order: 3, colSpan: 3 },
  { id: 'your_progress', visible: true, order: 4, colSpan: 1 },
  { id: 'upcoming_events', visible: true, order: 5, colSpan: 1 },
  { id: 'moment_for_you', visible: true, order: 6, colSpan: 1 },
  { id: 'cycle_care', visible: true, order: 7, colSpan: 3 },
  { id: 'consistency_heatmap', visible: true, order: 8, colSpan: 3 },
  { id: 'breathe_widget', visible: true, order: 9, colSpan: 1 },
  { id: 'water_widget', visible: true, order: 10, colSpan: 1 },
  { id: 'mini_library', visible: true, order: 11, colSpan: 1 },
];

function getStorageKey(userKey?: string): string {
  return `becoming_me_home_layout_v1_${(userKey || 'local').toLowerCase()}`;
}

export function loadHomeLayout(userKey?: string): HomeWidgetConfig[] {
  try {
    const raw = localStorage.getItem(getStorageKey(userKey));
    if (!raw) return DEFAULT_HOME_LAYOUT;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_HOME_LAYOUT;

    const byId = new Map<string, Partial<HomeWidgetConfig>>();
    for (const item of parsed) {
      if (item && typeof item.id === 'string') byId.set(item.id, item);
    }

    return DEFAULT_HOME_LAYOUT.map((def) => {
      const saved = byId.get(def.id);
      if (!saved) return def;
      const colSpan =
        saved.colSpan === 1 || saved.colSpan === 2 || saved.colSpan === 3
          ? saved.colSpan
          : def.colSpan;
      return {
        id: def.id,
        visible: typeof saved.visible === 'boolean' ? saved.visible : def.visible,
        order: typeof saved.order === 'number' && Number.isFinite(saved.order) ? saved.order : def.order,
        colSpan,
      };
    }).sort((a, b) => a.order - b.order);
  } catch {
    return DEFAULT_HOME_LAYOUT;
  }
}

export function saveHomeLayout(layout: HomeWidgetConfig[], userKey?: string): void {
  try {
    const normalized = layout.map((w, idx) => ({ ...w, order: idx }));
    localStorage.setItem(getStorageKey(userKey), JSON.stringify(normalized));
  } catch {
    // ignore storage errors
  }
}

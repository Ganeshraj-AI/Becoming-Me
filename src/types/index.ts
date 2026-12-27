export type RouteId =
  | 'home'
  | 'calendar'
  | 'tasks'
  | 'goals'
  | 'habits'
  | 'activity-xp'
  | 'wellness'
  | 'library'
  | 'finance'
  | 'journal'
  | 'vision-board'
  | 'notes'
  | 'weekly-review'
  | 'settings';

export type PriorityLevel = 'low' | 'medium' | 'high';
export type RecurrenceType = 'none' | 'daily' | 'weekly' | 'monthly';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type ThemeMode = 'cream' | 'paper' | 'sage' | 'blush' | 'evening' | 'plum' | 'midnight';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  dueDate: string; // YYYY-MM-DD
  priority: PriorityLevel;
  category: string;
  tags: string[];
  listName: string;
  completed: boolean;
  completedAt?: string;
  isFocusPriority?: boolean;
  focusOrder?: number;
  subtasks: Subtask[];
  recurrence: RecurrenceType;
  goalId?: string;
  calendarEventId?: string;
  createdAt: string;
}

export type EventCategory = 'Routine' | 'Work' | 'Personal' | 'Health' | 'Social' | 'Learning' | 'Travel';

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  allDay?: boolean;
  category: EventCategory;
  color: string; // hex
  recurrence: RecurrenceType;
  reminderMinutes?: number;
  completed?: boolean;
  taskId?: string;
  location?: string;
}

export interface Habit {
  id: string;
  title: string;
  description?: string;
  category: string;
  color: string;
  scheduleType: 'daily' | 'weekdays' | 'custom';
  targetDays: number[]; // 0=Sun .. 6=Sat
  archived?: boolean;
  createdAt: string;
  logs: Record<string, boolean>; // YYYY-MM-DD -> true
}

export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  title: string;
  type: TransactionType;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  paymentMethod: string;
  notes?: string;
  recurring?: boolean;
}

export interface Budget {
  id: string;
  category: string;
  limit: number;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  color: string;
}

export type MoodType = 'radiant' | 'calm' | 'content' | 'reflective' | 'tired' | 'stressed';

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  mood: MoodType;
  gratitude: string[];
  prompt: string;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type BookStatus = 'want_to_read' | 'reading' | 'completed';

export interface BookHighlight {
  id: string;
  page?: number;
  text: string;
  note?: string;
  createdAt: string;
}

export interface ReadingSession {
  id: string;
  date: string;
  pagesRead: number;
  minutes?: number;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  status: BookStatus;
  totalPages: number;
  currentPage: number;
  rating?: number; // 1-5
  coverColor: string;
  genre: string;
  coverImage?: string;
  notes?: string;
  highlights: BookHighlight[];
  sessions: ReadingSession[];
  startedAt?: string;
  completedAt?: string;
}

export interface VisionItem {
  id: string;
  type: 'image' | 'affirmation' | 'note';
  content: string; // URL/dataURL or text
  caption?: string;
  category: string;
  x: number; // percentage or px on canvas
  y: number;
  width: number;
  height: number;
  color?: string;
  rotation?: number;
}

export interface VisionBoard {
  id: string;
  title: string;
  category: string;
  description?: string;
  items: VisionItem[];
  createdAt: string;
}

export interface Note {
  id: string;
  title: string;
  description?: string;
  content: string;
  category: string;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  color?: string;
  updatedAt: string;
  createdAt: string;
}

export interface GoalMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface Goal {
  id: string;
  title: string;
  description?: string;
  horizon: 'short_term' | 'long_term';
  category: string;
  targetDate: string;
  color: string;
  milestones: GoalMilestone[];
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface WeeklyReview {
  id: string;
  weekStart: string; // YYYY-MM-DD (Monday)
  bestMoment: string;
  whatWentWell: string;
  whatCouldImprove: string;
  nextWeekFocus: string;
  energyRating: number; // 1-5
  savedAt: string;
}

export interface UserProfile {
  firstName: string;
  lastName: string;
  initials: string;
  email: string;
  avatarUrl?: string;
  timezone: string;
  weekStart: 'monday' | 'sunday';
  dateFormat: 'MMM d, yyyy' | 'dd/MM/yyyy' | 'MM/dd/yyyy';
  currency: CurrencyCode;
  theme: ThemeMode;
  dailyReadingGoalPages: number;
  notifications: {
    morningBrief: boolean;
    habitReminders: boolean;
    eventAlerts: boolean;
    weeklyReviewPrompt: boolean;
  };
  customReflections: string[];
  onboardingCompleted: boolean;
  planName: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  route?: RouteId;
}

export interface WaterLog {
  id: string;
  date: string; // YYYY-MM-DD
  amountMl: number;
  createdAt: string;
}

export interface SleepLog {
  id: string;
  date: string; // YYYY-MM-DD (wake date)
  bedTime: string; // HH:mm
  wakeTime: string; // HH:mm
  durationMinutes: number;
  quality: number; // 1-5
}

export interface MeditationLog {
  id: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  pattern: string; // e.g. '4-6 Calm'
  completedCycles: number;
  createdAt: string;
}

export interface XpEvent {
  id: string;
  eventKey: string; // unique dedup key per user
  sourceType: 'task' | 'habit' | 'journal' | 'reading' | 'goal' | 'review' | 'water' | 'sleep' | 'meditation';
  sourceId: string;
  xpAmount: number;
  label: string;
  occurredOn: string; // YYYY-MM-DD
}

export type FlowIntensity = 'spotting' | 'light' | 'medium' | 'heavy';
export type CyclePhase = 'Menstrual' | 'Follicular' | 'Ovulation' | 'Luteal';

export interface CycleSettings {
  enabled: boolean;
  averageCycleLength: number; // user preference / fallback, default 28
  averagePeriodLength: number; // user preference / fallback, default 5
  manualNextPeriodDate?: string | null; // YYYY-MM-DD optional manual override
}

export interface PeriodLog {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string | null; // YYYY-MM-DD
  flowIntensity?: FlowIntensity | null;
  symptoms: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppState {
  profile: UserProfile;
  tasks: Task[];
  events: CalendarEvent[];
  habits: Habit[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  journalEntries: JournalEntry[];
  books: Book[];
  visionBoards: VisionBoard[];
  notes: Note[];
  goals: Goal[];
  weeklyReviews: WeeklyReview[];
  waterLogs: WaterLog[];
  sleepLogs: SleepLog[];
  meditationLogs: MeditationLog[];
  xpEvents: XpEvent[];
  cycleSettings: CycleSettings;
  periodLogs: PeriodLog[];
  notifications: NotificationItem[];
}

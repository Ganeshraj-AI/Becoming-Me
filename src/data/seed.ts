import type { AppState } from '../types';

export const DAILY_REFLECTIONS = [
  "Slow down. You're doing fine.",
  'Elegance is the art of choosing less, and loving it more.',
  'A quiet morning sets the rhythm for an intentional day.',
  'Progress is not a race; let today unfold at a human pace.',
  'Collect small moments of beauty alongside your accomplishments.',
  'Rest is part of the craft, never a detour from it.',
  'Begin with what matters most, and leave the rest for tomorrow.',
];

export const JOURNAL_PROMPTS = [
  'What small moment brought you genuine peace today?',
  'Which priority deserves your calm, undivided attention tomorrow?',
  'What are you learning to let go of this season?',
  'Describe a sensory detail from today you want to remember.',
  'Where did you show up for yourself without pressure?',
  'What would make tomorrow feel light and well-lived?',
];

export function createEmptyState(email = '', firstName = ''): AppState {
  const safeName = firstName.trim() || (email ? email.split('@')[0] : '');
  return {
    profile: {
      firstName: safeName || 'Friend',
      lastName: '',
      initials: (safeName.charAt(0) || 'B').toUpperCase(),
      email,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
      weekStart: 'monday',
      dateFormat: 'MMM d, yyyy',
      currency: 'INR',
      theme: 'cream',
      dailyReadingGoalPages: 25,
      notifications: {
        morningBrief: true,
        habitReminders: true,
        eventAlerts: true,
        weeklyReviewPrompt: true,
      },
      customReflections: [],
      onboardingCompleted: false,
      planName: 'Becoming Me Free',
    },
    tasks: [],
    events: [],
    habits: [],
    transactions: [],
    budgets: [],
    savingsGoals: [],
    journalEntries: [],
    books: [],
    visionBoards: [],
    notes: [],
    goals: [],
    weeklyReviews: [],
    waterLogs: [],
    sleepLogs: [],
    meditationLogs: [],
    xpEvents: [],
    cycleSettings: {
      enabled: false,
      averageCycleLength: 28,
      averagePeriodLength: 5,
      manualNextPeriodDate: null,
    },
    periodLogs: [],
    notifications: [],
  };
}

export type RitualTemplateId = 'freewrite' | 'morning' | 'evening' | 'gratitude';

export interface RitualTemplate {
  id: RitualTemplateId;
  label: string;
  body: string;
}

export const RITUAL_TEMPLATES: RitualTemplate[] = [
  {
    id: 'freewrite',
    label: 'Freewrite',
    body: '',
  },
  {
    id: 'morning',
    label: 'Morning Intention',
    body: [
      'Focus for today:',
      '',
      "One thing I'm looking forward to:",
      '',
      'How I want to show up:',
      '',
    ].join('\n'),
  },
  {
    id: 'evening',
    label: 'Evening Wind-Down',
    body: [
      'Best moment of today:',
      '',
      'What drained my energy:',
      '',
      'One small win:',
      '',
    ].join('\n'),
  },
  {
    id: 'gratitude',
    label: 'Gratitude',
    body: ['1. ', '2. ', '3. '].join('\n'),
  },
];

export type PromptCategory = 'Gratitude' | 'Clarity' | 'Letting Go' | 'Energy';

export const PROMPT_CATEGORIES: PromptCategory[] = ['Gratitude', 'Clarity', 'Letting Go', 'Energy'];

export const CATEGORIZED_PROMPTS: Record<PromptCategory, string[]> = {
  Gratitude: [
    'What small moment brought you genuine peace today?',
    'Who made your day a little lighter, even in passing?',
    'Describe one ordinary comfort you want to notice more often.',
    'What sensory detail from today do you want to remember?',
  ],
  Clarity: [
    'Which single priority deserves your calm attention tomorrow?',
    'What decision have you been overthinking that might be simpler than it feels?',
    'What would make tomorrow feel light and well-lived?',
    'Where did you feel most like yourself today?',
  ],
  'Letting Go': [
    'What are you learning to set down this season?',
    'What expectation are you carrying that you can soften tonight?',
    'What happened today that no longer deserves your energy tomorrow?',
    'Where can you offer yourself a little more patience?',
  ],
  Energy: [
    'What quietly restored your energy today?',
    'What drained you most—and how can you protect your space tomorrow?',
    'When did you feel calm, steady, or quietly excited today?',
    'What small rhythm would help you rest deeper tonight?',
  ],
};

/** Strip legacy literal markdown markers so snippets & read view always look clean */
export function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/^>\s?/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWords(text: string): number {
  const cleaned = stripMarkdown(text);
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export interface JournalPhotoRef {
  id: string;
  path: string; // private path in soleil-media bucket
  fallbackDataUrl?: string; // used only if storage bucket upload fails offline
  caption?: string;
  x?: number; // px offset from left inside photo canvas
  y?: number; // px offset from top inside photo canvas
  width?: number; // px width (120–340)
  rotation?: number; // degrees (-4 to +4)
}

export interface JournalLocalMeta {
  pinned?: boolean;
  photos?: JournalPhotoRef[];
}

const META_KEY = 'becoming_me_journal_meta_v1';

/** Compress any uploaded image into a crisp JPEG data URL (~40-120 KB) so Polaroids always render instantly. */
export async function compressImageToDataUrl(
  file: File,
  maxDimension = 720,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve('');
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(rawUrl);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function loadJournalMetaMap(): Record<string, JournalLocalMeta> {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveJournalMetaMap(map: Record<string, JournalLocalMeta>) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

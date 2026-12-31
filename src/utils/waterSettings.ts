export interface WaterSettings {
  goalGlasses: number;
  glassSizeMl: number;
}

const DEFAULT_WATER_SETTINGS: WaterSettings = {
  goalGlasses: 8,
  glassSizeMl: 250,
};

const WATER_SETTINGS_EVENT = 'bm-water-settings-changed';

function getKey(userKey?: string): string {
  return `becoming_me_water_settings_v1_${(userKey || 'local').toLowerCase()}`;
}

export function loadWaterSettings(userKey?: string): WaterSettings {
  try {
    const raw = localStorage.getItem(getKey(userKey));
    if (!raw) return DEFAULT_WATER_SETTINGS;
    const parsed = JSON.parse(raw);
    const goalGlasses = Number(parsed?.goalGlasses);
    const glassSizeMl = Number(parsed?.glassSizeMl);
    return {
      goalGlasses: Number.isFinite(goalGlasses) && goalGlasses >= 1 && goalGlasses <= 30 ? Math.round(goalGlasses) : DEFAULT_WATER_SETTINGS.goalGlasses,
      glassSizeMl: Number.isFinite(glassSizeMl) && glassSizeMl >= 50 && glassSizeMl <= 2000 ? Math.round(glassSizeMl) : DEFAULT_WATER_SETTINGS.glassSizeMl,
    };
  } catch {
    return DEFAULT_WATER_SETTINGS;
  }
}

export function saveWaterSettings(settings: WaterSettings, userKey?: string): void {
  try {
    localStorage.setItem(getKey(userKey), JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent(WATER_SETTINGS_EVENT, { detail: settings }));
  } catch {
    // ignore storage errors
  }
}

export function subscribeWaterSettings(cb: () => void): () => void {
  const handler = () => cb();
  window.addEventListener(WATER_SETTINGS_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(WATER_SETTINGS_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

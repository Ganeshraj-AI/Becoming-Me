/**
 * Cycles habits through cohesive Mediterranean nature & botanical illustrations
 * (flowers, lemons, coastal pines, sunlit coastline, cypress & dome)
 * matching the warm La Dolce Vita editorial aesthetic.
 */

export interface HabitVisualTheme {
  bg: string;
  pillBg: string;
  archBg: string;
  barFill: string;
  barTrack: string;
  badgeBg: string;
  art: string;
  lineColor: string;
  alt: string;
}

const NATURE_THEMES: HabitVisualTheme[] = [
  {
    bg: '#F3ECE0',
    pillBg: '#E4DFCE',
    archBg: '#E2E4D4',
    barFill: '#3C5541',
    barTrack: '#E0D9C8',
    badgeBg: '#3C5541',
    art: '/assets/illustrations/dashboard/lemon-branch.jpg',
    lineColor: '#C94F32',
    alt: 'Mediterranean lemon branch and olive leaves',
  },
  {
    bg: '#F9E8C4',
    pillBg: '#EED6A1',
    archBg: '#F1D69B',
    barFill: '#D49A30',
    barTrack: '#EBD4A4',
    badgeBg: '#C48A25',
    art: '/assets/illustrations/decorative/poppy-flower.jpg',
    lineColor: '#C94F32',
    alt: 'Terracotta Mediterranean poppy flower',
  },
  {
    bg: '#DCE6EE',
    pillBg: '#C6D7E5',
    archBg: '#C4D7E6',
    barFill: '#4A6E80',
    barTrack: '#C5D5E2',
    badgeBg: '#3C5C6E',
    art: '/assets/illustrations/decorative/coastal-pine.jpg',
    lineColor: '#4A6E80',
    alt: 'Coastal umbrella pine overlooking the sea',
  },
  {
    bg: '#F3ECE0',
    pillBg: '#E4DFCE',
    archBg: '#E5DFD2',
    barFill: '#C94F32',
    barTrack: '#E0D9C8',
    badgeBg: '#C94F32',
    art: '/assets/illustrations/dashboard/coastal-hero.jpg',
    lineColor: '#C94F32',
    alt: 'Sunlit Italian cliffside coastline and sea',
  },
  {
    bg: '#DCE6EE',
    pillBg: '#C6D7E5',
    archBg: '#C4D7E6',
    barFill: '#3C5541',
    barTrack: '#C5D5E2',
    badgeBg: '#3C5541',
    art: '/assets/illustrations/dashboard/baroque-dome.jpg',
    lineColor: '#3C5541',
    alt: 'Mediterranean cypress trees and coastal dome',
  },
];

export function getHabitArtwork(_title: string, _category: string, index: number, _hasCustomHabitArt = false): HabitVisualTheme {
  return NATURE_THEMES[index % NATURE_THEMES.length];
}

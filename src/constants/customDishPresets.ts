import React from 'react';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Path, Circle, Line } from 'react-native-svg';

export type CoverPresetKey =
  | 'sabaw'
  | 'adobo'
  | 'gisa'
  | 'prito'
  | 'gulay'
  | 'seafood'
  | 'itlog'
  | 'sizzling';

export interface CoverPreset {
  key: CoverPresetKey;
  label: string;
  icon: string;
  iconFamily?: 'ionicons' | 'mci';
  accentColor: string;
}

export const COVER_PRESETS: CoverPreset[] = [
  { key: 'sabaw', label: 'Sabaw', icon: 'water-outline', accentColor: '#0EA5E9' },
  { key: 'adobo', label: 'Adobo', icon: 'restaurant-outline', accentColor: '#B45309' },
  { key: 'gisa', label: 'Gisa', icon: 'flame-outline', accentColor: '#EA580C' },
  { key: 'prito', label: 'Prito', icon: 'pot-steam-outline', iconFamily: 'mci', accentColor: '#D97706' },
  { key: 'gulay', label: 'Gulay', icon: 'leaf-outline', accentColor: '#22C55E' },
  { key: 'seafood', label: 'Seafood', icon: 'fish-outline', accentColor: '#0284C7' },
  { key: 'itlog', label: 'Itlog', icon: 'egg-outline', accentColor: '#EAB308' },
  { key: 'sizzling', label: 'Sizzling', icon: 'bonfire-outline', accentColor: '#DC2626' },
];

export const DEFAULT_COVER_PRESET: CoverPreset = COVER_PRESETS[1]; // adobo

export function getCoverPreset(key?: string | null): CoverPreset {
  if (!key) return DEFAULT_COVER_PRESET;
  return COVER_PRESETS.find((p) => p.key === key) ?? DEFAULT_COVER_PRESET;
}

export function renderPresetIcon(
  preset: CoverPreset,
  size: number,
  color: string
) {
  if (preset.key === 'prito') {
    return React.createElement(
      Svg,
      { width: size, height: size, viewBox: '0 0 24 24', fill: 'none' },
      // Frying pan body
      React.createElement(Circle, {
        cx: 10,
        cy: 13,
        r: 6.5,
        stroke: color,
        strokeWidth: 2,
      }),
      // Handle
      React.createElement(Line, {
        x1: 14.8,
        y1: 8.2,
        x2: 20.5,
        y2: 2.5,
        stroke: color,
        strokeWidth: 2.4,
        strokeLinecap: 'round',
      }),
      // Inner sizzling curve / egg highlight
      React.createElement(Path, {
        d: 'M7.5 13c0-1.4 1.1-2.5 2.5-2.5',
        stroke: color,
        strokeWidth: 1.6,
        strokeLinecap: 'round',
      })
    );
  }
  if (preset.iconFamily === 'mci') {
    return React.createElement(MaterialCommunityIcons, {
      name: preset.icon as keyof typeof MaterialCommunityIcons.glyphMap,
      size,
      color,
    });
  }
  return React.createElement(Ionicons, {
    name: preset.icon as keyof typeof Ionicons.glyphMap,
    size,
    color,
  });
}

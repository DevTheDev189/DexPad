import { ref, computed, watch } from 'vue';
import {
  saveMediaItem,
  getMediaItem,
  deleteMediaItem,
  MEDIA_KEY_THEME_IMAGE,
  MEDIA_KEY_THEME_VIDEO,
} from '../utils/mediaStorage';

export type ThemeMode = 'auto' | 'light' | 'dark';
export type BackgroundType = 'waves' | 'orbs' | 'shapes' | 'static' | 'image' | 'video';

export interface ThemeConfig {
  mode: ThemeMode;
  accentColor: string;
  glassTint: number;
  glassBlur: number;
  backgroundType: BackgroundType;
  customImageUrl: string;
  customVideoUrl: string;
  lightbarColor: string;
  lightbarMatchAccent: boolean;
}

const STORAGE_KEY = 'controller_bridge_theme_config_v1';

export const CURATED_ACCENTS = [
  { name: 'Pastel Ice Blue', hex: '#7dd3fc', desc: 'Frosted pastel cyan with glowing specular highlights' },
  { name: 'Sky Cerulean', hex: '#0ea5e9', desc: 'Vibrant daytime sky' },
  { name: 'Electric Cyan', hex: '#06b6d4', desc: 'High-contrast glowing cyan' },
  { name: 'Ultraviolet', hex: '#a855f7', desc: 'Cosmic deep purple' },
  { name: 'Blossom Pink', hex: '#f472b6', desc: 'Pastel neon pink' },
  { name: 'Emerald Mint', hex: '#10b981', desc: 'Crisp vibrant green' },
  { name: 'Amber Gold', hex: '#f59e0b', desc: 'Warm golden glow' },
  { name: 'Crimson Rose', hex: '#f43f5e', desc: 'Striking ruby red' },
  { name: 'Obsidian Slate', hex: '#94a3b8', desc: 'Subtle titanium monochrome' },
];

const DEFAULT_CONFIG: ThemeConfig = {
  mode: 'auto',
  accentColor: '#7dd3fc',
  glassTint: 0.14,
  glassBlur: 28,
  backgroundType: 'waves',
  customImageUrl: '',
  customVideoUrl: '',
  lightbarColor: '#7dd3fc',
  lightbarMatchAccent: true,
};

function hexToRgb(hex: string): string {
  try {
    const clean = hex.replace('#', '').trim();
    if (clean.length === 3) {
      const r = parseInt(clean[0] + clean[0], 16) || 125;
      const g = parseInt(clean[1] + clean[1], 16) || 211;
      const b = parseInt(clean[2] + clean[2], 16) || 252;
      return `${r}, ${g}, ${b}`;
    }
    if (clean.length >= 6) {
      const r = parseInt(clean.substring(0, 2), 16) || 125;
      const g = parseInt(clean.substring(2, 4), 16) || 211;
      const b = parseInt(clean.substring(4, 6), 16) || 252;
      return `${r}, ${g}, ${b}`;
    }
  } catch {
    // fallback
  }
  return '125, 211, 252';
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  try {
    const clean = hex.replace('#', '').trim();
    let r = 125, g = 211, b = 252;
    if (clean.length === 3) {
      r = parseInt(clean[0] + clean[0], 16) || 125;
      g = parseInt(clean[1] + clean[1], 16) || 211;
      b = parseInt(clean[2] + clean[2], 16) || 252;
    } else if (clean.length >= 6) {
      r = parseInt(clean.substring(0, 2), 16) || 125;
      g = parseInt(clean.substring(2, 4), 16) || 211;
      b = parseInt(clean.substring(4, 6), 16) || 252;
    }
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  } catch {
    return { h: 199, s: 95, l: 74 };
  }
}

export function hslToRgbStr(h: number, s: number, l: number): string {
  const normH = ((h % 360) + 360) % 360;
  const normS = Math.max(0, Math.min(100, s)) / 100;
  const normL = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * normL - 1)) * normS;
  const x = c * (1 - Math.abs(((normH / 60) % 2) - 1));
  const m = normL - c / 2;

  let r1 = 0, g1 = 0, b1 = 0;
  if (normH < 60) { r1 = c; g1 = x; b1 = 0; }
  else if (normH < 120) { r1 = x; g1 = c; b1 = 0; }
  else if (normH < 180) { r1 = 0; g1 = c; b1 = x; }
  else if (normH < 240) { r1 = 0; g1 = x; b1 = c; }
  else if (normH < 300) { r1 = x; g1 = 0; b1 = c; }
  else { r1 = c; g1 = 0; b1 = x; }

  const r = Math.round((r1 + m) * 255);
  const g = Math.round((g1 + m) * 255);
  const b = Math.round((b1 + m) * 255);
  return `${r}, ${g}, ${b}`;
}

export function rgbStrToHex(rgbStr: string): string {
  const parts = rgbStr.split(',').map((p) => Math.max(0, Math.min(255, parseInt(p.trim(), 10) || 0)));
  const hex = ((1 << 24) + (parts[0] << 16) + (parts[1] << 8) + parts[2]).toString(16).slice(1);
  return `#${hex}`;
}

function getContrastTextColor(hex: string): string {
  try {
    const clean = hex.replace('#', '').trim();
    let r = 125, g = 211, b = 252;
    if (clean.length === 3) {
      r = parseInt(clean[0] + clean[0], 16) || 125;
      g = parseInt(clean[1] + clean[1], 16) || 211;
      b = parseInt(clean[2] + clean[2], 16) || 252;
    } else if (clean.length >= 6) {
      r = parseInt(clean.substring(0, 2), 16) || 125;
      g = parseInt(clean.substring(2, 4), 16) || 211;
      b = parseInt(clean.substring(4, 6), 16) || 252;
    }
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 165 ? '#0b1120' : '#ffffff';
  } catch {
    return '#ffffff';
  }
}

function loadInitialConfig(): ThemeConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_CONFIG };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Migrate legacy background types: remove sky/cosmic stock wallpapers
      if (parsed.backgroundType === 'sky' || parsed.backgroundType === 'cosmic') {
        parsed.backgroundType = 'waves';
      } else if (parsed.backgroundType === 'abstract') {
        parsed.backgroundType = 'shapes';
      }
      if (parsed.customImageUrl === '__indexeddb__') {
        parsed.customImageUrl = '';
      }
      if (parsed.customVideoUrl === '__indexeddb__') {
        parsed.customVideoUrl = '';
      }
      return { ...DEFAULT_CONFIG, ...parsed };
    }
  } catch (err) {
    console.warn('Failed to parse saved theme config:', err);
  }
  return { ...DEFAULT_CONFIG };
}

// Global reactive state shared across all components
const config = ref<ThemeConfig>(loadInitialConfig());
const systemIsDark = ref(false);

// Asynchronously hydrate 4K/8K media from IndexedDB (no file size quota)
async function initMediaStorage() {
  if (typeof window === 'undefined') return;
  try {
    const savedImage = await getMediaItem(MEDIA_KEY_THEME_IMAGE);
    if (savedImage) {
      config.value.customImageUrl = savedImage;
    } else if (config.value.customImageUrl && config.value.customImageUrl !== '__indexeddb__') {
      await saveMediaItem(MEDIA_KEY_THEME_IMAGE, config.value.customImageUrl);
    }

    const savedVideo = await getMediaItem(MEDIA_KEY_THEME_VIDEO);
    if (savedVideo) {
      config.value.customVideoUrl = savedVideo;
    } else if (config.value.customVideoUrl && config.value.customVideoUrl !== '__indexeddb__') {
      await saveMediaItem(MEDIA_KEY_THEME_VIDEO, config.value.customVideoUrl);
    }
  } catch (err) {
    console.warn('[useTheme] Error initializing media storage:', err);
  }
}

initMediaStorage();

if (typeof window !== 'undefined') {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  systemIsDark.value = mediaQuery.matches;

  mediaQuery.addEventListener('change', (e) => {
    systemIsDark.value = e.matches;
    applyThemeToDOM();
  });
}

const effectiveTheme = computed<'light' | 'dark'>(() => {
  if (config.value.mode === 'auto') {
    return systemIsDark.value ? 'dark' : 'light';
  }
  return config.value.mode;
});

let lastAppliedTheme: 'light' | 'dark' | null = null;
let themeTransitionTimer: ReturnType<typeof setTimeout> | null = null;

function applyThemeValues(root: HTMLElement, theme: 'light' | 'dark') {
  // Toggle class names on root
  root.classList.remove('theme-light', 'theme-dark');
  root.classList.add(`theme-${theme}`);

  // Dynamic CSS variables
  const rgb = hexToRgb(config.value.accentColor);
  root.style.setProperty('--accent-custom', config.value.accentColor);
  root.style.setProperty('--accent-custom-rgb', rgb);
  root.style.setProperty('--text-on-accent', getContrastTextColor(config.value.accentColor));
  root.style.setProperty('--glass-tint-val', config.value.glassTint.toString());
  root.style.setProperty('--glass-blur-val', `${config.value.glassBlur}px`);

  // Mathematical chromatic harmony skews derived dynamically from the user's accent color
  const hsl = hexToHsl(config.value.accentColor);
  const skew1Rgb = hslToRgbStr(hsl.h + 32, Math.min(100, hsl.s * 0.95), Math.max(28, Math.min(82, hsl.l * 0.92)));
  const skew2Rgb = hslToRgbStr(hsl.h - 35, Math.min(100, hsl.s * 0.90), Math.max(25, Math.min(78, hsl.l * 0.88)));
  const skew3Rgb = hslToRgbStr(hsl.h + 65, Math.min(100, hsl.s * 1.05), Math.max(30, Math.min(85, hsl.l * 0.95)));
  const skewDeepRgb = hslToRgbStr(hsl.h + 18, Math.min(100, hsl.s * 0.85), Math.max(14, Math.min(48, hsl.l * 0.45)));
  const compRgb = hslToRgbStr(hsl.h + 180, Math.min(100, hsl.s * 0.88), Math.max(30, Math.min(80, hsl.l * 0.90)));

  root.style.setProperty('--accent-skew-1', rgbStrToHex(skew1Rgb));
  root.style.setProperty('--accent-skew-1-rgb', skew1Rgb);
  root.style.setProperty('--accent-skew-2', rgbStrToHex(skew2Rgb));
  root.style.setProperty('--accent-skew-2-rgb', skew2Rgb);
  root.style.setProperty('--accent-skew-3', rgbStrToHex(skew3Rgb));
  root.style.setProperty('--accent-skew-3-rgb', skew3Rgb);
  root.style.setProperty('--accent-skew-deep', rgbStrToHex(skewDeepRgb));
  root.style.setProperty('--accent-skew-deep-rgb', skewDeepRgb);
  root.style.setProperty('--accent-skew-complement', rgbStrToHex(compRgb));
  root.style.setProperty('--accent-complement', rgbStrToHex(compRgb));
  root.style.setProperty('--accent-complement-rgb', compRgb);

  // Contrast-safe text accent (deep rich tone in Light Mode, bright luminous tone in Dark Mode)
  const textL = theme === 'light' ? Math.min(38, Math.max(24, hsl.l * 0.52)) : Math.max(68, Math.min(84, hsl.l));
  const textS = theme === 'light' ? Math.min(100, Math.max(65, hsl.s)) : hsl.s;
  const accentTextRgb = hslToRgbStr(hsl.h, textS, textL);
  root.style.setProperty('--accent-text', rgbStrToHex(accentTextRgb));
  root.style.setProperty('--accent-text-rgb', accentTextRgb);
}

function applyThemeToDOM() {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const theme = effectiveTheme.value;
  const isModeSwitch = lastAppliedTheme !== null && lastAppliedTheme !== theme;
  lastAppliedTheme = theme;

  if (isModeSwitch) {
    root.classList.add('theme-transitioning');
    // Force style recalc so the transition class is active before theme vars change
    void root.offsetWidth;
    if (themeTransitionTimer) clearTimeout(themeTransitionTimer);
    themeTransitionTimer = setTimeout(() => {
      root.classList.remove('theme-transitioning');
    }, 2500);
  }

  applyThemeValues(root, theme);
}

// Save & apply on every modification
watch(
  config,
  (newVal) => {
    if (typeof window !== 'undefined') {
      // 1. Persist large media to IndexedDB with zero file size limits
      if (newVal.customImageUrl && newVal.customImageUrl !== '__indexeddb__') {
        saveMediaItem(MEDIA_KEY_THEME_IMAGE, newVal.customImageUrl);
      } else if (!newVal.customImageUrl) {
        deleteMediaItem(MEDIA_KEY_THEME_IMAGE);
      }

      if (newVal.customVideoUrl && newVal.customVideoUrl !== '__indexeddb__') {
        saveMediaItem(MEDIA_KEY_THEME_VIDEO, newVal.customVideoUrl);
      } else if (!newVal.customVideoUrl) {
        deleteMediaItem(MEDIA_KEY_THEME_VIDEO);
      }

      // 2. Persist clean theme metadata to localStorage without payload
      try {
        const cleanConfig = {
          ...newVal,
          customImageUrl: newVal.customImageUrl ? '__indexeddb__' : '',
          customVideoUrl: newVal.customVideoUrl ? '__indexeddb__' : '',
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanConfig));
      } catch (err) {
        console.warn('Could not save theme config to localStorage:', err);
      }
    }
    applyThemeToDOM();
  },
  { deep: true, immediate: true }
);

watch(effectiveTheme, () => {
  applyThemeToDOM();
});

export function hexToRgbTuple(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '').replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 0,
      g: parseInt(clean[1] + clean[1], 16) || 0,
      b: parseInt(clean[2] + clean[2], 16) || 0,
    };
  }
  if (clean.length >= 6) {
    return {
      r: parseInt(clean.substring(0, 2), 16) || 0,
      g: parseInt(clean.substring(2, 4), 16) || 0,
      b: parseInt(clean.substring(4, 6), 16) || 0,
    };
  }
  return { r: 125, g: 211, b: 252 };
}

export function useTheme() {
  const effectiveLightbarColor = computed(() =>
    config.value.lightbarMatchAccent ? config.value.accentColor : config.value.lightbarColor
  );

  const setLightbarColor = (hex: string) => {
    config.value.lightbarColor = hex;
    config.value.lightbarMatchAccent = false;
  };

  const setLightbarMatchAccent = (match: boolean) => {
    config.value.lightbarMatchAccent = match;
  };
  const setMode = (mode: ThemeMode) => {
    config.value.mode = mode;
  };

  const setAccentColor = (hex: string) => {
    config.value.accentColor = hex;
  };

  const setGlassTint = (val: number) => {
    config.value.glassTint = Math.max(0, Math.min(0.5, val));
  };

  const setGlassBlur = (val: number) => {
    config.value.glassBlur = Math.max(8, Math.min(60, val));
  };

  const setBackgroundType = (type: BackgroundType) => {
    config.value.backgroundType = type;
  };

  const setCustomImageUrl = (url: string) => {
    config.value.customImageUrl = url;
    config.value.backgroundType = 'image';
    if (url) {
      saveMediaItem(MEDIA_KEY_THEME_IMAGE, url);
    } else {
      deleteMediaItem(MEDIA_KEY_THEME_IMAGE);
    }
  };

  const setCustomVideoUrl = (url: string) => {
    config.value.customVideoUrl = url;
    config.value.backgroundType = 'video';
    if (url) {
      saveMediaItem(MEDIA_KEY_THEME_VIDEO, url);
    } else {
      deleteMediaItem(MEDIA_KEY_THEME_VIDEO);
    }
  };

  const applyGlassPreset = () => {
    deleteMediaItem(MEDIA_KEY_THEME_IMAGE);
    deleteMediaItem(MEDIA_KEY_THEME_VIDEO);
    config.value = {
      mode: 'dark',
      accentColor: '#7dd3fc',
      glassTint: 0.16,
      glassBlur: 28,
      backgroundType: 'waves',
      customImageUrl: '',
      customVideoUrl: '',
      lightbarColor: '#7dd3fc',
      lightbarMatchAccent: true,
    };
  };

  const resetDefaults = () => {
    deleteMediaItem(MEDIA_KEY_THEME_IMAGE);
    deleteMediaItem(MEDIA_KEY_THEME_VIDEO);
    config.value = { ...DEFAULT_CONFIG };
  };

  return {
    config,
    effectiveTheme,
    effectiveLightbarColor,
    systemIsDark,
    setMode,
    setAccentColor,
    setLightbarColor,
    setLightbarMatchAccent,
    setGlassTint,
    setGlassBlur,
    setBackgroundType,
    setCustomImageUrl,
    setCustomVideoUrl,
    applyGlassPreset,
    resetDefaults,
    applyThemeToDOM,
  };
}

import { ref, computed, watch } from 'vue';
import type { Profile, ControllerControlId, ButtonBinding, StickConfig, TrackpadConfig, LightbarConfig, OutputMode, XInputLayout } from '../types/keymap';
import { DEFAULT_TRACKPAD_CONFIG, DEFAULT_LIGHTBAR_CONFIG } from '../types/keymap';
import { GAMES_DATABASE } from '../data/gamesDatabase';
import { fetchBestCommunityProfile, searchGames } from '../services/gameDiscoveryService';
import { cacheGameCover, getCachedGameCover } from '../utils/coverCache';

const STORAGE_KEY = 'dexpad_profiles_v2';
const LEGACY_STORAGE_KEY = 'dexpad_profiles_v1';
const ACTIVE_SLOT_KEY = 'dexpad_active_slot_v1';

const INITIAL_PROFILES: Profile[] = [
  // 0: Minecraft (Only Built-in Preset)
  {
    slot: 0,
    name: 'Minecraft',
    gameTitle: 'Minecraft',
    coverUrl: 'https://media.rawg.io/media/games/b4e/b4e4c73d5aa4ec66bbf75375c4847a2b.jpg',
    genre: 'Sandbox / Survival',
    description: 'WASD walking, mouse camera, space jump, shift sneak, Q drop item, E inventory.',
    sticks: {
      left: {
        mode: 'digital_keys',
        deadzone: 180,
        up: 'w',
        down: 's',
        left: 'a',
        right: 'd',
      },
      right: {
        mode: 'mouse',
        deadzone: 45,
        sensitivity: 1.35,
        curve: 'exponential',
        invert_y: false,
      },
    },
    trackpad: { ...DEFAULT_TRACKPAD_CONFIG },
    buttons: {
      a: { type: 'key', code: 'KEY_SPACE' },
      b: { type: 'key', code: 'KEY_LEFT_SHIFT' },
      x: { type: 'key', code: 'q' },
      y: { type: 'key', code: 'e' },
      l1: { type: 'mouse_scroll', delta: 1, repeat_ms: 0 },
      r1: { type: 'mouse_scroll', delta: -1, repeat_ms: 0 },
      l4: { type: 'key', code: 'KEY_LEFT_CTRL' },
      r4: { type: 'key', code: 'KEY_SPACE' },
      l2: { type: 'mouse_button', code: 'MOUSE_RIGHT', threshold: 40 },
      r2: { type: 'mouse_button', code: 'MOUSE_LEFT', threshold: 40 },
      l3: { type: 'key', code: 'KEY_LEFT_CTRL' },
      r3: { type: 'key', code: 'f' },
      dpad_up: { type: 'key', code: 'KEY_F5' },
      dpad_down: { type: 'key', code: 'KEY_F3' },
      dpad_left: { type: 'key', code: '1' },
      dpad_right: { type: 'key', code: 't' },
      menu: { type: 'key', code: 'KEY_ESC' },
      options: { type: 'key', code: 'KEY_RETURN' },
      home: { type: 'key', code: 'KEY_TAB' },
    },
  },
];

const REMOVED_LEGACY_PRESETS = new Set(['cyberpunk 2077', 'hollow knight', 'desktop mouse']);

function hydrateProfileList(list: Profile[]): Profile[] {
  return list.map((p: Profile, i: number) => {
    let cover = p.coverUrl;
    if (!cover || cover.includes('wikimedia.org')) {
      const defaultGame = INITIAL_PROFILES.find((init) => init.name.toLowerCase() === p.name.toLowerCase());
      if (defaultGame) {
        cover = defaultGame.coverUrl;
      } else if (p.name.toLowerCase().includes('minecraft')) {
        cover = 'https://media.rawg.io/media/games/b4e/b4e4c73d5aa4ec66bbf75375c4847a2b.jpg';
      }
    }
    return {
      ...p,
      slot: i,
      coverUrl: getCachedGameCover(p.name, cover),
    };
  });
}

function loadSavedProfiles(): Profile[] {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return hydrateProfileList(parsed);
      }
    }

    // One-time migration from v1: drop built-in non-Minecraft presets while keeping user-added games
    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const parsed = JSON.parse(rawV1);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const kept = parsed.filter((p: Profile) => !REMOVED_LEGACY_PRESETS.has((p.name || '').toLowerCase()));
        if (kept.length > 0) {
          return hydrateProfileList(kept);
        }
      }
    }
  } catch (e) {
    console.warn('Failed to load profiles from disk:', e);
  }
  return JSON.parse(JSON.stringify(INITIAL_PROFILES));
}

function loadSavedActiveSlot(): number {
  try {
    const raw = localStorage.getItem(ACTIVE_SLOT_KEY);
    if (raw !== null) {
      const num = parseInt(raw, 10);
      if (!isNaN(num) && num >= 0) return num;
    }
  } catch {
    // fallback
  }
  return 0;
}

export function useProfiles() {
  const profiles = ref<Profile[]>(loadSavedProfiles());
  const activeSlot = ref(loadSavedActiveSlot());
  const selectedControl = ref<ControllerControlId | null>('a');
  const hoveredControl = ref<ControllerControlId | null>(null);
  const isDirty = ref(false);

  // Keep active slot safely within bounds
  if (activeSlot.value >= profiles.value.length) {
    activeSlot.value = 0;
  }

  // Persistent disk sync
  watch(
    profiles,
    (updated) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch (e) {
        console.warn('Failed to save profiles to disk:', e);
      }
    },
    { deep: true }
  );

  watch(activeSlot, (newSlot) => {
    try {
      localStorage.setItem(ACTIVE_SLOT_KEY, String(newSlot));
    } catch (e) {
      console.warn('Failed to save active slot to disk:', e);
    }
  });

  const activeProfile = computed<Profile>(() => {
    return profiles.value[activeSlot.value] || profiles.value[0];
  });

  const selectSlot = (slot: number) => {
    if (slot >= 0 && slot < profiles.value.length) {
      activeSlot.value = slot;
    }
  };

  const addGameProfile = (entry: {
    name: string;
    gameTitle?: string;
    steamAppId?: string;
    coverUrl?: string;
    genre?: string;
    description?: string;
    defaultProfile?: Partial<Profile>;
  }): number => {
    // Check if game is already in library
    const existingIndex = profiles.value.findIndex(
      (p) => p.name.toLowerCase() === entry.name.toLowerCase() ||
             (entry.gameTitle && p.gameTitle?.toLowerCase() === entry.gameTitle.toLowerCase())
    );

    if (existingIndex !== -1) {
      // Game already in library, just select it!
      activeSlot.value = existingIndex;
      return existingIndex;
    }

    const newSlot = profiles.value.length;
    let newProfile: Profile;

    if (entry.defaultProfile && entry.defaultProfile.buttons && entry.defaultProfile.sticks) {
      // Use pre-configured layout
      newProfile = {
        slot: newSlot,
        name: entry.name,
        gameTitle: entry.gameTitle || entry.name,
        steamAppId: entry.steamAppId,
        coverUrl: entry.coverUrl,
        genre: entry.genre || 'Action',
        description: entry.description || '',
        sticks: JSON.parse(JSON.stringify(entry.defaultProfile.sticks)),
        buttons: JSON.parse(JSON.stringify(entry.defaultProfile.buttons)),
      };
    } else {
      // Blank mapping by default as requested
      newProfile = {
        slot: newSlot,
        name: entry.name,
        gameTitle: entry.gameTitle || entry.name,
        steamAppId: entry.steamAppId,
        coverUrl: entry.coverUrl,
        genre: entry.genre || 'General',
        description: entry.description || 'Blank controller mapping ready for custom configuration.',
        sticks: {
          left: { mode: 'none', deadzone: 100 },
          right: { mode: 'none', deadzone: 100 },
        },
        trackpad: { ...DEFAULT_TRACKPAD_CONFIG },
        buttons: {},
      };
    }

    profiles.value.push(newProfile);
    activeSlot.value = newSlot;
    isDirty.value = true;

    // Cache cover image to disk asynchronously
    if (entry.coverUrl) {
      cacheGameCover(entry.name, entry.coverUrl).then((cached) => {
        newProfile.coverUrl = cached;
      });
    }

    return newSlot;
  };

  const removeProfile = (slot: number) => {
    if (profiles.value.length <= 1) return; // keep at least 1
    profiles.value.splice(slot, 1);
    profiles.value.forEach((p, idx) => {
      p.slot = idx;
    });
    if (activeSlot.value >= profiles.value.length) {
      activeSlot.value = profiles.value.length - 1;
    }
    isDirty.value = true;
  };

  const renameProfile = (slot: number, name: string) => {
    if (profiles.value[slot]) {
      profiles.value[slot].name = name;
      isDirty.value = true;
    }
  };

  const setProfileInSlot = (slot: number, profile: Profile) => {
    profiles.value[slot] = {
      ...profile,
      slot,
    };
    isDirty.value = true;
  };

  const updateButtonBinding = (controlId: string, binding: ButtonBinding) => {
    if (!activeProfile.value.buttons) {
      activeProfile.value.buttons = {};
    }
    activeProfile.value.buttons[controlId] = { ...binding };
    isDirty.value = true;
  };

  const updateStickConfig = (stick: 'left' | 'right', config: StickConfig) => {
    activeProfile.value.sticks[stick] = { ...config };
    isDirty.value = true;
  };

  const updateTrackpadConfig = (config: TrackpadConfig) => {
    activeProfile.value.trackpad = { ...config };
    isDirty.value = true;
  };

  const updateLightbarConfig = (config: LightbarConfig) => {
    activeProfile.value.lightbar = { ...config };
    isDirty.value = true;
  };

  const updateOutputMode = (mode: OutputMode) => {
    activeProfile.value.outputMode = mode;
    isDirty.value = true;
  };

  const updateXInputLayout = (layout: XInputLayout) => {
    activeProfile.value.xinputLayout = layout;
    isDirty.value = true;
  };

  const markClean = () => {
    isDirty.value = false;
  };

  const resetProfileToDefault = async (
    slot: number
  ): Promise<{ source: 'coded' | 'steam' | 'blank'; name: string } | null> => {
    const target = profiles.value[slot];
    if (!target) return null;

    const titleLower = (target.gameTitle || target.name || '').trim().toLowerCase();

    // 1. Check coded-in presets (INITIAL_PROFILES / GAMES_DATABASE)
    const initialMatch = INITIAL_PROFILES.find(
      (p) =>
        p.name.trim().toLowerCase() === titleLower ||
        (p.gameTitle && p.gameTitle.trim().toLowerCase() === titleLower)
    );
    const dbMatch = GAMES_DATABASE.find((g) => g.name.trim().toLowerCase() === titleLower);
    const codedPreset = initialMatch || dbMatch?.defaultProfile;

    if (codedPreset && codedPreset.sticks && codedPreset.buttons) {
      target.sticks = JSON.parse(JSON.stringify(codedPreset.sticks));
      target.trackpad = codedPreset.trackpad
        ? JSON.parse(JSON.stringify(codedPreset.trackpad))
        : { ...DEFAULT_TRACKPAD_CONFIG };
      target.lightbar = codedPreset.lightbar
        ? JSON.parse(JSON.stringify(codedPreset.lightbar))
        : { ...DEFAULT_LIGHTBAR_CONFIG };
      target.buttons = JSON.parse(JSON.stringify(codedPreset.buttons));
      isDirty.value = true;
      return { source: 'coded', name: target.name };
    }

    // 2. Try pulling community layout from SteamInputDB (using stored or discovered Steam App ID)
    let steamAppId = target.steamAppId;
    if (!steamAppId && titleLower) {
      try {
        const matches = await searchGames(target.gameTitle || target.name);
        const exact = matches.find((m) => m.name.trim().toLowerCase() === titleLower) || matches[0];
        if (exact?.steamAppId) {
          steamAppId = exact.steamAppId;
          target.steamAppId = steamAppId;
        }
      } catch {
        // Offline or discovery failed - fall through to blank reset
      }
    }

    if (steamAppId) {
      const steamLayout = await fetchBestCommunityProfile(steamAppId);
      if (steamLayout && (steamLayout.buttons || steamLayout.sticks)) {
        target.sticks = steamLayout.sticks
          ? JSON.parse(JSON.stringify(steamLayout.sticks))
          : {
              left: { mode: 'none', deadzone: 100 },
              right: { mode: 'none', deadzone: 100 },
            };
        target.trackpad = { ...DEFAULT_TRACKPAD_CONFIG };
        target.lightbar = { ...DEFAULT_LIGHTBAR_CONFIG };
        target.buttons = steamLayout.buttons ? JSON.parse(JSON.stringify(steamLayout.buttons)) : {};
        isDirty.value = true;
        return { source: 'steam', name: target.name };
      }
    }

    // 3. Fallback: no programmed default or Steam layout found -> reset everything cleanly
    target.sticks = {
      left: { mode: 'none', deadzone: 100 },
      right: { mode: 'none', deadzone: 100 },
    };
    target.trackpad = { ...DEFAULT_TRACKPAD_CONFIG };
    target.lightbar = { ...DEFAULT_LIGHTBAR_CONFIG };
    target.buttons = {};
    isDirty.value = true;
    return { source: 'blank', name: target.name };
  };

  const exportCurrentProfileJson = (): string => {
    return JSON.stringify(activeProfile.value, null, 2);
  };

  const importProfileJson = (jsonStr: string): boolean => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (parsed && typeof parsed.name === 'string' && parsed.sticks && parsed.buttons) {
        profiles.value[activeSlot.value] = {
          ...parsed,
          slot: activeSlot.value,
        };
        isDirty.value = true;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  return {
    profiles,
    activeSlot,
    activeProfile,
    selectedControl,
    hoveredControl,
    isDirty,
    selectSlot,
    addGameProfile,
    removeProfile,
    renameProfile,
    setProfileInSlot,
    updateButtonBinding,
    updateStickConfig,
    updateTrackpadConfig,
    updateLightbarConfig,
    updateOutputMode,
    updateXInputLayout,
    resetProfileToDefault,
    markClean,
    exportCurrentProfileJson,
    importProfileJson,
  };
}

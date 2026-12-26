<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import type { ControllerControlId, ButtonBinding, StickConfig, TrackpadConfig, LightbarConfig } from '../types/keymap';
import { formatButtonBindingSummary } from '../types/keymap';
import type { PlatformLegendMode } from '../types/controllers';
import CosmicIcon from './CosmicIcon.vue';
import ControllerButtonIcon from './ControllerButtonIcon.vue';

interface MappingRowItem {
  id: ControllerControlId;
  name: string;
  category: 'Face Buttons' | 'Bumpers & Triggers' | 'D-Pad' | 'Thumbsticks' | 'System';
  description: string;
  isStick?: boolean;
  isDpadUnified?: boolean;
}

const props = withDefaults(
  defineProps<{
    selectedControl: ControllerControlId | null;
    buttons: Record<string, ButtonBinding>;
    leftStick: StickConfig;
    rightStick: StickConfig;
    trackpadConfig?: TrackpadConfig;
    lightbarConfig?: LightbarConfig;
    themeAccent?: string;
    platformMode?: PlatformLegendMode;
    isResetting?: boolean;
  }>(),
  {
    platformMode: 'playstation',
  }
);

const emit = defineEmits<{
  (e: 'select-control', id: ControllerControlId): void;
  (e: 'rebind', id: ControllerControlId): void;
  (e: 'clear-binding', id: ControllerControlId): void;
  (e: 'configure-stick', id: 'left_stick' | 'right_stick'): void;
  (e: 'configure-dpad'): void;
  (e: 'configure-trackpad'): void;
  (e: 'reset-default'): void;
}>();

const searchQuery = ref('');
const rowElements = ref<Record<string, HTMLElement | null>>({});

const getControlName = (id: ControllerControlId, fallback: string): string => {
  const mode = props.platformMode;
  if (mode === 'eightbitdo' || mode === 'nintendo') {
    switch (id) {
      case 'a': return 'B Button';
      case 'b': return 'A Button';
      case 'x': return 'Y Button';
      case 'y': return 'X Button';
      case 'l1': return 'L1 Bumper';
      case 'r1': return 'R1 Bumper';
      case 'l4': return 'L4 Extra Bumper';
      case 'r4': return 'R4 Extra Bumper';
      case 'l2': return 'L2 Trigger';
      case 'r2': return 'R2 Trigger';
      case 'l3': return 'L3 (Left Stick Press)';
      case 'r3': return 'R3 (Right Stick Press)';
      case 'menu': return 'Plus (+)';
      case 'options': return 'Minus (-)';
      case 'home': return 'Home Button';
      case 'dpad_up': return 'D-Pad Up';
      case 'dpad_down': return 'D-Pad Down';
      case 'dpad_left': return 'D-Pad Left';
      case 'dpad_right': return 'D-Pad Right';
    }
  } else if (mode === 'playstation') {
    switch (id) {
      case 'a': return 'Cross Button';
      case 'b': return 'Circle Button';
      case 'x': return 'Square Button';
      case 'y': return 'Triangle Button';
      case 'l1': return 'L1 Shoulder';
      case 'r1': return 'R1 Shoulder';
      case 'l4': return 'L4 Bumper';
      case 'r4': return 'R4 Bumper';
      case 'l2': return 'L2 Trigger';
      case 'r2': return 'R2 Trigger';
      case 'l3': return 'L3 Press';
      case 'r3': return 'R3 Press';
      case 'menu': return 'Options';
      case 'options': return 'Share';
      case 'home': return 'PS Button';
      case 'touchpad': return 'Touchpad';
      case 'dpad_up': return 'D-Pad Up';
      case 'dpad_down': return 'D-Pad Down';
      case 'dpad_left': return 'D-Pad Left';
      case 'dpad_right': return 'D-Pad Right';
    }
  } else {
    // Default Xbox
    switch (id) {
      case 'a': return 'A Button';
      case 'b': return 'B Button';
      case 'x': return 'X Button';
      case 'y': return 'Y Button';
      case 'l1': return 'LB (Left Bumper)';
      case 'r1': return 'RB (Right Bumper)';
      case 'l4': return 'L4 Extra Bumper';
      case 'r4': return 'R4 Extra Bumper';
      case 'l2': return 'LT (Left Trigger)';
      case 'r2': return 'RT (Right Trigger)';
      case 'l3': return 'LS Press';
      case 'r3': return 'RS Press';
      case 'menu': return 'Menu';
      case 'options': return 'View';
      case 'home': return 'Home / Guide';
      case 'dpad_up': return 'D-Pad Up';
      case 'dpad_down': return 'D-Pad Down';
      case 'dpad_left': return 'D-Pad Left';
      case 'dpad_right': return 'D-Pad Right';
    }
  }
  return fallback;
};

const tableItems = computed<MappingRowItem[]>(() => {
  const items: MappingRowItem[] = [
    // Face Buttons
    { id: 'a', name: getControlName('a', 'A Button'), category: 'Face Buttons', description: 'Primary Action / Jump' },
    { id: 'b', name: getControlName('b', 'B Button'), category: 'Face Buttons', description: 'Secondary Action / Crouch' },
    { id: 'x', name: getControlName('x', 'X Button'), category: 'Face Buttons', description: 'Interact / Reload' },
    { id: 'y', name: getControlName('y', 'Y Button'), category: 'Face Buttons', description: 'Inventory / Switch Weapon' },

    // Bumpers & Triggers
    { id: 'l1', name: getControlName('l1', 'L1 Bumper'), category: 'Bumpers & Triggers', description: 'Left Shoulder Bumper' },
    { id: 'r1', name: getControlName('r1', 'R1 Bumper'), category: 'Bumpers & Triggers', description: 'Right Shoulder Bumper' },
  ];

  if (props.platformMode === 'eightbitdo') {
    items.push(
      { id: 'l4', name: getControlName('l4', 'L4 Extra Bumper'), category: 'Bumpers & Triggers', description: 'Quick-Access Mini Bumper' },
      { id: 'r4', name: getControlName('r4', 'R4 Extra Bumper'), category: 'Bumpers & Triggers', description: 'Quick-Access Mini Bumper' }
    );
  }

  items.push(
    { id: 'l2', name: getControlName('l2', 'L2 Trigger'), category: 'Bumpers & Triggers', description: 'Left Analog Trigger' },
    { id: 'r2', name: getControlName('r2', 'R2 Trigger'), category: 'Bumpers & Triggers', description: 'Right Analog Trigger' },

    // Thumbsticks
    { id: 'left_stick', name: 'Left Stick', category: 'Thumbsticks', description: 'Digital Movement / WASD', isStick: true },
    { id: 'right_stick', name: 'Right Stick', category: 'Thumbsticks', description: 'Precision Mouse Pointer', isStick: true },
    { id: 'l3', name: getControlName('l3', 'L3 Click'), category: 'Thumbsticks', description: 'Left Stick Click' },
    { id: 'r3', name: getControlName('r3', 'R3 Click'), category: 'Thumbsticks', description: 'Right Stick Click' },

    // D-Pad
    { id: 'dpad_up', name: getControlName('dpad_up', 'D-Pad Up'), category: 'D-Pad', description: 'Directional Up' },
    { id: 'dpad_down', name: getControlName('dpad_down', 'D-Pad Down'), category: 'D-Pad', description: 'Directional Down' },
    { id: 'dpad_left', name: getControlName('dpad_left', 'D-Pad Left'), category: 'D-Pad', description: 'Directional Left' },
    { id: 'dpad_right', name: getControlName('dpad_right', 'D-Pad Right'), category: 'D-Pad', description: 'Directional Right' },

    // System
    { id: 'menu', name: getControlName('menu', 'Plus (+)'), category: 'System', description: 'Pause / Menu' },
    { id: 'options', name: getControlName('options', 'Minus (-)'), category: 'System', description: 'Map / Select' },
    { id: 'home', name: getControlName('home', 'Home Button'), category: 'System', description: 'Hardware Profile Cycle' }
  );

  if (props.platformMode === 'playstation') {
    items.push(
      {
        id: 'touchpad',
        name: 'Touchpad',
        category: 'System',
        description: 'Touchpad Click / Surface',
      },
      {
        id: 'lightbar',
        name: 'PS5 Lightbar',
        category: 'System',
        description: 'DualSense LED Bar Color',
      }
    );
  }

  return items;
});

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return tableItems.value;
  return tableItems.value.filter(
    (item) =>
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q)
  );
});

const setRowRef = (id: string, el: any) => {
  if (el) {
    rowElements.value[id] = el;
  }
};

watch(
  () => props.selectedControl,
  (newId) => {
    if (!newId) return;
    nextTick(() => {
      const el = rowElements.value[newId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }
);

const getMappingDisplay = (item: MappingRowItem): string => {
  if (item.isStick) {
    const s = item.id === 'left_stick' ? props.leftStick : props.rightStick;
    if (s.mode === 'mouse') {
      const sens = s.sensitivity ?? 1.0;
      return `Mouse Pointer (${sens.toFixed(1)}x)`;
    }
    if (s.mode === 'digital_keys') {
      const u = s.up ? s.up.replace(/^KEY_/, '') : 'W';
      const d = s.down ? s.down.replace(/^KEY_/, '') : 'S';
      const l = s.left ? s.left.replace(/^KEY_/, '') : 'A';
      const r = s.right ? s.right.replace(/^KEY_/, '') : 'D';
      return `${u} ${l} ${d} ${r}`;
    }
    return 'Disabled';
  }

  if (item.isDpadUnified) {
    const clean = (c?: string) => (c ? c.replace(/^KEY_/, '').replace(/_/g, ' ') : '');
    const u = clean(props.buttons['dpad_up']?.code);
    const d = clean(props.buttons['dpad_down']?.code);
    const l = clean(props.buttons['dpad_left']?.code);
    const r = clean(props.buttons['dpad_right']?.code);

    if (u.toLowerCase() === 'w' && d.toLowerCase() === 's' && l.toLowerCase() === 'a' && r.toLowerCase() === 'd') {
      return 'WASD Movement';
    }
    if (u.includes('UP') && d.includes('DOWN') && l.includes('LEFT') && r.includes('RIGHT')) {
      return 'Arrow Keys';
    }
    if (u || d || l || r) {
      return `${u || '-'} • ${l || '-'} • ${d || '-'} • ${r || '-'}`;
    }
    return 'Unmapped';
  }

  if (item.id === 'touchpad') {
    if (props.trackpadConfig && !props.trackpadConfig.enabled) {
      return 'Disabled';
    }
    const sens = props.trackpadConfig?.sensitivity ?? 1.25;
    return `Pointer (${sens.toFixed(1)}x)`;
  }

  if (item.id === 'lightbar') {
    const lb = props.lightbarConfig;
    if (!lb || lb.matchTheme) return 'Match Theme';
    const hex = (lb.color || '#7dd3fc').toLowerCase();
    if (hex === '#000000') return 'Off';
    const names: Record<string, string> = {
      '#7dd3fc': 'Ice Blue',
      '#0070d1': 'PlayStation',
      '#06b6d4': 'Cyan',
      '#a855f7': 'Violet',
      '#f472b6': 'Blossom Pink',
      '#10b981': 'Emerald',
      '#f59e0b': 'Amber',
      '#f43f5e': 'Crimson',
      '#ffffff': 'White',
    };
    return names[hex] || hex.toUpperCase();
  }

  const b = props.buttons[item.id];
  return formatButtonBindingSummary(b);
};

const lightbarDisplayHex = computed(() => {
  if (!props.lightbarConfig || props.lightbarConfig.matchTheme) {
    return props.themeAccent || '#7dd3fc';
  }
  return props.lightbarConfig.color || '#7dd3fc';
});

const isMapped = (item: MappingRowItem): boolean => {
  if (item.isStick) {
    const s = item.id === 'left_stick' ? props.leftStick : props.rightStick;
    return s.mode !== 'none';
  }
  if (item.id === 'touchpad') return props.trackpadConfig ? props.trackpadConfig.enabled : true;
  if (item.id === 'lightbar') {
    return props.lightbarConfig
      ? props.lightbarConfig.matchTheme || props.lightbarConfig.color.toLowerCase() !== '#000000'
      : true;
  }
  if (item.isDpadUnified) {
    return Boolean(
      (props.buttons['dpad_up'] && props.buttons['dpad_up'].type !== 'none') ||
      (props.buttons['dpad_down'] && props.buttons['dpad_down'].type !== 'none') ||
      (props.buttons['dpad_left'] && props.buttons['dpad_left'].type !== 'none') ||
      (props.buttons['dpad_right'] && props.buttons['dpad_right'].type !== 'none')
    );
  }
  const b = props.buttons[item.id];
  return Boolean(
    b &&
    (b.type !== 'none' ||
      b.activator === 'fn_modifier' ||
      (b.shift_binding && b.shift_binding.type !== 'none'))
  );
};

const hasShiftLayer = (id: ControllerControlId): boolean => {
  const b = props.buttons[id];
  return Boolean(b && b.activator !== 'fn_modifier' && b.shift_binding && b.shift_binding.type !== 'none');
};
</script>

<template>
  <div class="mapping-table-card glass-panel">
    <!-- Header with Quick Filter & Counter -->
    <div class="table-header">
      <div class="search-box">
        <CosmicIcon name="search" size="13" class="search-icon" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Filter controls..."
          class="search-input"
        />
        <button
          v-if="searchQuery"
          class="clear-search-btn"
          @click="searchQuery = ''"
        >
          <CosmicIcon name="x" size="11" />
        </button>
      </div>

      <div class="header-right-pills">
        <button
          type="button"
          class="reset-default-btn"
          :disabled="isResetting"
          title="Reset this game's controls to its default mapping"
          @click="emit('reset-default')"
        >
          <CosmicIcon name="refresh" size="11" :class="{ spin: isResetting }" />
          <span>{{ isResetting ? 'Resetting...' : 'Reset' }}</span>
        </button>
        <span class="count-tag">{{ filteredItems.length }} Controls</span>
      </div>
    </div>

    <!-- Scrollable Floating Pill Rows matching the Sky Glass mockup -->
    <TransitionGroup name="apple-list" tag="div" class="table-body custom-scroll">
      <div
        v-for="item in filteredItems"
        :key="item.id"
        :ref="(el) => setRowRef(item.id, el)"
        class="floating-row"
        :class="{
          'is-selected': selectedControl === item.id,
          'is-mapped': isMapped(item),
        }"
        @click="emit('select-control', item.id)"
      >
        <!-- Left: Controller Button Icon & Name -->
        <div class="cell-control">
          <div class="icon-avatar">
            <ControllerButtonIcon :control-id="item.id" :platform-mode="platformMode" :size="20" />
          </div>
          <div class="meta-texts">
            <span class="control-name">{{ item.name }}</span>
          </div>
        </div>

        <!-- Center: Key Mapping Capsule Pill -->
        <div class="cell-mapping">
          <div
            class="key-capsule"
            :class="{
              unmapped: !isMapped(item),
              stick: item.isStick,
            }"
            :title="getMappingDisplay(item)"
          >
            <span
              v-if="item.id === 'lightbar'"
              class="lightbar-capsule-dot"
              :style="{
                backgroundColor: lightbarDisplayHex,
                boxShadow: lightbarDisplayHex.toLowerCase() === '#000000' ? 'none' : `0 0 8px ${lightbarDisplayHex}`,
              }"
            ></span>
            <span class="key-text">{{ getMappingDisplay(item) }}</span>
            <span v-if="!item.isStick && !item.isDpadUnified && item.id !== 'touchpad' && item.id !== 'lightbar' && hasShiftLayer(item.id)" class="fn-layer-dot" title="Has Fn Layer 2 binding">Fn</span>
          </div>
        </div>

        <!-- Right: Map Key & Clear Actions -->
        <div class="cell-actions" @click.stop>
          <template v-if="item.isStick">
            <button
              class="action-btn config-btn"
              title="Configure Analog Stick"
              @click="emit('configure-stick', item.id as 'left_stick' | 'right_stick')"
            >
              <CosmicIcon name="sliders" size="12" />
              <span>Config</span>
            </button>
          </template>

          <template v-else-if="item.isDpadUnified">
            <button
              class="action-btn config-btn"
              title="Configure D-Pad"
              @click="emit('configure-dpad')"
            >
              <CosmicIcon name="sliders" size="12" />
              <span>Config</span>
            </button>
          </template>

          <template v-else-if="item.id === 'touchpad'">
            <button
              class="action-btn config-btn"
              title="Configure Touchpad"
              @click="emit('configure-trackpad')"
            >
              <CosmicIcon name="sliders" size="12" />
              <span>Config</span>
            </button>
          </template>

          <template v-else-if="item.id === 'lightbar'">
            <button
              class="action-btn config-btn"
              title="Configure PS5 Lightbar Color"
              @click="emit('rebind', 'lightbar')"
            >
              <CosmicIcon name="brush" size="12" />
              <span>Color</span>
            </button>
          </template>

          <template v-else>
            <button
              class="action-btn map-btn"
              title="Map to key"
              @click="emit('rebind', item.id)"
            >
              <CosmicIcon name="edit" size="12" />
              <span>Map Key</span>
            </button>
          </template>

          <button
            class="clear-icon-btn"
            :disabled="!isMapped(item)"
            :title="isMapped(item) ? 'Clear binding' : 'Already unmapped'"
            @click="emit('clear-binding', item.id)"
          >
            <CosmicIcon name="x" size="11" />
          </button>
        </div>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.mapping-table-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: 24px;
  background-color: var(--glass-surface);
  background-image: linear-gradient(
    135deg,
    rgba(var(--accent-custom-rgb, 125, 211, 252), calc(var(--glass-tint-val, 0.14) * 0.50)) 0%,
    rgba(var(--accent-custom-rgb, 125, 211, 252), calc(var(--glass-tint-val, 0.14) * 0.12)) 40%,
    transparent 85%
  );
  backdrop-filter: blur(var(--glass-blur-val, 28px)) saturate(190%);
  -webkit-backdrop-filter: blur(var(--glass-blur-val, 28px)) saturate(190%);
  border: 1px solid var(--glass-border);
  box-shadow: none;
  padding: 16px 4px 10px 4px;
  overflow: hidden;
}

.table-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 4px;
  padding: 0 20px 10px 20px;
  border-bottom: 1px solid var(--glass-border-subtle);
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  background: var(--input-bg);
  border: 1px solid var(--input-border);
  border-radius: 9999px;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.05);
  width: 220px;
  color: var(--text-secondary);
  transition: all 0.2s ease;
}

.search-box:focus-within {
  border-color: var(--accent-custom);
  background: var(--glass-surface-elevated);
  box-shadow: 0 0 14px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.25);
}

.search-input {
  background: transparent;
  border: none;
  outline: none;
  font-size: 12px;
  color: var(--text-primary);
  width: 100%;
  font-family: var(--font-sans);
}

.search-input::placeholder {
  color: var(--text-muted);
}

.clear-search-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 2px;
  display: flex;
}
.clear-search-btn:hover {
  color: var(--text-primary);
}

.header-right-pills {
  display: flex;
  align-items: center;
  gap: 8px;
}

.reset-default-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 11px;
  border-radius: 9999px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.reset-default-btn:hover:not(:disabled) {
  background: var(--selected-surface);
  border-color: var(--accent-custom);
  color: var(--accent-text, var(--accent-custom));
  box-shadow: var(--selected-shadow);
}

.reset-default-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}

.spin {
  animation: spinIcon 0.9s linear infinite;
}

@keyframes spinIcon {
  to {
    transform: rotate(360deg);
  }
}

.count-tag {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  padding: 4px 10px;
  border-radius: 9999px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border-subtle);
  color: var(--accent-text, var(--accent-custom));
}

.table-body {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px 18px 16px;
}

/* Floating Pill Row (Matching Sky Glass Mockup) */
.floating-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 14px;
  background-color: var(--glass-surface-pill);
  background-image: linear-gradient(
    135deg,
    rgba(var(--accent-custom-rgb, 125, 211, 252), calc(var(--glass-tint-val, 0.14) * 0.35)) 0%,
    transparent 80%
  );
  backdrop-filter: blur(var(--glass-blur-val, 20px));
  -webkit-backdrop-filter: blur(var(--glass-blur-val, 20px));
  border: 1px solid var(--glass-border-subtle);
  border-radius: 9999px;
  box-shadow: var(--shadow-pill);
  cursor: pointer;
  transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.floating-row:hover {
  background: var(--glass-surface-elevated);
  border-color: var(--glass-border);
  transform: translateY(-1px);
  box-shadow: 0 4px 14px rgba(var(--accent-custom-rgb, 125, 211, 252), 0.15);
}

.floating-row.is-selected {
  background: var(--selected-surface);
  border: 1.5px solid var(--accent-custom);
  box-shadow: var(--selected-shadow);
  transform: translateY(-1px);
}

.cell-control {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 140px;
}

.icon-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.88), rgba(30, 41, 59, 0.94));
  border: 1px solid rgba(255, 255, 255, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  flex-shrink: 0;
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.2), 0 2px 8px rgba(0, 0, 0, 0.28);
}

.meta-texts {
  display: flex;
  flex-direction: column;
}

.control-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
  letter-spacing: -0.01em;
}

/* Center Key Mapping Capsule */
.cell-mapping {
  flex: 1;
  min-width: 0;
  display: flex;
  justify-content: center;
  padding: 0 10px;
}

.key-capsule {
  padding: 4px 12px;
  border-radius: 9999px;
  background: var(--glass-surface-pill);
  border: 1px solid var(--glass-border);
  box-shadow: var(--shadow-pill);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 84px;
  max-width: 100%;
  overflow: hidden;
  transition: all 0.2s ease;
}

.lightbar-capsule-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.5);
  flex-shrink: 0;
}

.key-text {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  color: var(--accent-text, var(--accent-custom));
  letter-spacing: 0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.key-capsule.unmapped {
  background: transparent;
  border-color: var(--glass-border-subtle);
}

.key-capsule.unmapped .key-text {
  color: var(--text-muted);
  font-weight: 400;
}

.fn-layer-dot {
  margin-left: 6px;
  padding: 1px 5px;
  border-radius: 9999px;
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 800;
  background: rgba(var(--accent-custom-rgb, 125, 211, 252), 0.22);
  border: 1px solid rgba(var(--accent-custom-rgb, 125, 211, 252), 0.5);
  color: var(--accent-text, var(--accent-custom));
  flex-shrink: 0;
}

/* Right Actions */
.cell-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 9999px;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  background: var(--btn-bg);
  border: 1px solid var(--btn-border);
  color: var(--text-primary);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.action-btn:hover {
  background: var(--selected-surface);
  border-color: var(--accent-custom);
  color: var(--accent-text, var(--accent-custom));
  transform: translateY(-1px);
  box-shadow: var(--selected-shadow);
}

.clear-icon-btn {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.2s ease;
}

.clear-icon-btn:hover:not(:disabled) {
  background: rgba(239, 68, 68, 0.12);
  color: #ef4444;
}

.clear-icon-btn:disabled {
  opacity: 0.25;
  cursor: default;
}
</style>

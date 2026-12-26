<script setup lang="ts">
import { computed } from 'vue';
import type { ControllerControlId } from '../types/keymap';
import type { PlatformLegendMode } from '../types/controllers';

const props = withDefaults(
  defineProps<{
    controlId: ControllerControlId | 'dpad';
    platformMode?: PlatformLegendMode;
    size?: number | string;
  }>(),
  {
    platformMode: 'playstation',
    size: 20,
  }
);

const isXbox = computed(() => props.platformMode === 'xbox');
const isNintendo = computed(() => props.platformMode === 'nintendo');

// Normalized control ID
const id = computed(() => props.controlId);
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    class="controller-button-icon"
  >
    <!-- ========================================================================
         FACE BUTTON: A / CROSS
         ======================================================================== -->
    <template v-if="id === 'a'">
      <circle cx="12" cy="12" r="10" class="btn-base-circle" />
      <!-- Xbox: Green A -->
      <template v-if="isXbox">
        <text x="12" y="12.2" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="900" fill="#22c55e" font-family="var(--font-sans, sans-serif)">A</text>
      </template>
      <!-- Nintendo: Red/Bright A -->
      <template v-else-if="isNintendo">
        <text x="12" y="12.2" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="900" fill="#ef4444" font-family="var(--font-sans, sans-serif)">A</text>
      </template>
      <!-- PlayStation: Blue Cross (✕) - Centered & Balanced -->
      <template v-else>
        <line x1="8" y1="8" x2="16" y2="16" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round" />
        <line x1="16" y1="8" x2="8" y2="16" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round" />
      </template>
    </template>

    <!-- ========================================================================
         FACE BUTTON: B / CIRCLE
         ======================================================================== -->
    <template v-else-if="id === 'b'">
      <circle cx="12" cy="12" r="10" class="btn-base-circle" />
      <!-- Xbox: Red B -->
      <template v-if="isXbox">
        <text x="12" y="12.2" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="900" fill="#ef4444" font-family="var(--font-sans, sans-serif)">B</text>
      </template>
      <!-- Nintendo: Crisp White B -->
      <template v-else-if="isNintendo">
        <text x="12" y="12.2" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="900" fill="#f8fafc" font-family="var(--font-sans, sans-serif)">B</text>
      </template>
      <!-- PlayStation: Red Circle (○) - Centered & Balanced -->
      <template v-else>
        <circle cx="12" cy="12" r="4.8" stroke="#ef4444" stroke-width="2.4" fill="none" />
      </template>
    </template>

    <!-- ========================================================================
         FACE BUTTON: X / SQUARE
         ======================================================================== -->
    <template v-else-if="id === 'x'">
      <circle cx="12" cy="12" r="10" class="btn-base-circle" />
      <!-- Xbox: Blue X -->
      <template v-if="isXbox">
        <text x="12" y="12.2" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="900" fill="#3b82f6" font-family="var(--font-sans, sans-serif)">X</text>
      </template>
      <!-- Nintendo: Crisp White X -->
      <template v-else-if="isNintendo">
        <text x="12" y="12.2" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="900" fill="#f8fafc" font-family="var(--font-sans, sans-serif)">X</text>
      </template>
      <!-- PlayStation: Pink Square (□) - Centered & Balanced -->
      <template v-else>
        <rect x="7.8" y="7.8" width="8.4" height="8.4" stroke="#ec4899" stroke-width="2.4" rx="1.2" fill="none" />
      </template>
    </template>

    <!-- ========================================================================
         FACE BUTTON: Y / TRIANGLE
         ======================================================================== -->
    <template v-else-if="id === 'y'">
      <circle cx="12" cy="12" r="10" class="btn-base-circle" />
      <!-- Xbox: Yellow Y -->
      <template v-if="isXbox">
        <text x="12" y="12.2" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="900" fill="#eab308" font-family="var(--font-sans, sans-serif)">Y</text>
      </template>
      <!-- Nintendo: Crisp White Y -->
      <template v-else-if="isNintendo">
        <text x="12" y="12.2" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="900" fill="#f8fafc" font-family="var(--font-sans, sans-serif)">Y</text>
      </template>
      <!-- PlayStation: Green Triangle (△) - Optically Centered -->
      <template v-else>
        <polygon points="12,7.1 16.9,15.6 7.1,15.6" stroke="#10b981" stroke-width="2.3" stroke-linejoin="round" fill="none" />
      </template>
    </template>

    <!-- ========================================================================
         LEFT TRIGGER (L2 / LT / ZL) - Curved Pull Trigger Silhouette
         ======================================================================== -->
    <template v-else-if="id === 'l2'">
      <path
        d="M17.5 3.5H8.5C6 3.5 4.5 5.2 4.5 7.8V12.2C4.5 16.2 7.2 19.6 11.2 21C12.1 21.3 13 21.2 13.8 20.7L17.2 18.6C18.7 17.7 19.5 16.2 19.5 14.4V5.5C19.5 4.4 18.6 3.5 17.5 3.5Z"
        class="trigger-shape"
      />
      <!-- Trigger Pull Notch -->
      <path d="M7.5 7.5h4.5M7.5 10.2h4.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.6" />
      <text x="12.2" y="16.5" text-anchor="middle" font-size="7" font-weight="800" fill="currentColor" opacity="0.92">
        {{ isXbox ? 'LT' : isNintendo ? 'ZL' : 'L2' }}
      </text>
    </template>

    <!-- ========================================================================
         RIGHT TRIGGER (R2 / RT / ZR) - Mirrored Curved Pull Trigger Silhouette
         ======================================================================== -->
    <template v-else-if="id === 'r2'">
      <path
        d="M6.5 3.5H15.5C18 3.5 19.5 5.2 19.5 7.8V12.2C19.5 16.2 16.8 19.6 12.8 21C11.9 21.3 11 21.2 10.2 20.7L6.8 18.6C5.3 17.7 4.5 16.2 4.5 14.4V5.5C4.5 4.4 5.4 3.5 6.5 3.5Z"
        class="trigger-shape"
      />
      <path d="M12 7.5h4.5M12 10.2h4.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.6" />
      <text x="11.8" y="16.5" text-anchor="middle" font-size="7" font-weight="800" fill="currentColor" opacity="0.92">
        {{ isXbox ? 'RT' : isNintendo ? 'ZR' : 'R2' }}
      </text>
    </template>

    <!-- ========================================================================
         LEFT SHOULDER BUMPER (L1 / LB / L)
         ======================================================================== -->
    <template v-else-if="id === 'l1' || id === 'l4'">
      <path
        d="M3 14.5C3 9 7 5.5 13 5.5h8v8c0 2.2-1.5 3.5-3.5 3.5H6c-2 0-3-1.2-3-2.5z"
        class="bumper-shape"
      />
      <text x="12" y="14" text-anchor="middle" font-size="8" font-weight="800" fill="currentColor">
        {{ isXbox ? (id === 'l4' ? 'L4' : 'LB') : isNintendo ? (id === 'l4' ? 'L4' : 'L') : (id === 'l4' ? 'L4' : 'L1') }}
      </text>
    </template>

    <!-- ========================================================================
         RIGHT SHOULDER BUMPER (R1 / RB / R)
         ======================================================================== -->
    <template v-else-if="id === 'r1' || id === 'r4'">
      <path
        d="M21 14.5C21 9 17 5.5 11 5.5H3v8c0 2.2 1.5 3.5 3.5 3.5h11c2 0 3-1.2 3-2.5z"
        class="bumper-shape"
      />
      <text x="12" y="14" text-anchor="middle" font-size="8" font-weight="800" fill="currentColor">
        {{ isXbox ? (id === 'r4' ? 'R4' : 'RB') : isNintendo ? (id === 'r4' ? 'R4' : 'R') : (id === 'r4' ? 'R4' : 'R1') }}
      </text>
    </template>

    <!-- ========================================================================
         LEFT ANALOG THUMBSTICK (Left Stick)
         ======================================================================== -->
    <template v-else-if="id === 'left_stick'">
      <circle cx="12" cy="12" r="10" class="stick-base-ring" />
      <circle cx="12" cy="12" r="6.5" class="stick-center-well" />
      <circle cx="12" cy="12" r="3" fill="var(--accent-custom)" opacity="0.8" />
      <!-- Left orientation hint -->
      <path d="M6 12h2" stroke="var(--accent-custom)" stroke-width="1.8" stroke-linecap="round" />
    </template>

    <!-- ========================================================================
         RIGHT ANALOG THUMBSTICK (Right Stick)
         ======================================================================== -->
    <template v-else-if="id === 'right_stick'">
      <circle cx="12" cy="12" r="10" class="stick-base-ring" />
      <circle cx="12" cy="12" r="6.5" class="stick-center-well" />
      <circle cx="12" cy="12" r="3" fill="var(--accent-custom)" opacity="0.8" />
      <!-- Right orientation hint -->
      <path d="M16 12h2" stroke="var(--accent-custom)" stroke-width="1.8" stroke-linecap="round" />
    </template>

    <!-- ========================================================================
         THUMBSTICK CLICKS (L3 / R3)
         ======================================================================== -->
    <template v-else-if="id === 'l3' || id === 'r3'">
      <circle cx="12" cy="12" r="9.5" class="stick-base-ring" />
      <circle cx="12" cy="12" r="5.5" class="stick-center-well" />
      <path d="M12 6.5v6.5m-2.5-2.5l2.5 2.5 2.5-2.5" stroke="var(--accent-custom)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      <text x="12" y="19.5" text-anchor="middle" font-size="6.5" font-weight="800" fill="currentColor">
        {{ id === 'l3' ? (isXbox ? 'LS' : 'L3') : (isXbox ? 'RS' : 'R3') }}
      </text>
    </template>

    <!-- ========================================================================
         UNIFIED D-PAD (4-Way Directional Cross)
         ======================================================================== -->
    <template v-else-if="id === 'dpad'">
      <path
        d="M9 2.5h6v5h5v6h-5v5H9v-5H4v-6h5v-5z"
        class="dpad-cross-shape"
      />
      <circle cx="12" cy="12" r="1.8" fill="currentColor" opacity="0.4" />
      <!-- Small directional ticks -->
      <path d="M12 4.5l-1.5 2h3zM12 19.5l-1.5-2h3zM4.5 12l2-1.5v3zM19.5 12l-2-1.5v3z" fill="currentColor" opacity="0.6" />
    </template>

    <!-- ========================================================================
         DISCRETE D-PAD DIRECTIONS (Up, Down, Left, Right)
         ======================================================================== -->
    <template v-else-if="id === 'dpad_up'">
      <path d="M9 2.5h6v5h5v6h-5v5H9v-5H4v-6h5v-5z" class="dpad-cross-shape" />
      <polygon points="12,3.5 14.5,7 9.5,7" fill="var(--accent-custom)" />
    </template>

    <template v-else-if="id === 'dpad_down'">
      <path d="M9 2.5h6v5h5v6h-5v5H9v-5H4v-6h5v-5z" class="dpad-cross-shape" />
      <polygon points="12,20.5 14.5,17 9.5,17" fill="var(--accent-custom)" />
    </template>

    <template v-else-if="id === 'dpad_left'">
      <path d="M9 2.5h6v5h5v6h-5v5H9v-5H4v-6h5v-5z" class="dpad-cross-shape" />
      <polygon points="3.5,12 7,9.5 7,14.5" fill="var(--accent-custom)" />
    </template>

    <template v-else-if="id === 'dpad_right'">
      <path d="M9 2.5h6v5h5v6h-5v5H9v-5H4v-6h5v-5z" class="dpad-cross-shape" />
      <polygon points="20.5,12 17,9.5 17,14.5" fill="var(--accent-custom)" />
    </template>

    <!-- ========================================================================
         SYSTEM: MENU / OPTIONS / PLUS
         ======================================================================== -->
    <template v-else-if="id === 'menu'">
      <circle cx="12" cy="12" r="9.5" class="btn-base-circle" />
      <!-- Nintendo: Plus (+) -->
      <template v-if="isNintendo">
        <path d="M12 7v10M7 12h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
      </template>
      <!-- Xbox / PlayStation: 3 Stacked Horizontal Lines (Menu / Options) -->
      <template v-else>
        <line x1="7" y1="8" x2="17" y2="8" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        <line x1="7" y1="12" x2="17" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        <line x1="7" y1="16" x2="17" y2="16" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </template>
    </template>

    <!-- ========================================================================
         SYSTEM: OPTIONS / VIEW / MINUS / SHARE
         ======================================================================== -->
    <template v-else-if="id === 'options'">
      <circle cx="12" cy="12" r="9.5" class="btn-base-circle" />
      <!-- Nintendo: Minus (−) -->
      <template v-if="isNintendo">
        <line x1="7" y1="12" x2="17" y2="12" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
      </template>
      <!-- Xbox: View (2 overlapping squares) -->
      <template v-else-if="isXbox">
        <rect x="6.5" y="9.5" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.6" fill="none" />
        <rect x="10.5" y="6.5" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.6" fill="none" />
      </template>
      <!-- PlayStation: Share / Create (3 lines radiating outward at top) -->
      <template v-else>
        <line x1="9" y1="15.5" x2="6.5" y2="9.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        <line x1="12" y1="15.5" x2="12" y2="7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        <line x1="15" y1="15.5" x2="17.5" y2="9.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </template>
    </template>

    <!-- ========================================================================
         SYSTEM: HOME / GUIDE
         ======================================================================== -->
    <template v-else-if="id === 'home'">
      <!-- Nintendo: House (⌂) -->
      <template v-if="isNintendo">
        <circle cx="12" cy="12" r="10" class="btn-base-circle" />
        <path d="M6 12l6-5 6 5v5a1 1 0 0 1-1 1h-3v-4h-4v4H7a1 1 0 0 1-1-1v-5z" fill="currentColor" stroke="none" />
      </template>
      <!-- Xbox: Sphere with iconic X (from xbox-svgrepo-com.svg) -->
      <template v-else-if="isXbox">
        <g transform="translate(3, 3) scale(0.75)">
          <path d="m24 12c0-.001 0-.001 0-.002 0-3.618-1.606-6.861-4.144-9.054l-.015-.013c-1.91 1.023-3.548 2.261-4.967 3.713l-.004.004c.044.046.087.085.131.132 3.719 4.012 7.106 9.73 6.546 12.471 1.53-1.985 2.452-4.508 2.452-7.246 0-.002 0-.004 0-.006z" fill="currentColor" stroke="none" />
          <path d="m12.591 3.955c1.68-1.104 3.699-1.833 5.872-2.022l.048-.003c-1.837-1.21-4.09-1.929-6.511-1.929-2.171 0-4.207.579-5.962 1.591l.058-.031c.658.567 2.837.781 5.484 2.4.143.089.316.142.502.142.189 0 .365-.055.513-.149l-.004.002z" fill="currentColor" stroke="none" />
          <path d="m9.166 6.778c.046-.049.093-.09.138-.138-1.17-1.134-2.446-2.174-3.806-3.1l-.099-.064c-.302-.221-.681-.354-1.091-.354-.146 0-.288.017-.425.049l.013-.002c-2.398 2.198-3.896 5.344-3.896 8.84 0 2.909 1.037 5.576 2.762 7.651l-.016-.02c-1.031-2.547 2.477-8.672 6.419-12.862z" fill="currentColor" stroke="none" />
          <path d="m12.084 9.198c-3.962 3.503-9.477 8.73-8.632 11.218 2.174 2.213 5.198 3.584 8.542 3.584 3.493 0 6.637-1.496 8.826-3.883l.008-.009c.486-2.618-4.755-7.337-8.744-10.91z" fill="currentColor" stroke="none" />
        </g>
      </template>
      <!-- PlayStation: PS glyph (from playstation-svgrepo-com.svg) -->
      <template v-else>
        <circle cx="12" cy="12" r="10" class="btn-base-circle" />
        <g transform="translate(5.5, 5.5) scale(0.40625)">
          <path d="M0.69116 21.9548C-0.506476 22.7935 -0.284724 24.2384 2.44769 25.1419C5.18011 26.0455 8.35603 26.2323 11.1505 25.729C11.0707 25.729 11.3102 25.729 11.1505 25.729V22.8774L8.43588 23.8C7.39792 24.1355 6.35997 24.2194 5.32202 23.9677C4.5236 23.7161 4.68328 23.2129 5.64139 22.7935L11.1505 20.7806V17.6774L3.48565 20.4452C2.52754 20.7806 1.56943 21.2839 0.69116 21.9548ZM19.2146 9.37419V17.5097C22.4881 19.1871 25.0431 17.5097 25.0431 13.1484C25.0431 8.70323 23.5261 6.69032 19.1348 5.09677C16.8193 4.25806 14.4241 3.50323 12.0288 3V27.2387L17.6178 29V8.61935C17.6178 7.69677 17.6178 7.02581 18.2565 7.27742C19.1348 7.52903 19.2146 8.45161 19.2146 9.37419ZM29.5941 20.0258C27.2787 19.1871 24.8036 18.8516 22.4083 19.1032C21.0779 19.1906 19.8294 19.5869 18.5759 20.0258V23.2968L23.7656 21.2839C24.8036 20.9484 25.8415 20.8645 26.8795 21.1161C27.6779 21.3677 27.5182 21.871 26.5601 22.2903L18.5759 25.3935V28.5806L29.5941 24.3032C30.3925 23.9677 31.1111 23.5484 31.7499 22.8774C32.3088 22.0387 32.0692 20.8645 29.5941 20.0258Z" fill="currentColor" stroke="none" />
        </g>
      </template>
    </template>

    <!-- ========================================================================
         TOUCHPAD (PlayStation DualSense Touchpad)
         ======================================================================== -->
    <template v-else-if="id === 'touchpad'">
      <rect x="3.5" y="6.5" width="17" height="11" rx="2.5" class="btn-base-circle" />
      <line x1="8.5" y1="12" x2="15.5" y2="12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.6" />
    </template>

    <!-- ========================================================================
         PS5 LIGHTBAR (DualSense LED Bar)
         ======================================================================== -->
    <template v-else-if="id === 'lightbar'">
      <circle cx="12" cy="12" r="10" class="btn-base-circle" />
      <path d="M7.5 14.5L9.2 8.5H14.8L16.5 14.5" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      <line x1="9.2" y1="8.5" x2="14.8" y2="8.5" stroke="#7dd3fc" stroke-width="2.2" stroke-linecap="round" />
    </template>

    <!-- ========================================================================
         FALLBACK / GENERIC
         ======================================================================== -->
    <template v-else>
      <circle cx="12" cy="12" r="9.5" class="btn-base-circle" />
      <circle cx="12" cy="12" r="3" fill="currentColor" opacity="0.6" />
    </template>
  </svg>
</template>

<style scoped>
.controller-button-icon {
  display: inline-block;
  vertical-align: middle;
  flex-shrink: 0;
}

.btn-base-circle {
  fill: #000000;
  stroke: rgba(255, 255, 255, 0.40);
  stroke-width: 1.5;
}

.trigger-shape {
  fill: #000000;
  stroke: rgba(255, 255, 255, 0.40);
  stroke-width: 1.6;
  stroke-linejoin: round;
}

.bumper-shape {
  fill: #000000;
  stroke: rgba(255, 255, 255, 0.40);
  stroke-width: 1.6;
  stroke-linejoin: round;
}

.stick-base-ring {
  fill: #000000;
  stroke: rgba(255, 255, 255, 0.40);
  stroke-width: 1.6;
}

.stick-center-well {
  fill: none;
  stroke: rgba(255, 255, 255, 0.25);
  stroke-width: 1.2;
}

.dpad-cross-shape {
  fill: #000000;
  stroke: rgba(255, 255, 255, 0.40);
  stroke-width: 1.5;
  stroke-linejoin: round;
}
</style>

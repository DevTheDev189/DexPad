<script setup lang="ts">
import { computed } from 'vue';

export type IconName =
  | 'bolt'
  | 'gamepad'
  | 'table'
  | 'layout'
  | 'refresh'
  | 'record'
  | 'search'
  | 'check'
  | 'edit'
  | 'trash'
  | 'plus'
  | 'download'
  | 'upload'
  | 'sparkles'
  | 'sparkle'
  | 'image'
  | 'x'
  | 'close'
  | 'chevron-down'
  | 'chevron-right'
  | 'radio'
  | 'link'
  | 'unlink'
  | 'chip'
  | 'sliders'
  | 'brush'
  | 'sun'
  | 'moon'
  | 'monitor'
  | 'zap'
  | 'diamond'
  | 'star'
  | 'play'
  | 'xbox'
  | 'playstation'
  | 'nintendo'
  | 'gyro'
  | 'touchpad';

const props = defineProps<{
  name: IconName;
  size?: number | string;
}>();

const svgViewBox = computed(() => {
  if (props.name === 'playstation') return '0 0 32 32';
  if (props.name === 'nintendo') return '0 0 1024 1024';
  return '0 0 24 24';
});
</script>

<template>
  <svg
    :width="size || 16"
    :height="size || 16"
    :viewBox="svgViewBox"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="cosmic-icon"
  >
    <!-- Bolt -->
    <path v-if="name === 'bolt'" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />

    <!-- Gamepad -->
    <template v-else-if="name === 'gamepad'">
      <rect x="2" y="6" width="20" height="12" rx="4" />
      <path d="M6 12h4m-2-2v4m10-2h.01m-3 0h.01" />
    </template>

    <!-- Table -->
    <template v-else-if="name === 'table'">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M3 15h18M9 9v12M15 9v12" />
    </template>

    <!-- Layout / Controller View -->
    <template v-else-if="name === 'layout' || name === 'sliders'">
      <path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6m2-6h6m2 8h6" />
    </template>

    <!-- Refresh -->
    <template v-else-if="name === 'refresh'">
      <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
    </template>

    <!-- Record -->
    <circle v-else-if="name === 'record'" cx="12" cy="12" r="6" fill="currentColor" />

    <!-- Search -->
    <template v-else-if="name === 'search'">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </template>

    <!-- Check -->
    <polyline v-else-if="name === 'check'" points="20 6 9 17 4 12" />

    <!-- Edit -->
    <template v-else-if="name === 'edit'">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </template>

    <!-- Trash -->
    <template v-else-if="name === 'trash'">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </template>

    <!-- Plus -->
    <template v-else-if="name === 'plus'">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </template>

    <!-- Download -->
    <template v-else-if="name === 'download'">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </template>

    <!-- Upload -->
    <template v-else-if="name === 'upload'">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </template>

    <!-- Sparkles -->
    <template v-else-if="name === 'sparkles' || name === 'sparkle'">
      <path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z" />
    </template>

    <!-- Image -->
    <template v-else-if="name === 'image'">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </template>

    <!-- X / Close -->
    <template v-else-if="name === 'x' || name === 'close'">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </template>

    <!-- Chevron Down -->
    <polyline v-else-if="name === 'chevron-down'" points="6 9 12 15 18 9" />

    <!-- Chevron Right -->
    <polyline v-else-if="name === 'chevron-right'" points="9 18 15 12 9 6" />

    <!-- Radio / Telemetry -->
    <template v-else-if="name === 'radio'">
      <circle cx="12" cy="12" r="2" />
      <path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14" />
    </template>

    <!-- Link -->
    <template v-else-if="name === 'link'">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </template>

    <!-- Unlink -->
    <template v-else-if="name === 'unlink'">
      <path d="M18.84 12.25l1.72-1.71a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M5.16 11.75l-1.72 1.71a5 5 0 0 0 7.07 7.07l1.72-1.71" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </template>

    <!-- Chip / Hardware -->
    <template v-else-if="name === 'chip'">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <line x1="9" y1="1" x2="9" y2="4" />
      <line x1="15" y1="1" x2="15" y2="4" />
      <line x1="9" y1="20" x2="9" y2="23" />
      <line x1="15" y1="20" x2="15" y2="23" />
      <line x1="20" y1="9" x2="23" y2="9" />
      <line x1="20" y1="14" x2="23" y2="14" />
      <line x1="1" y1="9" x2="4" y2="9" />
      <line x1="1" y1="14" x2="4" y2="14" />
    </template>

    <!-- Brush (Theme & Style) -->
    <template v-else-if="name === 'brush'">
      <path d="M18.375 2.625a3.875 3.875 0 0 1 3 3c0 2.14-1.735 3.875-3.875 3.875H16v2.5a5 5 0 0 1-5 5H9.5a2.5 2.5 0 0 0-2.5 2.5c0 1.38-1.12 2.5-2.5 2.5H4a1 1 0 0 1-1-1v-1a5 5 0 0 1 5-5h2a3 3 0 0 0 3-3V9.5a5 5 0 0 1 5-5h.375z" />
    </template>

    <!-- Sun -->
    <template v-else-if="name === 'sun'">
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </template>

    <!-- Moon -->
    <path v-else-if="name === 'moon'" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />

    <!-- Monitor / Display -->
    <template v-else-if="name === 'monitor'">
      <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </template>

    <!-- Zap / Wave Energy -->
    <polygon v-else-if="name === 'zap'" points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />

    <!-- Diamond / Abstract Shape -->
    <path v-else-if="name === 'diamond'" d="M6 3h12l4 6-10 12L2 9z" />

    <!-- Star / Cosmic -->
    <polygon v-else-if="name === 'star'" points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />

    <!-- Play / Video Loop -->
    <polygon v-else-if="name === 'play'" points="5 3 19 12 5 21 5 3" />

    <!-- Xbox Logo Glyph (from xbox-svgrepo-com.svg) -->
    <template v-else-if="name === 'xbox'">
      <path d="m24 12c0-.001 0-.001 0-.002 0-3.618-1.606-6.861-4.144-9.054l-.015-.013c-1.91 1.023-3.548 2.261-4.967 3.713l-.004.004c.044.046.087.085.131.132 3.719 4.012 7.106 9.73 6.546 12.471 1.53-1.985 2.452-4.508 2.452-7.246 0-.002 0-.004 0-.006z" fill="currentColor" stroke="none" />
      <path d="m12.591 3.955c1.68-1.104 3.699-1.833 5.872-2.022l.048-.003c-1.837-1.21-4.09-1.929-6.511-1.929-2.171 0-4.207.579-5.962 1.591l.058-.031c.658.567 2.837.781 5.484 2.4.143.089.316.142.502.142.189 0 .365-.055.513-.149l-.004.002z" fill="currentColor" stroke="none" />
      <path d="m9.166 6.778c.046-.049.093-.09.138-.138-1.17-1.134-2.446-2.174-3.806-3.1l-.099-.064c-.302-.221-.681-.354-1.091-.354-.146 0-.288.017-.425.049l.013-.002c-2.398 2.198-3.896 5.344-3.896 8.84 0 2.909 1.037 5.576 2.762 7.651l-.016-.02c-1.031-2.547 2.477-8.672 6.419-12.862z" fill="currentColor" stroke="none" />
      <path d="m12.084 9.198c-3.962 3.503-9.477 8.73-8.632 11.218 2.174 2.213 5.198 3.584 8.542 3.584 3.493 0 6.637-1.496 8.826-3.883l.008-.009c.486-2.618-4.755-7.337-8.744-10.91z" fill="currentColor" stroke="none" />
    </template>

    <!-- PlayStation Logo Glyph (from playstation-svgrepo-com.svg) -->
    <template v-else-if="name === 'playstation'">
      <path d="M0.69116 21.9548C-0.506476 22.7935 -0.284724 24.2384 2.44769 25.1419C5.18011 26.0455 8.35603 26.2323 11.1505 25.729C11.0707 25.729 11.3102 25.729 11.1505 25.729V22.8774L8.43588 23.8C7.39792 24.1355 6.35997 24.2194 5.32202 23.9677C4.5236 23.7161 4.68328 23.2129 5.64139 22.7935L11.1505 20.7806V17.6774L3.48565 20.4452C2.52754 20.7806 1.56943 21.2839 0.69116 21.9548ZM19.2146 9.37419V17.5097C22.4881 19.1871 25.0431 17.5097 25.0431 13.1484C25.0431 8.70323 23.5261 6.69032 19.1348 5.09677C16.8193 4.25806 14.4241 3.50323 12.0288 3V27.2387L17.6178 29V8.61935C17.6178 7.69677 17.6178 7.02581 18.2565 7.27742C19.1348 7.52903 19.2146 8.45161 19.2146 9.37419ZM29.5941 20.0258C27.2787 19.1871 24.8036 18.8516 22.4083 19.1032C21.0779 19.1906 19.8294 19.5869 18.5759 20.0258V23.2968L23.7656 21.2839C24.8036 20.9484 25.8415 20.8645 26.8795 21.1161C27.6779 21.3677 27.5182 21.871 26.5601 22.2903L18.5759 25.3935V28.5806L29.5941 24.3032C30.3925 23.9677 31.1111 23.5484 31.7499 22.8774C32.3088 22.0387 32.0692 20.8645 29.5941 20.0258Z" fill="currentColor" stroke="none" />
    </template>

    <!-- Nintendo Switch Joy-Con Glyph (from switch-filled-svgrepo-com.svg) -->
    <template v-else-if="name === 'nintendo'">
      <path d="M247.47 358.4v.04c.07 19.17 7.72 37.53 21.27 51.09s31.92 21.2 51.09 21.27c39.86 0 72.41-32.6 72.41-72.4s-32.6-72.36-72.41-72.36-72.36 32.55-72.36 72.36z" fill="currentColor" stroke="none" />
      <path d="M492.38 128H324.7c-52.16 0-102.19 20.73-139.08 57.61a196.655 196.655 0 0 0-57.61 139.08V698.7c-.01 25.84 5.08 51.42 14.96 75.29s24.36 45.56 42.63 63.83 39.95 32.76 63.82 42.65a196.67 196.67 0 0 0 75.28 14.98h167.68c3.03 0 5.46-2.43 5.46-5.42V133.42c.6-2.99-1.83-5.42-5.46-5.42zm-56.11 705.88H324.7c-17.76.13-35.36-3.33-51.75-10.18s-31.22-16.94-43.61-29.67c-25.3-25.35-39.81-59.1-39.81-95.32V324.69c-.13-17.75 3.33-35.35 10.17-51.74a131.695 131.695 0 0 1 29.64-43.62c25.39-25.3 59.14-39.81 95.36-39.81h111.57v644.36zm402.12-647.67a196.655 196.655 0 0 0-139.08-57.61H580.48c-3.03 0-4.82 2.43-4.82 4.82v757.16c-.6 2.99 1.79 5.42 5.42 5.42h118.23a196.69 196.69 0 0 0 139.08-57.61A196.655 196.655 0 0 0 896 699.31V325.29a196.69 196.69 0 0 0-57.61-139.08zm-111.3 441.92c-42.83 0-77.82-34.99-77.82-77.82s34.98-77.82 77.82-77.82c42.83 0 77.82 34.99 77.82 77.82s-34.99 77.82-77.82 77.82z" fill="currentColor" stroke="none" />
    </template>

    <!-- Gyro Aim Glyph (Gimbal / Gyroscopic Crosshair) -->
    <template v-else-if="name === 'gyro'">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2" />
      <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-30 12 12)" stroke="currentColor" stroke-width="1.6" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
      <line x1="12" y1="2" x2="12" y2="5" stroke="currentColor" stroke-width="2" />
      <line x1="12" y1="19" x2="12" y2="22" stroke="currentColor" stroke-width="2" />
      <line x1="2" y1="12" x2="5" y2="12" stroke="currentColor" stroke-width="2" />
      <line x1="19" y1="12" x2="22" y2="12" stroke="currentColor" stroke-width="2" />
    </template>

    <!-- Touchpad Glyph -->
    <template v-else-if="name === 'touchpad'">
      <rect x="2.5" y="5" width="19" height="14" rx="3.5" stroke="currentColor" stroke-width="1.8" fill="none" />
      <line x1="12" y1="14" x2="12" y2="19" stroke="currentColor" stroke-width="1.8" />
      <line x1="2.5" y1="14" x2="21.5" y2="14" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2" />
      <circle cx="12" cy="9.5" r="1.5" fill="currentColor" stroke="none" />
    </template>
  </svg>
</template>

<style scoped>
.cosmic-icon {
  display: inline-block;
  vertical-align: middle;
  flex-shrink: 0;
}
</style>

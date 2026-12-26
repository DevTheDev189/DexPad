<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';

const emit = defineEmits<{
  (e: 'done'): void;
}>();

const isExiting = ref(false);
let exitTimer: ReturnType<typeof setTimeout> | null = null;
let doneTimer: ReturnType<typeof setTimeout> | null = null;

const finishSplash = () => {
  if (isExiting.value) return;
  if (exitTimer) clearTimeout(exitTimer);
  if (doneTimer) clearTimeout(doneTimer);
  isExiting.value = true;
  doneTimer = setTimeout(() => {
    emit('done');
  }, 560);
};

onMounted(() => {
  exitTimer = setTimeout(() => {
    finishSplash();
  }, 1750);
});

onUnmounted(() => {
  if (exitTimer) clearTimeout(exitTimer);
  if (doneTimer) clearTimeout(doneTimer);
});
</script>

<template>
  <div
    class="startup-splash-overlay"
    :class="{ 'is-exiting': isExiting }"
    @click="finishSplash"
  >
    <!-- Ambient Radial Glow + Shockwave Rings -->
    <div class="splash-ambient-glow"></div>
    <div class="impact-ring ring-1"></div>
    <div class="impact-ring ring-2"></div>
    <div class="impact-flash"></div>

    <!-- Animated Vector Stage -->
    <div class="splash-stage">
      <svg
        viewBox="0 0 180 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        class="splash-vector-svg"
      >
        <defs>
          <linearGradient id="splash-accent-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="var(--accent-custom, #38bdf8)" />
            <stop offset="100%" stop-color="var(--accent-skew-1, #0284c7)" />
          </linearGradient>

          <linearGradient id="splash-surface-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#1e293b" />
            <stop offset="100%" stop-color="#090d16" />
          </linearGradient>

          <linearGradient id="splash-sheen-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="rgba(255, 255, 255, 0)" />
            <stop offset="45%" stop-color="rgba(255, 255, 255, 0)" />
            <stop offset="50%" stop-color="rgba(255, 255, 255, 0.28)" />
            <stop offset="55%" stop-color="rgba(255, 255, 255, 0)" />
            <stop offset="100%" stop-color="rgba(255, 255, 255, 0)" />
          </linearGradient>

          <clipPath id="splash-tile-clip">
            <rect x="42" y="42" width="96" height="96" rx="24" />
          </clipPath>

          <filter id="splash-drop-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="rgba(0, 0, 0, 0.55)" />
          </filter>

          <filter id="splash-bar-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="rgba(0, 0, 0, 0.45)" />
          </filter>
        </defs>

        <!-- Squircle Tile Container (locks in right as the X collides) -->
        <g class="tile-group" filter="url(#splash-drop-shadow)">
          <rect
            x="42"
            y="42"
            width="96"
            height="96"
            rx="24"
            fill="url(#splash-surface-grad)"
            stroke="rgba(255, 255, 255, 0.18)"
            stroke-width="1.6"
          />
          <!-- Specular Sheen Sweep clipped inside tile -->
          <g clip-path="url(#splash-tile-clip)">
            <rect
              x="-60"
              y="-60"
              width="300"
              height="300"
              fill="url(#splash-sheen-grad)"
              class="tile-sheen"
            />
          </g>
        </g>

        <!-- X Stroke 1: Cyan Capsule swooping from Top-Left -->
        <g transform="translate(40, 40)">
          <g class="x-bar-left">
            <rect
              x="20"
              y="41"
              width="60"
              height="18"
              rx="9"
              transform="rotate(45 50 50)"
              fill="url(#splash-accent-grad)"
              filter="url(#splash-bar-glow)"
            />
          </g>

          <!-- X Stroke 2: White Contoured Bar swooping from Top-Right -->
          <g class="x-bar-right">
            <path
              d="M 65,21 C 69.4,25.4 69.4,32.6 65,37 L 57,45 L 45,57 L 37,65 C 32.6,69.4 25.4,69.4 21,65 C 16.6,60.6 16.6,53.4 21,49 L 29,41 Z"
              transform="translate(0, 3)"
              fill="#f8fafc"
              filter="url(#splash-bar-glow)"
            />
          </g>
        </g>
      </svg>

      <!-- Masked Wordmark & Tagline -->
      <div class="wordmark-mask">
        <div class="splash-wordmark">
          <span class="word-dex">Dex</span><span class="word-pad">Pad</span>
        </div>
      </div>
      <p class="splash-tagline">Universal Controller Studio</p>
    </div>
  </div>
</template>

<style scoped>
.startup-splash-overlay {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: radial-gradient(
    circle at 50% 46%,
    rgba(15, 23, 42, 0.92) 0%,
    rgba(2, 6, 16, 0.98) 72%
  );
  backdrop-filter: blur(30px) saturate(165%);
  -webkit-backdrop-filter: blur(30px) saturate(165%);
  cursor: pointer;
  user-select: none;
  transition:
    opacity 0.56s cubic-bezier(0.22, 1, 0.36, 1),
    backdrop-filter 0.56s cubic-bezier(0.22, 1, 0.36, 1);
}

/* Ambient Glow */
.splash-ambient-glow {
  position: absolute;
  width: 520px;
  height: 520px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(var(--accent-custom-rgb, 56, 189, 248), 0.34) 0%,
    rgba(var(--accent-custom-rgb, 56, 189, 248), 0.08) 46%,
    transparent 72%
  );
  filter: blur(30px);
  pointer-events: none;
  animation: glowPulseIn 1.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

/* Impact Shockwave Rings when the X strokes collide (~0.42s) */
.impact-ring {
  position: absolute;
  width: 140px;
  height: 140px;
  border-radius: 50%;
  border: 2px solid rgba(var(--accent-custom-rgb, 56, 189, 248), 0.65);
  opacity: 0;
  pointer-events: none;
}

.ring-1 {
  animation: shockwaveRing 0.9s cubic-bezier(0.16, 1, 0.3, 1) 0.42s forwards;
}

.ring-2 {
  border-color: rgba(248, 250, 252, 0.45);
  border-width: 1.5px;
  animation: shockwaveRing 1.05s cubic-bezier(0.16, 1, 0.3, 1) 0.48s forwards;
}

.impact-flash {
  position: absolute;
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.85) 0%, rgba(56, 189, 248, 0.3) 45%, transparent 72%);
  filter: blur(8px);
  opacity: 0;
  pointer-events: none;
  animation: impactFlash 0.55s ease-out 0.41s forwards;
}

/* Center Stage */
.splash-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  transition:
    transform 0.54s cubic-bezier(0.4, 0, 0.2, 1),
    filter 0.52s ease,
    opacity 0.48s ease;
}

.splash-vector-svg {
  width: 190px;
  height: 190px;
  overflow: visible;
}

/* Squircle tile pops in as the X locks */
.tile-group {
  transform-origin: 90px 90px;
  opacity: 0;
  animation: tileLockIn 0.55s cubic-bezier(0.16, 1.25, 0.3, 1) 0.34s forwards;
}

.tile-sheen {
  opacity: 0;
  animation: sheenSweep 0.75s ease-in-out 0.72s forwards;
}

/* X Stroke 1: swoops from top-left */
.x-bar-left {
  transform-origin: 50px 50px;
  opacity: 0;
  animation: swoopLeft 0.52s cubic-bezier(0.18, 1.28, 0.32, 1) 0.08s forwards;
}

/* X Stroke 2: swoops from top-right */
.x-bar-right {
  transform-origin: 50px 50px;
  opacity: 0;
  animation: swoopRight 0.52s cubic-bezier(0.18, 1.28, 0.32, 1) 0.14s forwards;
}

/* Wordmark & Tagline */
.wordmark-mask {
  overflow: hidden;
  margin-top: -12px;
  padding: 2px 10px;
}

.splash-wordmark {
  font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
  font-size: 36px;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.1;
  opacity: 0;
  transform: translateY(110%);
  animation: wordmarkSlideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.54s forwards;
}

.word-dex {
  color: #f8fafc;
}

.word-pad {
  color: var(--accent-custom, #38bdf8);
  text-shadow: 0 0 24px rgba(var(--accent-custom-rgb, 56, 189, 248), 0.5);
}

.splash-tagline {
  margin: 8px 0 0;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: rgba(248, 250, 252, 0.62);
  opacity: 0;
  transform: translateY(8px);
  animation: taglineReveal 0.55s cubic-bezier(0.16, 1, 0.3, 1) 0.72s forwards;
}

/* ============================================================================
   STEAM BIG PICTURE FLY-OUT EXIT
   ============================================================================ */
.startup-splash-overlay.is-exiting {
  opacity: 0;
  backdrop-filter: blur(0px);
  -webkit-backdrop-filter: blur(0px);
  pointer-events: none;
}

.startup-splash-overlay.is-exiting .splash-stage {
  transform: scale(1.36);
  filter: blur(18px);
  opacity: 0;
}

.startup-splash-overlay.is-exiting .splash-ambient-glow {
  transform: scale(1.7);
  opacity: 0;
  transition: transform 0.55s ease, opacity 0.45s ease;
}

/* ============================================================================
   KEYFRAMES
   ============================================================================ */
@keyframes swoopLeft {
  0% {
    opacity: 0;
    transform: translate(-150px, -150px) scale(0.45) rotate(-18deg);
    filter: blur(6px);
  }
  70% {
    opacity: 1;
    filter: blur(0px);
  }
  100% {
    opacity: 1;
    transform: translate(0, 0) scale(1) rotate(0deg);
    filter: blur(0px);
  }
}

@keyframes swoopRight {
  0% {
    opacity: 0;
    transform: translate(150px, -150px) scale(0.45) rotate(18deg);
    filter: blur(6px);
  }
  70% {
    opacity: 1;
    filter: blur(0px);
  }
  100% {
    opacity: 1;
    transform: translate(0, 0) scale(1) rotate(0deg);
    filter: blur(0px);
  }
}

@keyframes tileLockIn {
  0% {
    opacity: 0;
    transform: scale(0.68);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes sheenSweep {
  0% {
    opacity: 1;
    transform: translate(-120px, -120px);
  }
  100% {
    opacity: 1;
    transform: translate(120px, 120px);
  }
}

@keyframes shockwaveRing {
  0% {
    opacity: 0.9;
    transform: scale(0.35);
  }
  100% {
    opacity: 0;
    transform: scale(3.4);
  }
}

@keyframes impactFlash {
  0% {
    opacity: 0;
    transform: scale(0.3);
  }
  25% {
    opacity: 0.95;
    transform: scale(1.25);
  }
  100% {
    opacity: 0;
    transform: scale(2.2);
  }
}

@keyframes glowPulseIn {
  0% {
    opacity: 0;
    transform: scale(0.4);
  }
  45% {
    opacity: 1;
    transform: scale(1.1);
  }
  100% {
    opacity: 0.88;
    transform: scale(1);
  }
}

@keyframes wordmarkSlideUp {
  0% {
    opacity: 0;
    transform: translateY(110%);
    letter-spacing: 0.08em;
  }
  100% {
    opacity: 1;
    transform: translateY(0%);
    letter-spacing: -0.03em;
  }
}

@keyframes taglineReveal {
  0% {
    opacity: 0;
    transform: translateY(8px);
    letter-spacing: 0.36em;
  }
  100% {
    opacity: 1;
    transform: translateY(0);
    letter-spacing: 0.24em;
  }
}
</style>

import type { Profile } from '../types/keymap';

export interface GameDatabaseEntry {
  id: string;
  name: string;
  keywords: string[];
  genre: string;
  coverUrl: string;
  description: string;
  defaultProfile?: Partial<Profile>;
}

export const GAMES_DATABASE: GameDatabaseEntry[] = [
  {
    id: 'minecraft',
    name: 'Minecraft',
    keywords: ['minecraft', 'mojang', 'sandbox', 'survival', 'blocks', 'java', 'bedrock'],
    genre: 'Sandbox / Survival',
    coverUrl: 'https://media.rawg.io/media/games/b4e/b4e4c73d5aa4ec66bbf75375c4847a2b.jpg',
    description: 'WASD walking, mouse camera, space jump, shift sneak, Q drop item, E inventory, L2 place, R2 mine.',
    defaultProfile: {
      name: 'Minecraft',
      gameTitle: 'Minecraft',
      genre: 'Sandbox / Survival',
      sticks: {
        left: { mode: 'digital_keys', deadzone: 180, up: 'w', down: 's', left: 'a', right: 'd' },
        right: { mode: 'mouse', deadzone: 45, sensitivity: 1.35, curve: 'exponential' },
      },
      buttons: {
        a: { type: 'key', code: 'KEY_SPACE' },
        b: { type: 'key', code: 'KEY_LEFT_SHIFT' },
        x: { type: 'key', code: 'q' },
        y: { type: 'key', code: 'e' },
        l1: { type: 'mouse_scroll', delta: 1, repeat_ms: 0 },
        r1: { type: 'mouse_scroll', delta: -1, repeat_ms: 0 },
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
  },
];

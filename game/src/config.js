// Every tuning number and colour for Emberwild, in one place. The world is a fixed
// 2560x1600 island; the renderer shows a 1280x720 window of it through a camera that
// follows the player, so no rule below depends on the screen size.
export const WORLD = { width: 2560, height: 1600, tile: 64 };
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 75 s of daylight, 45 s of night. */
export const DAY_LENGTH = 120;
export const DAY_FRACTION = 0.625;

export const PLAYER = {
  radius: 16,
  speed: 235,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second; a full belly lasts about two and a half minutes. */
  hungerDrain: 0.65,
  /** Health lost per second once hunger hits zero. */
  starveDamage: 2,
  /** Health regained per second while standing in a campfire's warmth. */
  campfireHeal: 1.5,
  gatherRange: 110,
  attackRange: 78,
  attackDamage: 25,
  attackCooldown: 0.45,
};

export const WOLF = {
  radius: 15,
  health: 50,
  speed: 148,
  damage: 8,
  attackCooldown: 1.0,
  /** Wolves will not step inside a campfire's glow. */
  campfireKeepOut: 175,
  /** How far a wolf can smell the player from. */
  senseRange: 900,
};

export const NODE = {
  tree: { hits: 3, yield: 1, yieldAxe: 2, regrow: 60 },
  rock: { hits: 3, yield: 1, yieldAxe: 2, regrow: 75 },
  bush: { hits: 3, yield: 1, yieldAxe: 2, regrow: 45 },
  grass: { hits: 2, yield: 1, yieldAxe: 2, regrow: 30 },
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1' },
  wall: { wood: 3, label: 'Wooden wall', key: '2' },
  torch: { wood: 2, fiber: 1, label: 'Torch', key: '3' },
  axe: { wood: 2, stone: 2, label: 'Stone axe', key: '4' },
};

export const SCORE = { gather: 1, wolf: 10, night: 50 };
/** Survive this many nights and the island is yours. */
export const WIN_NIGHTS = 3;

export const PALETTE = {
  backdrop: '#0d1b2a',
  deepWater: '#16324a',
  water: '#1e4a68',
  shallow: '#2a6b8a',
  sand: '#d9c08a',
  grass: '#5d8a48',
  grassDark: '#4c7539',
  grassLight: '#6f9a55',
  forestFloor: '#476b33',
  tree: '#2e5d33',
  treeDark: '#24492a',
  treeLight: '#3f7a44',
  pine: '#1f4d2e',
  rock: '#8d8d94',
  rockDark: '#6f6f77',
  berry: '#c94f6d',
  player: '#e8b64c',
  playerCoat: '#b65c2e',
  wolf: '#3a3f4a',
  wolfEye: '#ffd166',
  fire: '#ff9f1c',
  fireCore: '#ffe66d',
  wood: '#8a5a33',
  text: '#f4efe4',
  muted: '#c9c2ae',
  panel: 'rgba(16, 24, 32, 0.82)',
  hudBar: 'rgba(10, 14, 20, 0.55)',
  nightTint: 'rgba(8, 16, 44, 0.55)',
  duskTint: 'rgba(64, 32, 16, 0.22)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberwild.best';

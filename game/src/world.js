// Emberwild's rules and state, with no drawing and no browser in it: the island, its
// trees, rocks, berry bushes and grass, the player's health and hunger, the day/night
// cycle, crafting and building, and the wolves that hunt after dark. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react (sounds,
// toasts) without the world knowing about screens or sound.
import { CRAFT, DAY_FRACTION, DAY_LENGTH, NODE, PLAYER, SCORE, WIN_NIGHTS, WOLF, WORLD } from './config.js';
import { createNoise } from './random.js';

export const EVENT_GATHER = 1;
export const EVENT_CRAFT = 2;
export const EVENT_HIT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_NIGHT = 16;
export const EVENT_DAWN = 32;
export const EVENT_OVER = 64;
export const EVENT_WIN = 128;
export const EVENT_EAT = 256;
export const EVENT_HOWLED = 512;
export const EVENT_RAIN = 1024;

export const ITEM_WOOD = 'wood';
export const ITEM_STONE = 'stone';
export const ITEM_BERRY = 'berry';
export const ITEM_FIBER = 'fiber';
export const ITEM_MEAT = 'meat';
export const ITEMS = [ITEM_WOOD, ITEM_STONE, ITEM_BERRY, ITEM_FIBER, ITEM_MEAT];

const TILE_WATER = 0;
const TILE_SAND = 1;
const TILE_GRASS = 2;
const TILE_FOREST = 3;

export const NODE_TREE = 'tree';
export const NODE_ROCK = 'rock';
export const NODE_BUSH = 'bush';
export const NODE_GRASS = 'grass';

export const BUILD_CAMPFIRE = 'campfire';
export const BUILD_WALL = 'wall';
export const BUILD_TORCH = 'torch';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const noise = createNoise(random);
  const cols = Math.ceil(WORLD.width / WORLD.tile);
  const rows = Math.ceil(WORLD.height / WORLD.tile);
  const tiles = new Uint8Array(cols * rows);
  const shade = new Float32Array(cols * rows);
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({ x: random() * WORLD.width, y: random() * WORLD.height * 0.7, r: 0.6 + random() * 1.4, tw: random() * Math.PI * 2 });
  }
  const clouds = [];
  for (let i = 0; i < 7; i += 1) {
    clouds.push({ x: random() * WORLD.width, y: random() * WORLD.height * 0.6, s: 90 + random() * 130, speed: 6 + random() * 10 });
  }

  // The island: a radial landmass with a noisy shoreline and one inland lake.
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = (col + 0.5) * WORLD.tile;
      const y = (row + 0.5) * WORLD.tile;
      const d = Math.hypot((x - cx) / (WORLD.width / 2), (y - cy) / (WORLD.height / 2));
      const wobble = noise(x * 0.0022, y * 0.0022) * 0.22;
      const lake = Math.hypot((x - 1850) / 260, (y - 480) / 200);
      let tile = TILE_GRASS;
      if (d + wobble > 0.98) tile = TILE_WATER;
      else if (d + wobble > 0.9) tile = TILE_SAND;
      else if (lake < 1) tile = TILE_WATER;
      else if (lake < 1.18) tile = TILE_SAND;
      else if (noise(x * 0.004, y * 0.004) > 0.28) tile = TILE_FOREST;
      tiles[row * cols + col] = tile;
      shade[row * cols + col] = noise(x * 0.02, y * 0.02) * 0.5 + noise(x * 0.008, y * 0.008) * 0.5;
    }
  }
  function tileAt(x, y) {
    const col = clamp(Math.floor(x / WORLD.tile), 0, cols - 1);
    const row = clamp(Math.floor(y / WORLD.tile), 0, rows - 1);
    return tiles[row * cols + col];
  }
  function isLand(x, y) {
    return tileAt(x, y) !== TILE_WATER;
  }
  function randomLandPoint(margin) {
    for (let tries = 0; tries < 200; tries += 1) {
      const x = margin + random() * (WORLD.width - margin * 2);
      const y = margin + random() * (WORLD.height - margin * 2);
      if (isLand(x, y) && tileAt(x, y) !== TILE_SAND) return { x, y };
    }
    return { x: cx, y: cy };
  }

  const nodes = [];
  function scatterNodes(kind, count) {
    for (let i = 0; i < count; i += 1) {
      const p = randomLandPoint(90);
      const spec = NODE[kind];
      nodes.push({
        kind, x: p.x, y: p.y, hits: spec.hits, maxHits: spec.hits,
        regrow: 0, variant: random(), sway: random() * Math.PI * 2,
      });
    }
  }
  scatterNodes(NODE_TREE, 90);
  scatterNodes(NODE_ROCK, 42);
  scatterNodes(NODE_BUSH, 46);
  scatterNodes(NODE_GRASS, 70);

  const state = {
    tiles, cols, rows, shade, stars, clouds,
    player: {
      x: cx, y: cy + 120, vx: 0, vy: 0, facing: 1, moving: false,
      health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
      swing: 0, hurt: 0, hasAxe: false, eating: 0,
    },
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 },
    nodes,
    buildings: [],
    wolves: [],
    particles: [],
    time: 6, // seconds into the first day; dawn light
    day: 1,
    nightsSurvived: 0,
    isNight: false,
    wasNight: false,
    score: 0,
    gathered: 0,
    wolvesDown: 0,
    built: 0,
    rain: 0,
    rainTimer: 55 + random() * 40,
    wolfTimer: 0,
    howled: false,
    over: false,
    won: false,
    message: '',
    messageTimer: 0,
    stats: { treesChopped: 0, crafted: 0 },
  };

  function say(text) {
    state.message = text;
    state.messageTimer = 3.2;
  }

  function reset() {
    state.player.x = cx;
    state.player.y = cy + 120;
    state.player.health = PLAYER.maxHealth;
    state.player.hunger = PLAYER.maxHunger;
    state.player.hasAxe = false;
    state.player.swing = 0;
    state.player.hurt = 0;
    state.inventory = { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 };
    state.buildings = [];
    state.wolves = [];
    state.particles = [];
    state.time = 6;
    state.day = 1;
    state.nightsSurvived = 0;
    state.isNight = false;
    state.wasNight = false;
    state.score = 0;
    state.gathered = 0;
    state.wolvesDown = 0;
    state.built = 0;
    state.rain = 0;
    state.rainTimer = 55 + random() * 40;
    state.wolfTimer = 0;
    state.howled = false;
    state.over = false;
    state.won = false;
    state.message = '';
    state.messageTimer = 0;
    for (const node of nodes) {
      node.hits = node.maxHits;
      node.regrow = 0;
    }
  }

  function nodeYield(kind) {
    const spec = NODE[kind];
    return state.player.hasAxe ? spec.yieldAxe : spec.yield;
  }
  function nodeItem(kind) {
    return kind === NODE_TREE ? ITEM_WOOD : kind === NODE_ROCK ? ITEM_STONE : kind === NODE_BUSH ? ITEM_BERRY : ITEM_FIBER;
  }

  function nearestNode(maxRange) {
    const p = state.player;
    let best = null;
    let bestD = maxRange;
    for (const node of nodes) {
      if (node.hits <= 0) continue;
      const d = distance(p.x, p.y, node.x, node.y);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  function nearestNodeOfKind(kind, maxRange) {
    const p = state.player;
    let best = null;
    let bestD = maxRange;
    for (const node of nodes) {
      if (node.kind !== kind || node.hits <= 0) continue;
      const d = distance(p.x, p.y, node.x, node.y);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  function gather(node) {
    const item = nodeItem(node.kind);
    const amount = nodeYield(node.kind);
    node.hits -= 1;
    state.inventory[item] += amount;
    state.gathered += amount;
    state.score += SCORE.gather * amount;
    state.player.swing = 0.28;
    if (node.hits <= 0) {
      node.regrow = NODE[node.kind].regrow;
      if (node.kind === NODE_TREE) state.stats.treesChopped += 1;
    }
    burst(node.x, node.y - 10, item === ITEM_WOOD ? '#8a5a33' : item === ITEM_STONE ? '#9a9aa2' : item === ITEM_BERRY ? '#c94f6d' : '#7fae5a', 6);
    return { item, amount };
  }

  function gatherNearest() {
    const node = nearestNode(PLAYER.gatherRange);
    if (!node) return null;
    return gather(node);
  }

  function craft(kind) {
    const cost = CRAFT[kind];
    const inv = state.inventory;
    for (const key of Object.keys(cost)) {
      if (key === 'label' || key === 'key') continue;
      if ((inv[key] ?? 0) < cost[key]) return { ok: false, reason: `Need ${cost[key]} ${key}` };
    }
    for (const key of Object.keys(cost)) {
      if (key === 'label' || key === 'key') continue;
      inv[key] -= cost[key];
    }
    const p = state.player;
    if (kind === 'axe') {
      p.hasAxe = true;
      state.stats.crafted += 1;
      return { ok: true, built: 'axe' };
    }
    const angle = p.facing >= 0 ? 0 : Math.PI;
    const place = kind === 'campfire'
      ? { x: p.x + Math.cos(angle) * 74, y: p.y + 14 }
      : { x: p.x + Math.cos(angle) * 62, y: p.y };
    if (!isLand(place.x, place.y)) {
      // Refund and refuse: no building in the water.
      for (const key of Object.keys(cost)) {
        if (key === 'label' || key === 'key') continue;
        inv[key] += cost[key];
      }
      return { ok: false, reason: 'No room here — too close to water' };
    }
    const building = { kind, x: place.x, y: place.y, age: 0, flame: random() * Math.PI * 2 };
    state.buildings.push(building);
    state.built += 1;
    state.stats.crafted += 1;
    burst(place.x, place.y - 8, '#ffb347', 10);
    return { ok: true, built: kind };
  }

  function canAfford(kind) {
    const cost = CRAFT[kind];
    for (const key of Object.keys(cost)) {
      if (key === 'label' || key === 'key') continue;
      if ((state.inventory[key] ?? 0) < cost[key]) return false;
    }
    return true;
  }

  function eat(kind) {
    const p = state.player;
    if ((state.inventory[kind] ?? 0) <= 0) return { ok: false, reason: kind === ITEM_BERRY ? 'No berries' : 'No meat' };
    const nearFire = nearestBuilding(BUILD_CAMPFIRE, 190) !== null;
    state.inventory[kind] -= 1;
    let hunger = 0;
    let health = 0;
    if (kind === ITEM_BERRY) {
      hunger = 25;
      health = 5;
    } else if (nearFire) {
      hunger = 32;
      health = 10;
    } else {
      hunger = 12;
      health = 0;
    }
    p.hunger = clamp(p.hunger + hunger, 0, PLAYER.maxHunger);
    p.health = clamp(p.health + health, 0, PLAYER.maxHealth);
    p.eating = 0.5;
    return { ok: true, hunger, health, cooked: kind === ITEM_MEAT && nearFire };
  }

  function nearestBuilding(kind, maxRange) {
    const p = state.player;
    let best = null;
    let bestD = maxRange;
    for (const b of state.buildings) {
      if (kind && b.kind !== kind) continue;
      const d = distance(p.x, p.y, b.x, b.y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x, y,
        vx: (random() - 0.5) * 130,
        vy: -40 - random() * 90,
        life: 0.5 + random() * 0.4,
        maxLife: 0.9,
        color,
        size: 2 + random() * 3,
      });
    }
  }

  function spawnWolf() {
    const p = state.player;
    const angle = random() * Math.PI * 2;
    const dist = 620 + random() * 260;
    let x = clamp(p.x + Math.cos(angle) * dist, 60, WORLD.width - 60);
    let y = clamp(p.y + Math.sin(angle) * dist, 60, WORLD.height - 60);
    if (!isLand(x, y)) {
      x = clamp(p.x + (random() - 0.5) * 500, 60, WORLD.width - 60);
      y = clamp(p.y - 420, 60, WORLD.height - 60);
    }
    state.wolves.push({ x, y, health: WOLF.health, attackTimer: 0, phase: random() * Math.PI * 2, flash: 0 });
  }

  function nearestWolf(maxRange) {
    const p = state.player;
    let best = null;
    let bestD = maxRange;
    for (const wolf of state.wolves) {
      const d = distance(p.x, p.y, wolf.x, wolf.y);
      if (d < bestD) {
        bestD = d;
        best = wolf;
      }
    }
    return best;
  }

  function attack() {
    const p = state.player;
    if (p.swing > 0) return null;
    p.swing = PLAYER.attackCooldown;
    const wolf = nearestWolf(PLAYER.attackRange + 14);
    if (!wolf) {
      // A swing at the air still shakes the nearest tree, if one is close.
      const node = nearestNode(PLAYER.gatherRange);
      if (node) return gather(node);
      return { swung: true };
    }
    const damage = p.hasAxe ? PLAYER.attackDamage + 15 : PLAYER.attackDamage;
    wolf.health -= damage;
    wolf.flash = 0.18;
    burst(wolf.x, wolf.y - 8, '#e8e8e8', 5);
    if (wolf.health <= 0) {
      state.wolves.splice(state.wolves.indexOf(wolf), 1);
      state.wolvesDown += 1;
      state.score += SCORE.wolf;
      state.inventory[ITEM_MEAT] += 1;
      burst(wolf.x, wolf.y, '#ffd166', 12);
      return { wolfDown: true };
    }
    return { hitWolf: true };
  }

  function buildingBlocks(x, y) {
    for (const b of state.buildings) {
      if (b.kind === BUILD_WALL && distance(x, y, b.x, b.y) < 34) return true;
    }
    return false;
  }

  function step(dt, moveX, moveY) {
    if (state.over) return 0;
    let events = 0;
    const p = state.player;

    // --- clock, day and night ---
    const prevTime = state.time;
    state.time += dt;
    const phase = (state.time % DAY_LENGTH) / DAY_LENGTH;
    state.isNight = phase >= DAY_FRACTION;
    state.day = 1 + Math.floor(state.time / DAY_LENGTH);
    if (state.isNight && !state.wasNight) {
      events |= EVENT_NIGHT;
      state.wolfTimer = 1.5;
      state.howled = false;
    }
    if (!state.isNight && state.wasNight) {
      events |= EVENT_DAWN;
      state.nightsSurvived += 1;
      state.score += SCORE.night;
      if (state.nightsSurvived >= WIN_NIGHTS && !state.won) {
        state.won = true;
        events |= EVENT_WIN;
      }
    }
    state.wasNight = state.isNight;

    // --- weather: rain comes and goes ---
    state.rainTimer -= dt;
    if (state.rainTimer <= 0) {
      if (state.rain > 0) {
        state.rain = 0;
        state.rainTimer = 60 + random() * 60;
      } else {
        state.rain = 1;
        state.rainTimer = 18 + random() * 14;
        events |= EVENT_RAIN;
      }
    }

    // --- movement ---
    const len = Math.hypot(moveX, moveY);
    p.moving = len > 0;
    if (len > 0) {
      const nx = clamp(p.x + (moveX / len) * PLAYER.speed * dt, 24, WORLD.width - 24);
      const ny = clamp(p.y + (moveY / len) * PLAYER.speed * dt, 24, WORLD.height - 24);
      if (isLand(nx, p.y) && !buildingBlocks(nx, p.y)) p.x = nx;
      if (isLand(p.x, ny) && !buildingBlocks(p.x, ny)) p.y = ny;
      p.facing = moveX !== 0 ? Math.sign(moveX) : p.facing;
    }

    // --- hunger and health ---
    p.hunger = clamp(p.hunger - PLAYER.hungerDrain * dt, 0, PLAYER.maxHunger);
    if (p.hunger <= 0) p.health -= PLAYER.starveDamage * dt;
    if (nearestBuilding(BUILD_CAMPFIRE, 170)) {
      p.health = clamp(p.health + PLAYER.campfireHeal * dt, 0, PLAYER.maxHealth);
    }
    if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);
    if (p.hurt > 0) p.hurt = Math.max(0, p.hurt - dt);
    if (p.eating > 0) p.eating = Math.max(0, p.eating - dt);

    // --- nodes regrow ---
    for (const node of nodes) {
      if (node.hits <= 0 && node.regrow > 0) {
        node.regrow -= dt;
        if (node.regrow <= 0) node.hits = node.maxHits;
      }
    }

    // --- wolves ---
    if (state.isNight) {
      state.wolfTimer -= dt;
      const want = Math.min(2 + state.day, 6);
      if (state.wolfTimer <= 0 && state.wolves.length < want) {
        spawnWolf();
        state.wolfTimer = 9 + random() * 6;
        if (!state.howled) {
          state.howled = true;
          events |= EVENT_HOWLED;
        }
      }
    }
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const wolf = state.wolves[i];
      if (wolf.flash > 0) wolf.flash = Math.max(0, wolf.flash - dt);
      if (wolf.attackTimer > 0) wolf.attackTimer = Math.max(0, wolf.attackTimer - dt);
      const d = distance(wolf.x, wolf.y, p.x, p.y);
      const fire = nearestBuilding(BUILD_CAMPFIRE, WOLF.campfireKeepOut + 60);
      let tx = p.x;
      let ty = p.y;
      if (fire) {
        const fd = distance(wolf.x, wolf.y, fire.x, fire.y);
        if (fd < WOLF.campfireKeepOut) {
          // Circle the glow, waiting for the fire to die — it never does.
          const a = Math.atan2(wolf.y - fire.y, wolf.x - fire.x) + dt * 0.35;
          tx = fire.x + Math.cos(a) * WOLF.campfireKeepOut;
          ty = fire.y + Math.sin(a) * WOLF.campfireKeepOut;
        }
      }
      if (d > WOLF.senseRange && !fire) {
        // Too far to smell: drift.
        wolf.phase += dt;
        tx = wolf.x + Math.cos(wolf.phase) * 30;
        ty = wolf.y + Math.sin(wolf.phase) * 30;
      }
      const dx = tx - wolf.x;
      const dy = ty - wolf.y;
      const dl = Math.hypot(dx, dy);
      if (dl > 1) {
        let nx = wolf.x + (dx / dl) * WOLF.speed * dt;
        let ny = wolf.y + (dy / dl) * WOLF.speed * dt;
        if (!isLand(nx, wolf.y)) nx = wolf.x;
        if (!isLand(wolf.x, ny)) ny = wolf.y;
        if (!buildingBlocks(nx, ny)) {
          wolf.x = nx;
          wolf.y = ny;
        }
      }
      if (d < PLAYER.radius + WOLF.radius + 6 && wolf.attackTimer <= 0) {
        wolf.attackTimer = WOLF.attackCooldown;
        p.health -= WOLF.damage;
        p.hurt = 0.4;
        events |= EVENT_HIT;
      }
    }

    // --- clouds drift, particles fall ---
    for (const cloud of clouds) {
      cloud.x += cloud.speed * dt;
      if (cloud.x - cloud.s > WORLD.width) cloud.x = -cloud.s;
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 160 * dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    // --- messages fade ---
    if (state.messageTimer > 0) state.messageTimer = Math.max(0, state.messageTimer - dt);

    // --- death ---
    if (p.health <= 0) {
      p.health = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  // --- shot staging: the same code paths the player uses, driven by the script ---
  function setTimeOfDay(secondsIntoDay) {
    state.time = (state.day - 1) * DAY_LENGTH + secondsIntoDay;
    const phase = (state.time % DAY_LENGTH) / DAY_LENGTH;
    state.isNight = phase >= DAY_FRACTION;
    state.wasNight = state.isNight;
  }
  function give(item, amount) {
    state.inventory[item] = (state.inventory[item] ?? 0) + amount;
  }
  function placePlayer(x, y) {
    state.player.x = clamp(x, 24, WORLD.width - 24);
    state.player.y = clamp(y, 24, WORLD.height - 24);
  }
  function spawnWolfAt(x, y) {
    state.wolves.push({ x, y, health: WOLF.health, attackTimer: 0, phase: random() * Math.PI * 2, flash: 0 });
  }
  function buildAt(kind, x, y) {
    state.buildings.push({ kind, x, y, age: 0, flame: random() * Math.PI * 2 });
    if (kind === BUILD_CAMPFIRE || kind === BUILD_TORCH || kind === BUILD_WALL) state.built += 1;
  }

  reset();
  return {
    state, reset, step, gatherNearest, gather, craft, canAfford, eat, attack,
    nearestNode, nearestNodeOfKind, nearestWolf, nearestBuilding, tileAt, isLand,
    setTimeOfDay, give, placePlayer, spawnWolfAt, buildAt, say,
    cols, rows, WORLD,
  };
}

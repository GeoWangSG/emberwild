// Drawing only: the world's state and the current screen in, pixels out. A 1280x720
// window onto the island through a camera that follows the player, with a day/night
// lighting pass, campfire and torch glow, rain, and a HUD drawn in the same hand-painted
// style as the world. All art is canvas shapes — no images, no network.
import { CRAFT, DAY_FRACTION, DAY_LENGTH, PALETTE, PLAYER, VIEW, WORLD } from './config.js';
import { BUILD_CAMPFIRE, BUILD_TORCH, BUILD_WALL, ITEMS, ITEM_BERRY, ITEM_FIBER, ITEM_MEAT, ITEM_STONE, ITEM_WOOD, NODE_BUSH, NODE_GRASS, NODE_ROCK, NODE_TREE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lightCtx = light.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, camX: 0, camY: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    light.width = width;
    light.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    ctx.font = `${weight ? '700 ' : ''}${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align ?? 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function bar(x, y, w, h, fraction, fill, label, icon) {
    ctx.fillStyle = PALETTE.hudBar;
    roundRect(x - 4, y - 4, w + 8, h + 8, 6);
    ctx.fill();
    ctx.fillStyle = '#20262e';
    roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = fill;
    if (fraction > 0) {
      roundRect(x, y, Math.max(6, w * fraction), h, 4);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 ${h - 3}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${icon} ${label}`, x + 8, y + h / 2 + 0.5);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 239, 228, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // --- brightness of the scene, 1 at noon, ~0.22 at midnight ---
  function brightness(state) {
    const phase = (state.time % DAY_LENGTH) / DAY_LENGTH;
    if (phase < 0.55) return 1;
    if (phase < DAY_FRACTION) return 1 - ((phase - 0.55) / (DAY_FRACTION - 0.55)) * 0.75;
    if (phase < 0.94) return 0.25;
    return 0.25 + ((phase - 0.94) / 0.06) * 0.75;
  }
  function isDusk(state) {
    const phase = (state.time % DAY_LENGTH) / DAY_LENGTH;
    return (phase > 0.55 && phase < 0.72) || phase > 0.94;
  }

  function drawTerrain(state, now) {
    const camX = view.camX;
    const camY = view.camY;
    const tile = WORLD.tile;
    const col0 = Math.max(0, Math.floor(camX / tile));
    const row0 = Math.max(0, Math.floor(camY / tile));
    const col1 = Math.min(state.cols - 1, Math.ceil((camX + VIEW.width) / tile));
    const row1 = Math.min(state.rows - 1, Math.ceil((camY + VIEW.height) / tile));
    for (let row = row0; row <= row1; row += 1) {
      for (let col = col0; col <= col1; col += 1) {
        const kind = state.tiles[row * state.cols + col];
        const x = col * tile;
        const y = row * tile;
        const s = state.shade[row * state.cols + col];
        if (kind === 0) {
          // Water: deep blue with a slow travelling shimmer.
          ctx.fillStyle = PALETTE.water;
          ctx.fillRect(x, y, tile, tile);
          ctx.strokeStyle = 'rgba(120, 190, 220, 0.35)';
          ctx.lineWidth = 2;
          const wob = Math.sin(now * 0.0012 + (x + y) * 0.01) * 6;
          ctx.beginPath();
          ctx.moveTo(x + 8, y + 20 + wob);
          ctx.quadraticCurveTo(x + 32, y + 14 + wob, x + 56, y + 20 + wob);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x + 8, y + 46 - wob);
          ctx.quadraticCurveTo(x + 32, y + 40 - wob, x + 56, y + 46 - wob);
          ctx.stroke();
        } else if (kind === 1) {
          ctx.fillStyle = s > 0.1 ? '#e2c996' : PALETTE.sand;
          ctx.fillRect(x, y, tile, tile);
          ctx.fillStyle = 'rgba(120, 95, 50, 0.25)';
          for (let i = 0; i < 3; i += 1) {
            const px = x + hash(col, row * 7 + i) * tile;
            const py = y + hash(col * 3 + i, row) * tile;
            ctx.fillRect(px, py, 3, 2);
          }
        } else {
          // Soft tonal variation: one base green, then a faint light or dark wash
          // driven by the tile's noise value, so the island reads as meadow, not
          // a checkerboard.
          const base = kind === 3 ? PALETTE.forestFloor : PALETTE.grass;
          ctx.fillStyle = base;
          ctx.fillRect(x, y, tile, tile);
          if (s > 0.05) {
            ctx.fillStyle = `rgba(255, 255, 220, ${Math.min(0.12, s * 0.14)})`;
            ctx.fillRect(x, y, tile, tile);
          } else if (s < -0.05) {
            ctx.fillStyle = `rgba(10, 30, 10, ${Math.min(0.14, -s * 0.16)})`;
            ctx.fillRect(x, y, tile, tile);
          }
          // Grass blades and wildflowers, fixed per tile so they never flicker.
          ctx.strokeStyle = 'rgba(30, 60, 25, 0.35)';
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 5; i += 1) {
            const px = x + hash(col * 5 + i, row) * tile;
            const py = y + hash(col, row * 5 + i) * tile;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + 2, py - 6);
            ctx.stroke();
          }
          if (kind === 2 && hash(col, row) > 0.86) {
            ctx.fillStyle = hash(col * 2, row) > 0.5 ? '#e8d44d' : '#e08bb0';
            ctx.beginPath();
            ctx.arc(x + hash(col, row * 3) * tile, y + hash(col * 3, row) * tile, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }

  function drawNode(node, now) {
    const { x, y } = node;
    if (node.hits <= 0) {
      // A stump or a picked bush: proof something was gathered here.
      if (node.kind === NODE_TREE) {
        ctx.fillStyle = '#6b4a2a';
        ctx.beginPath();
        ctx.ellipse(x, y, 12, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a9804f';
        ctx.beginPath();
        ctx.ellipse(x, y, 8, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    const sway = Math.sin(now * 0.001 + node.sway) * 2;
    const worn = node.hits / node.maxHits;
    if (node.kind === NODE_TREE) {
      ctx.fillStyle = '#5d4126';
      ctx.fillRect(x - 4, y - 6, 8, 22);
      const pine = node.variant > 0.45;
      if (pine) {
        ctx.fillStyle = node.variant > 0.7 ? PALETTE.pine : PALETTE.tree;
        for (let i = 0; i < 3; i += 1) {
          const w = 44 - i * 11;
          const ty = y - 14 - i * 20;
          ctx.beginPath();
          ctx.moveTo(x + sway * (i + 1) * 0.4 - w / 2, ty + 16);
          ctx.lineTo(x + sway * (i + 1) * 0.4, ty - 14);
          ctx.lineTo(x + sway * (i + 1) * 0.4 + w / 2, ty + 16);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.fillStyle = PALETTE.treeLight;
        ctx.beginPath();
        ctx.arc(x - 12 + sway, y - 26, 15, 0, Math.PI * 2);
        ctx.arc(x + 12 + sway, y - 26, 15, 0, Math.PI * 2);
        ctx.arc(x + sway, y - 40, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.tree;
        ctx.beginPath();
        ctx.arc(x - 8 + sway, y - 24, 11, 0, Math.PI * 2);
        ctx.arc(x + 8 + sway, y - 30, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      if (worn < 1) {
        ctx.fillStyle = '#ffd166';
        ctx.font = '700 13px ' + FONT;
        ctx.textAlign = 'center';
        ctx.fillText('×'.repeat(node.maxHits - node.hits), x, y - 52);
      }
    } else if (node.kind === NODE_ROCK) {
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.moveTo(x - 20, y + 8);
      ctx.lineTo(x - 14, y - 14);
      ctx.lineTo(x + 4, y - 20);
      ctx.lineTo(x + 20, y - 6);
      ctx.lineTo(x + 16, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 12);
      ctx.lineTo(x + 2, y - 17);
      ctx.lineTo(x + 14, y - 6);
      ctx.lineTo(x - 2, y - 2);
      ctx.closePath();
      ctx.fill();
    } else if (node.kind === NODE_BUSH) {
      ctx.fillStyle = '#3d6b2f';
      ctx.beginPath();
      ctx.arc(x - 10, y - 4, 11, 0, Math.PI * 2);
      ctx.arc(x + 10, y - 4, 11, 0, Math.PI * 2);
      ctx.arc(x, y - 12, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.berry;
      for (let i = 0; i < 5; i += 1) {
        const bx = x - 12 + hash(i, Math.floor(node.variant * 100)) * 24;
        const by = y - 16 + hash(Math.floor(node.variant * 100), i) * 12;
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = '#7fae5a';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * 7, y + 6);
        ctx.quadraticCurveTo(x + i * 7 + sway, y - 8, x + i * 9 + sway * 1.5, y - 14);
        ctx.stroke();
      }
    }
  }

  function drawBuilding(b, now) {
    if (b.kind === BUILD_WALL) {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(b.x - 22, b.y - 26, 44, 30);
      ctx.fillStyle = '#8a5f38';
      for (let i = 0; i < 3; i += 1) ctx.fillRect(b.x - 22 + i * 15, b.y - 26, 12, 30);
      ctx.fillStyle = '#5d3d20';
      ctx.fillRect(b.x - 22, b.y - 26, 44, 4);
      return;
    }
    const flame = Math.sin(now * 0.012 + b.flame) * 3;
    if (b.kind === BUILD_CAMPFIRE) {
      ctx.fillStyle = '#6f6f77';
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(b.x + Math.cos(a) * 14, b.y + Math.sin(a) * 6, 8, 5, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#5d4126';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(b.x - 12, b.y - 4);
      ctx.lineTo(b.x + 12, b.y + 2);
      ctx.moveTo(b.x + 12, b.y - 4);
      ctx.lineTo(b.x - 12, b.y + 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.fire;
      ctx.beginPath();
      ctx.moveTo(b.x - 9, b.y - 2);
      ctx.quadraticCurveTo(b.x - 12 + flame, b.y - 26, b.x + flame * 0.5, b.y - 34 - Math.abs(flame));
      ctx.quadraticCurveTo(b.x + 12 - flame, b.y - 26, b.x + 9, b.y - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.moveTo(b.x - 5, b.y - 2);
      ctx.quadraticCurveTo(b.x - 6, b.y - 16, b.x, b.y - 22 - Math.abs(flame) * 0.5);
      ctx.quadraticCurveTo(b.x + 6, b.y - 16, b.x + 5, b.y - 2);
      ctx.closePath();
      ctx.fill();
    } else {
      // Torch: a post with a small flame.
      ctx.fillStyle = '#5d4126';
      ctx.fillRect(b.x - 3, b.y - 22, 6, 26);
      ctx.fillStyle = PALETTE.fire;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - 26 + flame * 0.4, 6, 9 + Math.abs(flame) * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - 25, 3, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(p, now) {
    const bob = p.moving ? Math.sin(now * 0.02) * 2 : 0;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 14, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const blink = p.hurt > 0 && Math.floor(now / 90) % 2 === 0;
    if (blink) return;
    // Backpack, coat, hood, face.
    ctx.fillStyle = '#7a4a22';
    ctx.fillRect(p.x - 14, p.y - 8 + bob, 8, 14);
    ctx.fillStyle = PALETTE.playerCoat;
    roundRect(p.x - 11, p.y - 14 + bob, 22, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#8a4a24';
    ctx.fillRect(p.x - 11, p.y + 2 + bob, 22, 4);
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 18 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a1a';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 19 + bob, 10, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b1d12';
    ctx.beginPath();
    ctx.arc(p.x + p.facing * 4, p.y - 18 + bob, 2, 0, Math.PI * 2);
    ctx.fill();
    // Swinging axe.
    if (p.swing > 0) {
      const t = 1 - p.swing / PLAYER.attackCooldown;
      const a = -1.2 + t * 2.4;
      const hx = p.x + p.facing * 18;
      const hy = p.y - 6 + bob;
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + Math.cos(a) * 22, hy + Math.sin(a) * 22);
      ctx.stroke();
      ctx.fillStyle = '#c9ccd4';
      ctx.beginPath();
      ctx.arc(hx + Math.cos(a) * 24, hy + Math.sin(a) * 24, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.hasAxe) {
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x + p.facing * 10, p.y + 2 + bob);
      ctx.lineTo(p.x + p.facing * 16, p.y - 12 + bob);
      ctx.stroke();
    }
    if (p.eating > 0) {
      ctx.fillStyle = PALETTE.berry;
      ctx.beginPath();
      ctx.arc(p.x + p.facing * 12, p.y - 14 + bob, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWolf(wolf, now, playerX) {
    const run = Math.sin(now * 0.02 + wolf.phase) * 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + 12, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (wolf.flash > 0) ctx.fillStyle = '#e8e8e8';
    else ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + run * 0.4, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, ears, tail — facing the player.
    const dir = playerX >= wolf.x ? 1 : -1;
    ctx.beginPath();
    ctx.arc(wolf.x + dir * 18, wolf.y - 4 + run * 0.4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wolf.x + dir * 14, wolf.y - 10);
    ctx.lineTo(wolf.x + dir * 18, wolf.y - 18);
    ctx.lineTo(wolf.x + dir * 22, wolf.y - 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.wolf;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(wolf.x - dir * 18, wolf.y);
    ctx.quadraticCurveTo(wolf.x - dir * 28, wolf.y - 8 + run, wolf.x - dir * 26, wolf.y - 14 + run);
    ctx.stroke();
    // Glowing eyes — the threat you spot first at night.
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(wolf.x + dir * 21, wolf.y - 6 + run * 0.4, 2, 0, Math.PI * 2);
    ctx.arc(wolf.x + dir * 15, wolf.y - 6 + run * 0.4, 2, 0, Math.PI * 2);
    ctx.fill();
    if (wolf.health < 50) {
      ctx.fillStyle = '#20262e';
      ctx.fillRect(wolf.x - 14, wolf.y - 24, 28, 4);
      ctx.fillStyle = '#e5534b';
      ctx.fillRect(wolf.x - 14, wolf.y - 24, 28 * (wolf.health / 50), 4);
    }
  }

  function drawLighting(state, now) {
    const bright = brightness(state);
    if (bright >= 0.99 && state.rain <= 0) return;
    const w = light.width;
    const h = light.height;
    lightCtx.setTransform(1, 0, 0, 1, 0, 0);
    lightCtx.clearRect(0, 0, w, h);
    const darkness = Math.round((1 - bright) * 235);
    lightCtx.fillStyle = `rgba(6, 12, 38, ${darkness / 255})`;
    lightCtx.fillRect(0, 0, w, h);
    if (isDusk(state)) {
      lightCtx.fillStyle = 'rgba(255, 120, 40, 0.10)';
      lightCtx.fillRect(0, 0, w, h);
    }
    // Punch holes of light: destination-out erases the dark where a flame burns.
    lightCtx.globalCompositeOperation = 'destination-out';
    const toScreen = (wx, wy) => [(wx - view.camX) * view.scale + view.x, (wy - view.camY) * view.scale + view.y];
    function hole(wx, wy, radius, strength) {
      const [sx, sy] = toScreen(wx, wy);
      const r = radius * view.scale;
      const g = lightCtx.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(sx, sy, r, 0, Math.PI * 2);
      lightCtx.fill();
    }
    const p = state.player;
    hole(p.x, p.y, 110, 0.55);
    for (const b of state.buildings) {
      if (b.kind === BUILD_CAMPFIRE) {
        const flicker = 250 + Math.sin(now * 0.011 + b.flame) * 26;
        hole(b.x, b.y - 10, flicker, 0.95);
      } else if (b.kind === BUILD_TORCH) {
        hole(b.x, b.y - 20, 130, 0.85);
      }
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(light, 0, 0);
    // Warm halo drawn additively over the flames themselves. The light canvas and
    // these coordinates are in device pixels, so the transform stays identity here.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of state.buildings) {
      if (b.kind !== BUILD_CAMPFIRE && b.kind !== BUILD_TORCH) continue;
      const [sx, sy] = toScreen(b.x, b.y - 10);
      const r = (b.kind === BUILD_CAMPFIRE ? 70 : 34) * view.scale;
      const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, r);
      g.addColorStop(0, 'rgba(255, 170, 60, 0.30)');
      g.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRain(state) {
    if (state.rain <= 0) return;
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.4)';
    ctx.lineWidth = 1.5;
    const now = performance.now();
    for (let i = 0; i < 60; i += 1) {
      const x = hash(i, Math.floor(now / 90)) * VIEW.width;
      const y = ((hash(Math.floor(now / 90), i) * VIEW.height + now * 0.55) % VIEW.height);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 14);
      ctx.stroke();
    }
  }

  const ITEM_LABEL = { wood: 'Wood', stone: 'Stone', berry: 'Berries', fiber: 'Fiber', meat: 'Meat' };
  const ITEM_ICON = { wood: '🪵', stone: '🪨', berry: '🫐', fiber: '🌾', meat: '🍖' };
  const CRAFT_ORDER = ['campfire', 'wall', 'torch', 'axe'];

  function drawHud(state, screen, best) {
    const p = state.player;
    // Health and hunger, top left.
    bar(20, 18, 240, 20, p.health / PLAYER.maxHealth, '#e5534b', `${Math.ceil(p.health)}`, '❤');
    bar(20, 48, 240, 20, p.hunger / PLAYER.maxHunger, '#e8912d', `${Math.ceil(p.hunger)}`, '🍖');
    // Day dial, top centre.
    const phase = (state.time % DAY_LENGTH) / DAY_LENGTH;
    const dialX = VIEW.width / 2;
    ctx.fillStyle = PALETTE.hudBar;
    roundRect(dialX - 110, 14, 220, 56, 10);
    ctx.fill();
    text(`Day ${state.day}`, dialX, 38, 22, PALETTE.text, 'center', true);
    ctx.strokeStyle = '#3a4356';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(dialX, 56, 12, Math.PI, 0);
    ctx.stroke();
    const sunAngle = Math.PI + phase * Math.PI;
    const sx = dialX + Math.cos(sunAngle) * 12;
    const sy = 56 - Math.sin(sunAngle) * 12;
    ctx.fillStyle = state.isNight ? '#dfe6ff' : '#ffd166';
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fill();
    text(state.isNight ? 'Night — wolves hunt' : state.rain > 0 ? 'Day — raining' : 'Day', dialX + 0, 88, 14, state.isNight ? '#ffb3c1' : PALETTE.muted, 'center');
    // Score, top right.
    ctx.fillStyle = PALETTE.hudBar;
    roundRect(VIEW.width - 210, 14, 190, 56, 10);
    ctx.fill();
    text(`Score ${state.score}`, VIEW.width - 26, 38, 20, PALETTE.text, 'right', true);
    text(`Best ${best} days`, VIEW.width - 26, 60, 14, PALETTE.muted, 'right');
    // Inventory, bottom left.
    const slotW = 86;
    const slotH = 52;
    const invY = VIEW.height - slotH - 16;
    ITEMS.forEach((item, i) => {
      const x = 20 + i * (slotW + 8);
      ctx.fillStyle = PALETTE.hudBar;
      roundRect(x, invY, slotW, slotH, 8);
      ctx.fill();
      text(ITEM_ICON[item], x + 12, invY + 30, 22, PALETTE.text, 'left');
      text(String(state.inventory[item]), x + slotW - 10, invY + 32, 22, PALETTE.text, 'right', true);
      text(ITEM_LABEL[item], x + slotW / 2, invY + 46, 11, PALETTE.muted, 'center');
    });
    // Crafting bar, bottom centre-right.
    const craftX = 20 + ITEMS.length * (slotW + 8) + 8;
    const craftW = VIEW.width - craftX - 20;
    ctx.fillStyle = PALETTE.hudBar;
    roundRect(craftX, invY, craftW, slotH, 8);
    ctx.fill();
    text('Craft:', craftX + 10, invY + 32, 15, PALETTE.muted, 'left', true);
    CRAFT_ORDER.forEach((kind, i) => {
      const cost = CRAFT[kind];
      const parts = Object.keys(cost).filter((k) => k !== 'label' && k !== 'key');
      const label = `[${cost.key}] ${cost.label} ${parts.map((k) => `${cost[k]}${k === 'wood' ? '🪵' : k === 'stone' ? '🪨' : '🌾'}`).join(' ')}`;
      const x = craftX + 62 + i * ((craftW - 70) / 4);
      const afford = kind === 'axe' ? !p.hasAxe && canAffordNow(state, kind) : canAffordNow(state, kind);
      text(label, x, invY + 32, 14, kind === 'axe' && p.hasAxe ? '#7fae5a' : afford ? PALETTE.text : '#7d8590', 'left');
      if (kind === 'axe' && p.hasAxe) text('✓ owned', x, invY + 48, 11, '#7fae5a', 'left');
    });
    // Toast message.
    if (state.messageTimer > 0 && state.message) {
      ctx.globalAlpha = Math.min(1, state.messageTimer);
      ctx.fillStyle = PALETTE.panel;
      const w = ctx.measureText(state.message).width + 36;
      roundRect(VIEW.width / 2 - w / 2, 108, w, 34, 8);
      ctx.fill();
      text(state.message, VIEW.width / 2, 131, 17, PALETTE.text, 'center');
      ctx.globalAlpha = 1;
    }
    if (screen === SCREEN_PLAY) {
      text('WASD move · E gather · Space attack · F eat berry · G eat meat · 1-4 craft · P pause', VIEW.width - 20, VIEW.height - 84, 13, 'rgba(244,239,228,0.75)', 'right');
    }
  }

  function canAffordNow(state, kind) {
    const cost = CRAFT[kind];
    for (const key of Object.keys(cost)) {
      if (key === 'label' || key === 'key') continue;
      if ((state.inventory[key] ?? 0) < cost[key]) return false;
    }
    return true;
  }

  function drawPanelScreen(title, lines, prompt, accent) {
    panel((VIEW.width - 620) / 2, (VIEW.height - 340) / 2, 620, 340);
    const cx = VIEW.width / 2;
    const top = (VIEW.height - 340) / 2;
    text(title, cx, top + 74, 46, accent ?? PALETTE.text, 'center', true);
    lines.forEach((line, i) => {
      text(line, cx, top + 130 + i * 32, 20, PALETTE.muted, 'center');
    });
    text(prompt, cx, top + 300, 22, '#ffd166', 'center');
  }

  // Stars and the moon, drawn in screen space after the lighting pass so the
  // terrain never covers them. They fade in as the light fails.
  function drawSky(state, now) {
    const bright = brightness(state);
    if (bright >= 0.9) return;
    const strength = 0.9 - bright;
    for (const star of state.stars) {
      const sx = star.x - view.camX;
      const sy = star.y - view.camY;
      if (sx < -10 || sx > VIEW.width + 10 || sy < -10 || sy > VIEW.height + 10) continue;
      ctx.globalAlpha = strength * (0.5 + 0.5 * Math.sin(now * 0.002 + star.tw));
      ctx.fillStyle = '#e8ecff';
      ctx.beginPath();
      ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = strength;
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath();
    ctx.arc(VIEW.width - 130, 86, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10, 16, 44, 0.55)';
    ctx.beginPath();
    ctx.arc(VIEW.width - 122, 80, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best, now) {
    const p = state.player;
    view.camX = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
    view.camY = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // World space: the camera follows the player, so the transform shifts the island
    // by the camera's top-left corner.
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x - view.camX * view.scale, view.y - view.camY * view.scale);
    drawTerrain(state, now);
    const bright = brightness(state);
    // Clouds drift over the island, faint by day and barely there at night.
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.13 * (0.3 + 0.7 * bright)).toFixed(3)})`;
    for (const cloud of state.clouds) {
      ctx.beginPath();
      ctx.ellipse(cloud.x, cloud.y, cloud.s, cloud.s * 0.32, 0, 0, Math.PI * 2);
      ctx.ellipse(cloud.x + cloud.s * 0.5, cloud.y + 8, cloud.s * 0.6, cloud.s * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Y-sorted draw: nodes, buildings, wolves, player.
    const drawables = [];
    for (const node of state.nodes) drawables.push({ y: node.y, draw: () => drawNode(node, now) });
    for (const b of state.buildings) drawables.push({ y: b.y, draw: () => drawBuilding(b, now) });
    for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(wolf, now, p.x) });
    drawables.push({ y: p.y, draw: () => drawPlayer(p, now) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    // Particles.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawLighting(state, now);
    // HUD is screen-space: reset the transform, then sky, rain streaks and the HUD.
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state, now);
    drawRain(state);
    if (screen === SCREEN_TITLE) {
      panel((VIEW.width - 680) / 2, (VIEW.height - 380) / 2, 680, 380);
      const cx = VIEW.width / 2;
      const top = (VIEW.height - 380) / 2;
      text('🔥 EMBERWILD', cx, top + 76, 52, '#ffb347', 'center', true);
      text('Survive the isle. Three nights. One fire.', cx, top + 118, 22, PALETTE.text, 'center');
      text('Chop wood, gather stone and berries, build a campfire', cx, top + 172, 19, PALETTE.muted, 'center');
      text('before dark — the wolves come out at night, and the fire', cx, top + 202, 19, PALETTE.muted, 'center');
      text('is the only thing they fear.', cx, top + 232, 19, PALETTE.muted, 'center');
      text('WASD move · E gather · Space attack · 1-4 craft · F/G eat', cx, top + 282, 18, PALETTE.muted, 'center');
      text('Press Space or click to start', cx, top + 336, 22, '#ffd166', 'center');
      if (best > 0) text(`Best run: ${best} days`, cx, top + 366, 16, PALETTE.muted, 'center');
      return;
    }
    drawHud(state, screen, best);
    if (screen === SCREEN_PAUSED) {
      drawPanelScreen('Paused', ['The island waits for you.'], 'Press P to keep surviving');
    } else if (screen === SCREEN_OVER) {
      drawPanelScreen('The island wins', [`You survived ${state.day - 1} day${state.day - 1 === 1 ? '' : 's'} · Score ${state.score}`, `Gathered ${state.gathered} · Wolves beaten ${state.wolvesDown}`], 'Press Space to try again', '#ff8a7a');
    } else if (screen === SCREEN_WIN) {
      drawPanelScreen('🏆 You survived!', [`Three nights on Emberwild — the fire never went out.`, `Score ${state.score} · Wolves beaten ${state.wolvesDown}`], 'Keep playing, or press Space for a new island', '#ffd166');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, brightness };
}

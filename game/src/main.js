// Boot and the one loop for Emberwild: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between five screens: title, play, paused, game over and
// the win banner. A mouse click in play gathers the nearest resource or swings at the
// nearest wolf, so the game is fully playable with keyboard and mouse.
//
// ?seed=N fixes the island. ?shot=cover|gather|night|build (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, PLAYER, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_DAWN, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_HOWLED, EVENT_NIGHT, EVENT_OVER, EVENT_RAIN, EVENT_WIN, EVENT_WOLF_DOWN, ITEM_BERRY, ITEM_MEAT } from './world.js';
import { ACTION_ATTACK, ACTION_CONFIRM, ACTION_CRAFT_AXE, ACTION_CRAFT_CAMPFIRE, ACTION_CRAFT_TORCH, ACTION_CRAFT_WALL, ACTION_CLICK, ACTION_EAT_BERRY, ACTION_EAT_MEAT, ACTION_GATHER, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// A handle for automated play-tests: the state, the world and a way to end a shot.
window.__game = { world, state: world.state, seed };

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Gather wood and stone, build a campfire before night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const days = world.state.day - 1;
    if (days > best) {
      best = days;
      saveBest(best);
    }
    announce(`Game over. You survived ${days} days. Score ${world.state.score}. Best ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GATHER) audio.chop();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_HIT) audio.hurt();
    if (events & EVENT_WOLF_DOWN) audio.hit();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_HOWLED) audio.howl();
    if (events & EVENT_DAWN) audio.dawn();
    if (events & EVENT_WIN) audio.win();
    if (events & EVENT_NIGHT) {
      world.say('Night falls — the wolves are coming');
      announce('Night falls. The wolves are coming.');
    }
    if (events & EVENT_RAIN) world.say('Rain moves in — the fire still burns');
    if (events & EVENT_WIN) {
      screen = SCREEN_WIN;
      announce('You survived three nights. The island is yours.');
    }
    if (events & EVENT_OVER) endGame();
  }

  function doCraft(kind) {
    const result = world.craft(kind);
    if (result.ok) {
      audio.craft();
      if (result.built === 'axe') world.say('Stone axe crafted — you gather twice as fast');
      else if (result.built === 'campfire') world.say('Campfire built — warmth and light');
      else if (result.built === 'wall') world.say('Wooden wall raised');
      else if (result.built === 'torch') world.say('Torch planted');
    } else {
      audio.deny();
      world.say(result.reason);
    }
  }

  function doEat(kind) {
    const result = world.eat(kind);
    if (result.ok) {
      audio.eat();
      world.say(result.cooked ? 'Cooked meat — hearty meal' : kind === ITEM_BERRY ? 'Berries — sweet and filling' : 'Raw meat — better than nothing');
    } else {
      audio.deny();
      world.say(result.reason);
    }
  }

  /** Screen pixels to island coordinates, through the same camera the renderer uses. */
  function screenToWorld(clientX, clientY) {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    const offsetX = (window.innerWidth - VIEW.width * scale) / 2;
    const offsetY = (window.innerHeight - VIEW.height * scale) / 2;
    const p = world.state.player;
    const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
    const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
    return { x: (clientX - offsetX) / scale + camX, y: (clientY - offsetY) / scale + camY };
  }

  function handleClick() {
    const target = screenToWorld(input.mouse.x, input.mouse.y);
    const p = world.state.player;
    const wolf = world.nearestWolf(220);
    if (wolf && Math.hypot(target.x - wolf.x, target.y - wolf.y) < 60 && Math.hypot(p.x - wolf.x, p.y - wolf.y) < PLAYER.attackRange + 40) {
      const result = world.attack();
      if (result && result.wolfDown) {
        world.say('Wolf beaten — +1 meat');
        audio.hit();
      } else if (result && result.hitWolf) audio.hit();
      return;
    }
    const node = world.nearestNode(PLAYER.gatherRange + 40);
    if (node && Math.hypot(target.x - node.x, target.y - node.y) < 70) {
      const got = world.gather(node);
      audio.chop();
      world.say(`Gathered +${got.amount} ${got.item}`);
      return;
    }
    // A click on empty ground just turns the survivor toward it.
    world.state.player.facing = target.x >= p.x ? 1 : -1;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_CLICK) handleClick();
    if (actions & ACTION_GATHER) {
      const got = world.gatherNearest();
      if (got) {
        audio.chop();
        world.say(`Gathered +${got.amount} ${got.item}`);
      } else {
        audio.deny();
        world.say('Nothing to gather nearby — walk up to a tree, rock or bush');
      }
    }
    if (actions & ACTION_ATTACK) {
      const result = world.attack();
      if (result && result.wolfDown) {
        world.say('Wolf beaten — +1 meat');
        audio.hit();
      } else if (result && result.hitWolf) audio.hit();
      else if (result && result.swung) audio.chop();
    }
    if (actions & ACTION_EAT_BERRY) doEat(ITEM_BERRY);
    if (actions & ACTION_EAT_MEAT) doEat(ITEM_MEAT);
    if (actions & ACTION_CRAFT_CAMPFIRE) doCraft('campfire');
    if (actions & ACTION_CRAFT_WALL) doCraft('wall');
    if (actions & ACTION_CRAFT_TORCH) doCraft('torch');
    if (actions & ACTION_CRAFT_AXE) doCraft('axe');
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, 0);
      return;
    }
    const dir = input.direction();
    const events = world.step(STEP, dir.x, dir.y);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwild. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// The screenshot scenes behind ?shot=cover|gather|night|build. Each one stages a real
// game state through the same code paths the player uses — craft, gather, give, spawn —
// then lets the renderer paint it, so every frame is what the game really looks like
// and the same seed always gives the same frame.
import { BUILD_CAMPFIRE, BUILD_TORCH, BUILD_WALL, ITEM_BERRY, ITEM_FIBER, ITEM_MEAT, ITEM_STONE, ITEM_WOOD } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The island centre, where the player starts: open grass with trees nearby. */
function home(world) {
  return { x: 1280, y: 920 };
}

function stockCamp(world, withAxe) {
  const p = home(world);
  world.placePlayer(p.x, p.y);
  world.give(ITEM_WOOD, 12);
  world.give(ITEM_STONE, 8);
  world.give(ITEM_BERRY, 6);
  world.give(ITEM_FIBER, 4);
  world.give(ITEM_MEAT, 1);
  world.state.player.hasAxe = withAxe;
  world.state.score = 42;
  world.state.gathered = 26;
  world.buildAt(BUILD_CAMPFIRE, p.x + 90, p.y + 30);
  world.buildAt(BUILD_WALL, p.x - 60, p.y - 90);
  world.buildAt(BUILD_WALL, p.x - 110, p.y - 40);
  world.buildAt(BUILD_TORCH, p.x - 90, p.y + 90);
  return p;
}

function chopOneTree(world) {
  // Fell the nearest tree through the real gather path, leaving its stump behind.
  const node = world.nearestNodeOfKind('tree', 500);
  if (!node) return null;
  world.placePlayer(node.x - 70, node.y + 30);
  while (node.hits > 0) world.gather(node);
  return node;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Any other name stages the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'gather') {
    world.setTimeOfDay(30); // bright morning
    const node = chopOneTree(world);
    world.give(ITEM_WOOD, 6);
    world.give(ITEM_BERRY, 3);
    world.give(ITEM_STONE, 2);
    state.player.hasAxe = true;
    state.score = 18;
    state.gathered = 11;
    // A second tree, half-chopped, right beside the player mid-swing.
    const next = world.nearestNode(200);
    if (next) {
      world.placePlayer(next.x - 64, next.y + 26);
      world.gather(next);
      world.gather(next);
      state.player.swing = 0.22;
    }
    world.say('Gathered +2 Wood');
    state.messageTimer = 3.2;
    return { screen: SCREEN_PLAY, best: 2 };
  }
  if (name === 'night') {
    world.setTimeOfDay(88); // deep night, wolves out
    const p = stockCamp(world, true);
    world.spawnWolfAt(p.x + 330, p.y - 150);
    world.spawnWolfAt(p.x + 380, p.y + 90);
    world.spawnWolfAt(p.x - 330, p.y + 170);
    state.score = 96;
    state.day = 2;
    world.say('Night falls — the wolves are circling the fire');
    state.messageTimer = 3.2;
    return { screen: SCREEN_PLAY, best: 2 };
  }
  if (name === 'build') {
    world.setTimeOfDay(42); // midday
    const p = home(world);
    world.placePlayer(p.x, p.y);
    world.give(ITEM_WOOD, 8);
    world.give(ITEM_STONE, 5);
    world.give(ITEM_BERRY, 4);
    world.give(ITEM_FIBER, 3);
    state.player.hasAxe = true;
    state.score = 31;
    state.gathered = 19;
    world.buildAt(BUILD_CAMPFIRE, p.x + 80, p.y + 20);
    world.buildAt(BUILD_WALL, p.x - 40, p.y - 100);
    world.buildAt(BUILD_WALL, p.x + 10, p.y - 100);
    world.buildAt(BUILD_WALL, p.x + 60, p.y - 100);
    world.buildAt(BUILD_TORCH, p.x - 100, p.y + 80);
    world.buildAt(BUILD_TORCH, p.x + 150, p.y + 80);
    world.say('Campfire built — warmth and light');
    state.messageTimer = 3.2;
    return { screen: SCREEN_PLAY, best: 2 };
  }
  // cover: golden hour, a stocked camp, a wolf at the edge of the firelight.
  world.setTimeOfDay(64); // late afternoon, long shadows, warm light
  const p = stockCamp(world, true);
  chopOneTree(world);
  world.placePlayer(p.x, p.y);
  world.spawnWolfAt(p.x + 330, p.y - 140);
  world.say('Campfire built — the wolves keep their distance');
  state.messageTimer = 3.2;
  return { screen: SCREEN_PLAY, best: 2 };
}

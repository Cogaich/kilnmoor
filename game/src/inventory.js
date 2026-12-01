// KILNMOOR — inventory slots, stacking, pickup magnet accounting, eating
// and cooking. One job: what the player carries. The HUD reads this state
// every frame; nothing here touches the DOM.

import { ITEMS, RECIPES } from './config.js';

export function createInventory() {
  const slots = [];
  for (let i = 0; i < 6; i += 1) slots.push({ id: null, count: 0 });
  let selected = 0;

  function add(id, n = 1) {
    // Stack onto an existing slot first, then an empty one.
    for (const s of slots) {
      if (s.id === id && s.count < ITEMS[id].max) {
        const room = ITEMS[id].max - s.count;
        const take = Math.min(room, n);
        s.count += take; n -= take;
        if (n <= 0) return true;
      }
    }
    for (const s of slots) {
      if (s.id === null) {
        s.id = id;
        s.count = Math.min(ITEMS[id].max, n);
        n -= s.count;
        if (n <= 0) return true;
      }
    }
    return n <= 0;
  }
  function remove(id, n = 1) {
    for (const s of slots) {
      if (s.id === id) {
        const take = Math.min(s.count, n);
        s.count -= take; n -= take;
        if (s.count <= 0) { s.id = null; s.count = 0; }
        if (n <= 0) return true;
      }
    }
    return n <= 0;
  }
  function count(id) {
    let c = 0;
    for (const s of slots) if (s.id === id) c += s.count;
    return c;
  }
  function has(cost) {
    for (const [id, n] of Object.entries(cost)) if (count(id) < n) return false;
    return true;
  }
  function spend(cost) {
    if (!has(cost)) return false;
    for (const [id, n] of Object.entries(cost)) remove(id, n);
    return true;
  }
  function select(i) {
    if (i >= 0 && i < slots.length) selected = i;
    return slots[selected];
  }
  function selectedSlot() { return slots[selected]; }

  /** Eat a consumable from a slot: restores hunger/health. */
  function eat(slotIndex, game) {
    const s = slots[slotIndex];
    if (!s || !s.id) return false;
    if (s.id === 'berry') {
      remove('berry', 1);
      game.player.hunger = Math.min(100, game.player.hunger + 12);
      game.player.hp = Math.min(100, game.player.hp + 2);
      game.audio.eat();
      game.effects.popup('+12 Hunger', game.player.pos.x, 1.8, game.player.pos.z, '#e8a34c');
      return true;
    }
    if (s.id === 'roasted') {
      remove('roasted', 1);
      game.player.hunger = Math.min(100, game.player.hunger + 35);
      game.player.hp = Math.min(100, game.player.hp + 8);
      game.audio.eat();
      game.effects.popup('+35 Hunger  +8 Health', game.player.pos.x, 1.8, game.player.pos.z, '#f5b942');
      return true;
    }
    return false;
  }

  /** Craft a recipe (needs a lit Kiln nearby for roasted berries). */
  function craft(recipeId, game) {
    const r = RECIPES[recipeId];
    if (!r) return false;
    if (r.needsKiln) {
      let near = false;
      for (const s of game.structures) {
        if (s.kind === 'hearth' && s.lit && Math.hypot(s.x - game.player.pos.x, s.z - game.player.pos.z) < 5) { near = true; break; }
      }
      if (!near) { game.hud.toast('Roasting needs a lit Kiln Hearth nearby'); return false; }
    }
    if (!spend(r.cost)) { game.hud.toast('Not enough materials'); return false; }
    if (recipeId === 'roasted') {
      add('roasted', 2);
      game.stats.cooked += 2;
      game.effects.popup('Cooked!', game.player.pos.x, 2.0, game.player.pos.z, '#f5b942');
    } else {
      add(r.makes, 1);
      game.effects.popup(`${r.name} crafted`, game.player.pos.x, 2.0, game.player.pos.z, '#e8d9a8');
    }
    game.audio.craft();
    return true;
  }

  return { slots, add, remove, count, has, spend, select, selectedSlot, eat, craft, get selected() { return selected; } };
}

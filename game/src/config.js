// KILNMOOR — tuned gameplay constants, recipes, resource yields, creature stats.
// One job: every number the game balances on lives here, so tuning never hunts
// through logic files.

export const CONFIG = {
  worldRadius: 46,            // playable moor is a disc of this radius
  campX: 2.5,                 // starter camp anchor (hearth) — shots + world cluster here
  campZ: 0.5,
  cameraDist: 12,             // top-down rig distance (v2: 13.5 live / 21 staged -> 12 both)
  actorScale: { player: 1.3, stalker: 1.3, hulk: 1.4, wisp: 1.2 }, // v2 readability
  dayLength: 240,             // seconds for a full dawn->day->dusk->night cycle
  dawnStart: 0.0,             // dayTime 0.00-0.20 dawn
  dayStart: 0.2,              // 0.20-0.45 day
  duskStart: 0.45,            // 0.45-0.58 dusk (warning phase)
  nightStart: 0.58,           // 0.58-0.92 night
  nightEnd: 0.92,             // 0.92-1.00 pre-dawn
  playerSpeed: 7.2,
  playerSprintMult: 1.55,
  playerRadius: 0.7,          // v2: 0.55 -> 0.7 (player mesh is 1.3x now)
  attackRange: 2.6,
  attackArc: 1.9,             // radians of the swing arc
  attackCooldown: 0.42,
  attackDamage: 18,           // bare hands / un-upgraded tool
  dodgeCooldown: 1.1,
  dodgeDistance: 3.4,
  dodgeIframes: 0.35,
  hungerDrain: 0.55,          // per second while walking
  hungerSprintMult: 2.4,
  hungerStarveDps: 2.0,       // health lost per second at 0 hunger
  healthRegen: 0.6,           // per second while fed and warm
  warmthRadius: 9,            // hearth/brazier safe-light radius
  coldDps: 3.0,               // health lost per second, night + far from light
  pickupMagnetRadius: 4.5,
  pickupCollectRadius: 1.1,
  nodeRespawn: 45,            // seconds before a depleted node regrows
  maxCreatures: 14,
};

// What each harvestable node drops, and how tough it is.
export const NODES = {
  birch:  { label: 'Copper Birch',  gives: 'timber',  yield: 2, hits: 3, respawn: 40, color: 0xc98a4b },
  basalt: { label: 'Basalt Outcrop', gives: 'flint',  yield: 2, hits: 4, respawn: 55, color: 0x5a6470 },
  vent:   { label: 'Amber Peat Vent', gives: 'resin', yield: 2, hits: 3, respawn: 50, color: 0xd97706 },
  shrub:  { label: 'Bog Shrub',     gives: 'berry',   yield: 3, hits: 2, respawn: 30, color: 0xb83a2d },
};

// Items: id, display name, icon hue (HUD draws a small canvas glyph), stack cap.
export const ITEMS = {
  timber: { name: 'Timber',        max: 99, hue: '#c98a4b' },
  flint:  { name: 'Flint',         max: 99, hue: '#8b98a8' },
  resin:  { name: 'Resin',         max: 99, hue: '#d97706' },
  berry:  { name: 'Redcap Berry',  max: 99, hue: '#b83a2d' },
  roasted:{ name: 'Roasted Berry', max: 99, hue: '#e8a34c' },
  hatchet:{ name: 'Flint Hatchet', max: 1,  hue: '#c9d4de' },
  torch:  { name: 'Pitch Torch',   max: 1,  hue: '#f5b942' },
  spear:  { name: 'Flint Spear',   max: 1,  hue: '#a8b8c8' },
};

// Crafting recipes: what a craft costs and what it makes.
export const RECIPES = {
  hatchet: { name: 'Flint Hatchet', cost: { timber: 2, flint: 2 }, makes: 'hatchet', note: 'Faster harvest, +12 melee' },
  torch:   { name: 'Pitch Torch',   cost: { timber: 1, resin: 1 }, makes: 'torch',   note: 'Portable light, repels stalkers' },
  spear:   { name: 'Flint Spear',   cost: { timber: 2, flint: 3 }, makes: 'spear',   note: 'Long reach, +22 melee' },
  roasted: { name: 'Roast Berries', cost: { berry: 2, resin: 1 }, makes: 'roasted', note: 'At a Kiln: +35 hunger, +8 health', needsKiln: true },
};

// Buildable structures: cost, health, light radius, and what they do.
export const BUILDINGS = {
  hearth:  { name: 'Kiln Hearth',     cost: { timber: 4, flint: 3 }, hp: 120, light: 10, fuelPerSec: 0.12, note: 'Burns Resin, cooks berries, wide safe light' },
  stake:   { name: 'Bramble Stake',   cost: { timber: 3, flint: 2 }, hp: 60,  light: 0,  note: 'Thorns damage and slow night creatures' },
  brazier: { name: 'Resin Brazier',   cost: { timber: 2, resin: 2 }, hp: 80,  light: 7,  fuelPerSec: 0.08, note: 'Extends the safe light perimeter' },
  cairn:   { name: 'Stone Cairn',     cost: { flint: 3, resin: 2 }, hp: 100, light: 5,  note: 'Lantern cairn, steadies the light' },
};

// The three night creatures: distinct silhouette, colour, speed, damage, behaviour.
export const CREATURES = {
  stalker: { name: 'Mirestalker', hp: 34, speed: 5.6, damage: 9,  attackRange: 1.9, attackCd: 1.1, color: 0x22d3ee, drops: { resin: 1 }, xp: 1 },
  hulk:    { name: 'Basalt Hulk', hp: 110, speed: 2.1, damage: 22, attackRange: 2.6, attackCd: 2.2, color: 0xa855f7, drops: { flint: 3 }, xp: 3 },
  wisp:    { name: 'Gloomwisp',   hp: 20, speed: 3.4, damage: 5,  attackRange: 2.2, attackCd: 1.6, color: 0xa3e635, drops: { berry: 2 }, xp: 1 },
};

// Night waves: how many of each creature a night throws at the camp.
export function waveForNight(night) {
  return {
    stalker: Math.min(2 + night, 7),
    hulk: night >= 2 ? Math.min(night - 1, 3) : 0,
    wisp: night >= 2 ? Math.min(night, 4) : 0,
  };
}

// Tool combat stats: damage and reach per equipped tool.
export const TOOLS = {
  hands:   { damage: 18, range: 2.2, cooldown: 0.42, label: 'Bare Hands' },
  hatchet: { damage: 30, range: 2.6, cooldown: 0.36, label: 'Flint Hatchet' },
  torch:   { damage: 14, range: 2.4, cooldown: 0.4,  label: 'Pitch Torch', light: true },
  spear:   { damage: 40, range: 3.6, cooldown: 0.55, label: 'Flint Spear' },
};

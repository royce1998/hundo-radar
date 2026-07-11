// spawns.js — generates and manages simulated Pokémon spawns around the user.
// The CP formula and CP-multiplier table match Pokémon GO's real values so the
// numbers shown are believable. Swap `generateSpawns` for a real feed later.

// Official CP Multiplier (CPM) per level, half-levels included (levels 1–35 shown).
const CPM = {
  1: 0.094, 1.5: 0.135137432, 2: 0.16639787, 2.5: 0.192650919,
  3: 0.21573247, 3.5: 0.236572661, 4: 0.25572005, 4.5: 0.273530381,
  5: 0.29024988, 5.5: 0.306057377, 6: 0.3210876, 6.5: 0.335445036,
  7: 0.34921268, 7.5: 0.362457751, 8: 0.37523559, 8.5: 0.387592406,
  9: 0.39956728, 9.5: 0.411193551, 10: 0.42250001, 10.5: 0.432926419,
  11: 0.44310755, 11.5: 0.453059958, 12: 0.46279839, 12.5: 0.472336083,
  13: 0.48168495, 13.5: 0.4908558, 14: 0.49985844, 14.5: 0.508701765,
  15: 0.51739395, 15.5: 0.525942511, 16: 0.53435433, 16.5: 0.542635767,
  17: 0.55079269, 17.5: 0.558830576, 18: 0.56675452, 18.5: 0.574569153,
  19: 0.58227891, 19.5: 0.589887917, 20: 0.59740001, 20.5: 0.604818814,
  21: 0.61215729, 21.5: 0.619399365, 22: 0.62656713, 22.5: 0.633644533,
  23: 0.64065295, 23.5: 0.647576426, 24: 0.65443563, 24.5: 0.661214806,
  25: 0.667934, 25.5: 0.674577537, 26: 0.68116492, 26.5: 0.687680648,
  27: 0.69414365, 27.5: 0.700538673, 28: 0.70688421, 28.5: 0.713164996,
  29: 0.71939909, 29.5: 0.725571552, 30: 0.7317, 30.5: 0.734741009,
  31: 0.73776948, 31.5: 0.740785574, 32: 0.74378943, 32.5: 0.746781211,
  33: 0.74976104, 33.5: 0.752729087, 34: 0.75568551, 34.5: 0.758630378,
  35: 0.76156384
};

const CPM_LEVELS = Object.keys(CPM).map(Number).sort((a, b) => a - b);

// Pokémon GO CP formula.
function calcCP(base, ivA, ivD, ivS, level) {
  const cpm = CPM[level];
  const a = base.atk + ivA;
  const d = base.def + ivD;
  const s = base.sta + ivS;
  const cp = Math.floor((a * Math.sqrt(d) * Math.sqrt(s) * cpm * cpm) / 10);
  return Math.max(10, cp);
}

function ivPercent(ivA, ivD, ivS) {
  return Math.round(((ivA + ivD + ivS) / 45) * 1000) / 10;
}

// Star rating (Appraisal): 0-49% -> 1★, 50-65% -> 2★, 66-99% -> 3★, 100% -> 4★
function ivStars(pct) {
  if (pct === 100) return 4;
  if (pct >= 66.7) return 3;
  if (pct >= 51.1) return 2;
  return 1;
}

const rand = (min, max) => Math.random() * (max - min) + min;
const randInt = (min, max) => Math.floor(rand(min, max + 1));

// Weighted pick of a species based on rarity.
function pickSpecies() {
  const total = POKEDEX.reduce((sum, p) => sum + p.rarity, 0);
  let roll = Math.random() * total;
  for (const p of POKEDEX) {
    roll -= p.rarity;
    if (roll <= 0) return p;
  }
  return POKEDEX[0];
}

// Offset a lat/lng by a distance (meters) at a given bearing.
function offsetLatLng(lat, lng, meters, bearingDeg) {
  const R = 6378137;
  const brng = (bearingDeg * Math.PI) / 180;
  const dLat = (meters * Math.cos(brng)) / R;
  const dLng = (meters * Math.sin(brng)) / (R * Math.cos((lat * Math.PI) / 180));
  return [lat + (dLat * 180) / Math.PI, lng + (dLng * 180) / Math.PI];
}

function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

let SPAWN_SEQ = 1;

// Create one spawn near the given center within `radiusM` meters.
function makeSpawn(centerLat, centerLng, radiusM, opts = {}) {
  const species = opts.species || pickSpecies();

  // Weighted IV roll: bias so perfect IVs are rare, matching gameplay feel.
  const rollIv = () => {
    if (opts.forcePerfect) return 15;
    // ~ small chance of a 15 in any stat
    const r = Math.random();
    if (r < 0.06) return 15;
    return randInt(0, 15);
  };
  const ivA = rollIv();
  const ivD = rollIv();
  const ivS = rollIv();
  const pct = ivPercent(ivA, ivD, ivS);

  const level = CPM_LEVELS[randInt(0, 24)]; // wild spawns roughly lvl 1–13 (index into low range)
  const wildLevel = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,20,25,30,35][randInt(0, 18)];
  const cp = calcCP(species, ivA, ivD, ivS, wildLevel);

  const dist = Math.sqrt(Math.random()) * radiusM; // uniform over disk
  const bearing = rand(0, 360);
  const [lat, lng] = offsetLatLng(centerLat, centerLng, dist, bearing);

  const now = Date.now();
  const totalMs = randInt(180, 1800) * 1000; // 3–30 min lifetime
  const elapsed = randInt(0, Math.floor(totalMs / 1000) * 0.5) * 1000;

  return {
    id: `spawn-${SPAWN_SEQ++}`,
    species,
    lat, lng,
    ivA, ivD, ivS,
    ivPercent: pct,
    stars: ivStars(pct),
    cp,
    level: wildLevel,
    weatherBoosted: Math.random() < 0.18,
    shiny: Math.random() < 0.02,
    spawnedAt: now - elapsed,
    despawnAt: now - elapsed + totalMs
  };
}

// Generate an initial batch of spawns around a center point.
function generateSpawns(centerLat, centerLng, radiusM, count) {
  const spawns = [];
  for (let i = 0; i < count; i++) {
    spawns.push(makeSpawn(centerLat, centerLng, radiusM));
  }
  // Guarantee a handful of hundos so the flagship feature always has data.
  const hundoCount = randInt(3, 6);
  for (let i = 0; i < hundoCount; i++) {
    spawns.push(makeSpawn(centerLat, centerLng, radiusM, { forcePerfect: true }));
  }
  return spawns;
}

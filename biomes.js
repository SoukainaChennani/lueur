// Lieux traversés (données, pas de classe) : le décor change toutes les
// 3 vagues. Chaque lieu donne les couleurs du sol, le style des obstacles,
// la teinte de l'obscurité et des poussières. Le gameplay ne change pas.
const BIOMES = [
  {
    key: 'crypt',
    name: 'La crypte',
    fromWave: 1,
    floor: ['#231541', '#140c28', '#07040f'],
    tile: [120, 100, 200],
    crack: [150, 90, 255],
    rune: [170, 120, 255],
    rock: 'obsidian',
    dark: '4, 2, 12',
    mote: [150, 120, 255],
  },
  {
    key: 'forest',
    name: 'La forêt morte',
    fromWave: 4,
    floor: ['#17281f', '#0c1712', '#030705'],
    tile: [90, 150, 115],
    crack: [90, 230, 150],
    rune: [120, 230, 170],
    rock: 'tree',
    dark: '2, 8, 5',
    mote: [150, 255, 170],
  },
  {
    key: 'ice',
    name: 'La caverne de glace',
    fromWave: 7,
    floor: ['#163452', '#0a1b2e', '#030810'],
    tile: [150, 200, 255],
    crack: [200, 240, 255],
    rune: [160, 220, 255],
    rock: 'ice',
    dark: '2, 6, 16',
    mote: [200, 235, 255],
  },
  {
    key: 'abyss',
    name: 'Le cœur des ténèbres',
    fromWave: 10,
    floor: ['#300c10', '#170507', '#060102'],
    tile: [200, 80, 80],
    crack: [255, 120, 40],
    rune: [255, 90, 60],
    rock: 'obsidianRed',
    dark: '12, 2, 2',
    mote: [255, 150, 90],
  },
];

// Lieu de la vague `wave` (le dernier dont fromWave est atteint)
function biomeFor(wave) {
  let found = BIOMES[0];

  BIOMES.forEach((biome) => {
    if (wave >= biome.fromWave) {
      found = biome;
    }
  });

  return found;
}

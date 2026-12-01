// Espèces d'ombres (données, pas de classe). Chaque espèce a SA population
// de cerveaux et évolue de son côté (un algorithme génétique par espèce).
//   population : nombre de cerveaux gardés d'une génération à l'autre
//   count(wave) : combien en jouent à la vague `wave`
//   training    : combien en jouent pendant l'entraînement accéléré
//   grouped     : apparaissent groupées (essaim)
const SPECIES = [
  {
    key: 'prowler',
    name: 'Rôdeuses',
    population: 10,
    training: 6,
    grouped: false,
    make: (x, y, brain) => new Shade(x, y, brain),
    count: (wave) => Math.min(6, 3 + wave),
  },
  {
    key: 'swarm',
    name: 'Essaim',
    population: 12,
    training: 6,
    grouped: true,
    make: (x, y, brain) => new SwarmShade(x, y, brain),
    count: (wave) => (wave >= 3 ? Math.min(9, 3 * Math.floor((wave - 1) / 2)) : 0),
  },
  {
    key: 'colossus',
    name: 'Colosses',
    population: 4,
    training: 2,
    grouped: false,
    make: (x, y, brain) => new Colossus(x, y, brain),
    count: (wave) => (wave >= 4 ? Math.min(2, Math.floor((wave - 2) / 2)) : 0),
  },
];

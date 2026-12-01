// Algorithme génétique (principe du TP 9 du cours) : à la fin d'une vague,
// les cerveaux des ombres sont notés (fitness) ; la génération suivante est
// faite des meilleurs (élitisme) et d'enfants de parents tirés au sort
// proportionnellement à leur score (roulette), croisés puis mutés.
// Pas un élément graphique : ce n'est pas un Vehicle.
class GeneticAlgorithm {
  constructor() {
    this.mutationRate = 0.12;     // part des poids modifiés
    this.mutationStrength = 0.35; // amplitude du bruit gaussien
    this.elitism = 2;             // meilleurs recopiés tels quels
    this.generation = 1;
    // historique pour le graphique : { best, mean } par génération
    this.history = [];
  }

  // brains : NeuralNetwork[] ; fitness : nombres (même ordre).
  // Renvoie `count` nouveaux cerveaux.
  nextGeneration(brains, fitness, count) {
    let order = brains.map((brain, i) => i).sort((a, b) => fitness[b] - fitness[a]);
    let best = fitness[order[0]];
    let mean = fitness.reduce((a, b) => a + b, 0) / fitness.length;
    this.history.push({ best, mean });
    this.generation += 1;

    let children = [];

    // (pas plus d'élites que de cerveaux notés : une espèce peut n'avoir
    // qu'une seule ombre dans la vague)
    for (let i = 0; i < Math.min(this.elitism, count, brains.length); i += 1) {
      children.push(brains[order[i]].copy());
    }

    // roulette sur fitness² (accentue l'écart entre bons et mauvais)
    let weights = fitness.map((f) => Math.max(0, f) ** 2);
    let total = weights.reduce((a, b) => a + b, 0);

    while (children.length < count) {
      let a = this.pick(brains, weights, total);
      let b = this.pick(brains, weights, total);
      let child = a.crossover(b);
      child.mutate(this.mutationRate, this.mutationStrength);
      children.push(child);
    }

    return children;
  }

  pick(brains, weights, total) {
    if (total <= 0) {
      return brains[Math.floor(Math.random() * brains.length)];
    }

    let r = Math.random() * total;

    for (let i = 0; i < brains.length; i += 1) {
      r -= weights[i];

      if (r <= 0) {
        return brains[i];
      }
    }

    return brains[brains.length - 1];
  }
}

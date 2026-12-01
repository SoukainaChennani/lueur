// Tests du cerveau (NeuralNetwork) et de l'évolution (GeneticAlgorithm),
// sans navigateur. Lancer depuis le dossier lueur : node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function load() {
  const scope = vm.createContext({ Math, Float32Array, Array, JSON });

  for (const file of ['neuralNetwork.js', 'geneticAlgorithm.js']) {
    vm.runInContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), scope);
  }

  return vm.runInContext('({ NeuralNetwork, GeneticAlgorithm })', scope);
}

test('predict renvoie des poids entre 0 et 1, de la bonne taille', () => {
  const { NeuralNetwork } = load();
  const nn = new NeuralNetwork(14, 10, 7);
  assert.equal(nn.size, (14 * 10) + 10 + (10 * 7) + 7);
  const out = nn.predict(new Float32Array(14).fill(0.5));
  assert.equal(out.length, 7);

  for (const v of out) {
    assert.ok(v > 0 && v < 1 && Number.isFinite(v));
  }
});

test('copy est indépendante ; mutate change des poids ; crossover mélange', () => {
  const { NeuralNetwork } = load();
  const a = new NeuralNetwork(4, 3, 2);
  const b = a.copy();
  assert.deepEqual(Array.from(a.genes), Array.from(b.genes));
  b.mutate(1, 0.5);
  assert.notDeepEqual(Array.from(a.genes), Array.from(b.genes));

  const c = new NeuralNetwork(4, 3, 2);
  const child = a.crossover(c);
  child.genes.forEach((g, i) => assert.ok(g === a.genes[i] || g === c.genes[i]));
});

test('toJSON / fromJSON redonne le même cerveau', () => {
  const { NeuralNetwork } = load();
  const a = new NeuralNetwork(5, 4, 3);
  const b = NeuralNetwork.fromJSON(JSON.parse(JSON.stringify(a.toJSON())));
  const input = new Float32Array([0.1, -0.4, 0.9, 0, 1]);
  assert.deepEqual(Array.from(a.predict(input)), Array.from(b.predict(input)));
});

test('nextGeneration : bonne taille, le meilleur est gardé (élitisme), historique', () => {
  const { NeuralNetwork, GeneticAlgorithm } = load();
  const ga = new GeneticAlgorithm();
  const brains = Array.from({ length: 10 }, () => new NeuralNetwork(4, 3, 2));
  const fitness = brains.map((b, i) => i * 10);
  const next = ga.nextGeneration(brains, fitness, 12);
  assert.equal(next.length, 12);
  assert.deepEqual(Array.from(next[0].genes), Array.from(brains[9].genes), 'le meilleur est recopié tel quel');
  assert.equal(ga.generation, 2);
  assert.equal(ga.history.length, 1);
  assert.equal(ga.history[0].best, 90);
});

test("l'évolution améliore un score simple (sélection + mutation)", () => {
  const { NeuralNetwork, GeneticAlgorithm } = load();
  const ga = new GeneticAlgorithm();
  // score = première sortie pour une entrée fixe : l'évolution doit la faire monter
  const input = new Float32Array([1, 0.5, -0.5, 1]);
  const score = (b) => b.predict(input)[0];
  let brains = Array.from({ length: 20 }, () => new NeuralNetwork(4, 3, 2));
  const start = Math.max(...brains.map(score));

  for (let g = 0; g < 40; g += 1) {
    brains = ga.nextGeneration(brains, brains.map(score), 20);
  }

  const end = Math.max(...brains.map(score));
  assert.ok(end >= start, `${end} >= ${start}`);
  assert.ok(end > 0.9, `meilleur score final ${end}`);
});

test("une seule ombre notée (élitisme 2) : pas d'erreur, population complète", () => {
  const { NeuralNetwork, GeneticAlgorithm } = load();
  const ga = new GeneticAlgorithm();
  const next = ga.nextGeneration([new NeuralNetwork(4, 3, 2)], [50], 4);
  assert.equal(next.length, 4);
  next.forEach((brain) => assert.equal(brain.size, (4 * 3) + 3 + (3 * 2) + 2));
});

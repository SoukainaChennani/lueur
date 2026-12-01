// Mémoire des ombres : sauvegarde les populations de cerveaux de chaque
// espèce (et l'historique de leur évolution) dans le navigateur
// (localStorage), pour que les ombres se souviennent de vous d'une partie à
// l'autre ; export / import en JSON (et générations livrées avec le jeu).
// Pas un élément graphique : ce n'est pas un Vehicle.
//
// Format : { version: 2, species: { prowler: { generation, history, brains } , ... } }
class BrainStore {
  constructor(key = 'lueur.populations.v2') {
    this.key = key;
  }

  // populations : { clé d'espèce: NeuralNetwork[] } ; gas : { clé: GeneticAlgorithm }
  serialize(populations, gas) {
    let species = {};

    Object.keys(populations).forEach((key) => {
      species[key] = {
        generation: gas[key].generation,
        history: gas[key].history,
        brains: populations[key].map((brain) => brain.toJSON()),
      };
    });

    return { version: 2, species };
  }

  save(populations, gas) {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.serialize(populations, gas)));
      return true;
    } catch (error) {
      return false; // navigation privée, stockage plein... le jeu continue
    }
  }

  load() {
    try {
      let text = localStorage.getItem(this.key);
      return text === null ? null : this.parse(JSON.parse(text));
    } catch (error) {
      return null;
    }
  }

  // Renvoie { clé: { brains, generation, history } } pour les espèces
  // valides, ou null si rien n'est utilisable
  parse(data) {
    if (data === null || typeof data !== 'object' || data.version !== 2 || typeof data.species !== 'object') {
      return null;
    }

    let result = {};

    Object.keys(data.species).forEach((key) => {
      let entry = data.species[key];
      let ok = Array.isArray(entry.brains) && entry.brains.length > 0
        && entry.brains.every((b) => b.inputs === Shade.INPUTS && b.hidden === Shade.HIDDEN && b.outputs === Shade.OUTPUTS);

      if (ok) {
        result[key] = {
          brains: entry.brains.map((b) => NeuralNetwork.fromJSON(b)),
          generation: entry.generation || 1,
          history: Array.isArray(entry.history) ? entry.history : [],
        };
      }
    });

    return Object.keys(result).length === 0 ? null : result;
  }

  clear() {
    try {
      localStorage.removeItem(this.key);
    } catch (error) {
      // rien à faire
    }
  }
}

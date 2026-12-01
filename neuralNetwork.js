// Petit réseau de neurones (perceptron à une couche cachée), en JavaScript
// pur. C'est le « cerveau » d'une ombre : il lit la situation (entrées) et
// choisit les POIDS des steering behaviors (sorties). Il n'apprend pas par
// rétropropagation mais par ÉVOLUTION (algorithme génétique, comme le TP 9
// du cours) : on copie les meilleurs cerveaux et on les fait muter.
//
// Ce n'est pas un élément graphique : ce n'est donc pas un Vehicle.
// Pourquoi pas TensorFlow.js comme au TP 9 : 10 ombres x 60 décisions par
// seconde (et beaucoup plus en entraînement accéléré) seraient trop lentes ;
// quelques produits matrice-vecteur en JS suffisent.
class NeuralNetwork {
  // genes (optionnel) : tableau de poids à reprendre (copie, chargement)
  constructor(inputs, hidden, outputs, genes = null) {
    this.inputs = inputs;
    this.hidden = hidden;
    this.outputs = outputs;
    // poids entrées→cachée + biais cachée + poids cachée→sorties + biais sorties
    this.size = (inputs * hidden) + hidden + (hidden * outputs) + outputs;
    this.genes = new Float32Array(this.size);

    if (genes !== null) {
      this.genes.set(genes);
    } else {
      for (let i = 0; i < this.size; i += 1) {
        this.genes[i] = NeuralNetwork.gaussian() * 0.8;
      }
    }

    this.hiddenValues = new Float32Array(hidden);
    this.outputValues = new Float32Array(outputs);
  }

  // Propagation avant : tanh dans la couche cachée, sigmoïde en sortie
  // (chaque sortie est un poids entre 0 et 1). Renvoie un Float32Array
  // réutilisé (pas d'allocation à chaque appel).
  predict(input) {
    let g = this.genes;
    let k = 0;

    for (let h = 0; h < this.hidden; h += 1) {
      let sum = 0;

      for (let i = 0; i < this.inputs; i += 1) {
        sum += g[k] * input[i];
        k += 1;
      }

      this.hiddenValues[h] = sum;
    }

    for (let h = 0; h < this.hidden; h += 1) {
      this.hiddenValues[h] = Math.tanh(this.hiddenValues[h] + g[k]);
      k += 1;
    }

    for (let o = 0; o < this.outputs; o += 1) {
      let sum = 0;

      for (let h = 0; h < this.hidden; h += 1) {
        sum += g[k] * this.hiddenValues[h];
        k += 1;
      }

      this.outputValues[o] = sum;
    }

    for (let o = 0; o < this.outputs; o += 1) {
      this.outputValues[o] = 1 / (1 + Math.exp(-(this.outputValues[o] + g[k])));
      k += 1;
    }

    return this.outputValues;
  }

  copy() {
    return new NeuralNetwork(this.inputs, this.hidden, this.outputs, this.genes);
  }

  // Croisement uniforme : chaque poids vient de l'un ou l'autre parent
  crossover(partner) {
    let child = this.copy();

    for (let i = 0; i < this.size; i += 1) {
      if (Math.random() < 0.5) {
        child.genes[i] = partner.genes[i];
      }
    }

    return child;
  }

  // Mutation : chaque poids a `rate` chances de recevoir un bruit gaussien
  mutate(rate, strength) {
    for (let i = 0; i < this.size; i += 1) {
      if (Math.random() < rate) {
        this.genes[i] += NeuralNetwork.gaussian() * strength;
      }
    }
  }

  toJSON() {
    return { inputs: this.inputs, hidden: this.hidden, outputs: this.outputs, genes: Array.from(this.genes) };
  }

  static fromJSON(data) {
    return new NeuralNetwork(data.inputs, data.hidden, data.outputs, data.genes);
  }

  // Tirage gaussien centré réduit (Box-Muller)
  static gaussian() {
    let u = 1 - Math.random();
    let v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
}

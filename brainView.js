// Panneau « cerveau » : affiche EN DIRECT le réseau de neurones de l'ombre
// inspectée (en mode debug, l'ombre la plus proche de la souris) :
//   à gauche les 14 capteurs, au milieu les 10 neurones cachés, à droite
//   les 7 sorties (poids des comportements + vitesse).
// Un trait = un poids du réseau : bleu positif, rouge négatif, d'autant plus
// opaque que le signal qui y passe est fort. Un rond = un neurone, d'autant
// plus lumineux qu'il est activé.
// C'est de l'interface HTML (un <canvas> dans un panneau du DOM, hors de
// l'arène du jeu) : ce n'est donc pas un Vehicle.
class BrainView {
  static INPUT_LABELS = ['joueur x', 'joueur y', 'distance', 'vit. joueur x', 'vit. joueur y', 'ma vit. x', 'ma vit. y', 'alliée x', 'alliée y', 'alliées autour', 'cristal x', 'cristal y', 'flash prêt', 'biais'];

  constructor() {
    this.width = 380;
    this.height = 330;
    this.box = createDiv();
    this.box.style('position', 'fixed');
    this.box.style('right', '16px');
    this.box.style('bottom', '16px');
    this.box.style('padding', '10px 12px');
    this.box.style('background', 'rgba(8, 4, 20, 0.92)');
    this.box.style('border', '1px solid rgba(150, 100, 255, 0.5)');
    this.box.style('border-radius', '12px');
    this.box.style('font', '12px Orbitron, Trebuchet MS, sans-serif');
    this.box.style('color', '#d8ccff');
    this.box.style('pointer-events', 'none');
    this.box.style('z-index', '20');
    this.title = createDiv('Cerveau');
    this.title.parent(this.box);
    this.title.style('margin-bottom', '6px');

    // canvas HTML ordinaire (pas le canvas p5 du jeu)
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width * 2;
    this.canvas.height = this.height * 2;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.box.elt.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.ctx.scale(2, 2);
    this.setVisible(false);
  }

  setVisible(visible) {
    this.visible = visible;
    this.box.style('display', visible ? 'block' : 'none');
  }

  // shade : l'ombre inspectée (ou null)
  show(shade, speciesName) {
    if (this.visible === false) {
      return;
    }

    let ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    if (shade === null) {
      this.title.html('Cerveau — approchez la souris d\'une ombre');
      return;
    }

    let brain = shade.brain;
    this.title.html(`Cerveau d'une ombre (${speciesName}) — ${brain.inputs} capteurs → ${brain.hidden} neurones → ${brain.outputs} sorties`);

    let inputs = this.column(brain.inputs, 92);
    let hidden = this.column(brain.hidden, 190);
    let outputs = this.column(brain.outputs, 285);
    let g = brain.genes;
    let k = 0;

    // poids entrées → cachée (signal = poids × valeur d'entrée)
    for (let h = 0; h < brain.hidden; h += 1) {
      for (let i = 0; i < brain.inputs; i += 1) {
        this.link(inputs[i], hidden[h], g[k], g[k] * shade.inputs[i]);
        k += 1;
      }
    }

    k += brain.hidden; // biais de la couche cachée

    // poids cachée → sorties
    for (let o = 0; o < brain.outputs; o += 1) {
      for (let h = 0; h < brain.hidden; h += 1) {
        this.link(hidden[h], outputs[o], g[k], g[k] * brain.hiddenValues[h]);
        k += 1;
      }
    }

    // neurones
    for (let i = 0; i < brain.inputs; i += 1) {
      this.node(inputs[i], Math.min(1, Math.abs(shade.inputs[i])), '#9fe7ff');
      this.label(BrainView.INPUT_LABELS[i], inputs[i].x - 10, inputs[i].y, 'right', '#a99bd8');
    }

    for (let h = 0; h < brain.hidden; h += 1) {
      this.node(hidden[h], Math.abs(brain.hiddenValues[h]), '#ffffff');
    }

    let outputNames = Shade.BEHAVIORS.concat(['vitesse']);
    let outputColors = Shade.COLORS.concat(['#ffffff']);

    for (let o = 0; o < brain.outputs; o += 1) {
      let value = brain.outputValues[o];
      this.node(outputs[o], value, outputColors[o]);
      // barre du poids choisi
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(outputs[o].x + 12, outputs[o].y - 4, 50, 8);
      ctx.fillStyle = outputColors[o];
      ctx.fillRect(outputs[o].x + 12, outputs[o].y - 4, 50 * value, 8);
      this.label(`${outputNames[o]} ${Math.round(value * 100)}%`, outputs[o].x + 12, outputs[o].y + 12, 'left', '#d8ccff');
    }
  }

  // Positions verticales régulières des `count` neurones d'une couche
  column(count, x) {
    let top = 12;
    let bottom = this.height - 26; // place pour l'étiquette sous la dernière sortie
    let step = (bottom - top) / Math.max(1, count - 1);
    let points = [];

    for (let i = 0; i < count; i += 1) {
      points.push({ x, y: top + (i * step) });
    }

    return points;
  }

  link(a, b, weight, signal) {
    let ctx = this.ctx;
    let alpha = Math.min(0.85, 0.04 + (Math.abs(signal) * 0.5));
    ctx.strokeStyle = weight >= 0 ? `rgba(90, 170, 255, ${alpha})` : `rgba(255, 80, 110, ${alpha})`;
    ctx.lineWidth = Math.min(2.5, 0.4 + Math.abs(weight) * 0.6);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  node(p, activation, fill) {
    let ctx = this.ctx;
    ctx.globalAlpha = 0.25 + (0.75 * activation);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.stroke();
  }

  label(text, x, y, align, colour) {
    let ctx = this.ctx;
    ctx.font = '9px Orbitron, Trebuchet MS, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
  }
}

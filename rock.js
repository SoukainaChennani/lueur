// Obstacle du décor : un Obstacle (Vehicle fixe, maxSpeed = 0) évité par
// tout le monde avec avoid() (algorithme du cours). En vue inclinée, il se
// dresse au-dessus du sol et cache ce qui passe derrière lui. Son aspect
// dépend du lieu (biomes.js) : monolithe d'obsidienne, arbre mort, cristal
// de glace, obsidienne veinée de lave. Le dessin est pré-rendu une fois dans
// une image hors écran (bonnes pratiques p5 : frontloading).
class Rock extends Obstacle {
  constructor(x, y, r, style = 'obsidian') {
    super(x, y, r, color(30, 25, 45));
    this.style = style;
    this.heightScale = style === 'tree' ? random(3.2, 4.2) : random(2, 2.9);
    this.buildSprite();
  }

  buildSprite() {
    let r = this.r;
    let w = Math.ceil(r * (this.style === 'tree' ? 4.4 : 2.6));
    let h = Math.ceil(r * (this.heightScale + 1.4));
    let g = createGraphics(w, h);
    let cx = w / 2;
    let baseY = h - (r * 0.55);     // centre de l'empreinte au sol
    let top = baseY - (r * this.heightScale);

    g.noStroke();
    // empreinte au sol (ellipse écrasée)
    g.fill(0, 0, 0, 170);
    g.ellipse(cx, baseY, r * 2.2, r * 2.2 * ViewCamera.tilt);

    if (this.style === 'tree') {
      this.drawTree(g, cx, baseY, top, r);
    } else {
      this.drawCrystalRock(g, cx, baseY, top, r);
    }

    this.sprite = g;
    this.spriteW = w;
    this.spriteH = h;
    this.anchorY = baseY;
  }

  // Monolithe / cristal : deux faces (ombre, lumière), arête brillante
  drawCrystalRock(g, cx, baseY, top, r) {
    let palettes = {
      obsidian: { dark: [22, 16, 36, 255], lit: [48, 36, 78, 255], edge: [160, 110, 255], gem: [140, 90, 255] },
      obsidianRed: { dark: [28, 8, 10, 255], lit: [60, 16, 18, 255], edge: [255, 110, 50], gem: [255, 140, 40] },
      ice: { dark: [60, 110, 160, 170], lit: [140, 200, 240, 170], edge: [230, 250, 255], gem: [255, 255, 255] },
    };
    let p = palettes[this.style] || palettes.obsidian;
    let tilt = ViewCamera.tilt;
    let lean = random(-0.25, 0.25) * r;
    let left = [cx - r, baseY];
    let right = [cx + r, baseY];
    let front = [cx + (r * 0.15), baseY + (r * tilt * 0.9)];
    let peakL = [cx - (r * 0.75) + lean, top + (r * 0.35)];
    let peakR = [cx + (r * 0.7) + lean, top + (r * 0.2)];
    let peak = [cx + (r * 0.1) + lean, top];

    g.fill(...p.dark);
    g.quad(left[0], left[1], front[0], front[1], peak[0], peak[1], peakL[0], peakL[1]);
    g.fill(...p.lit);
    g.quad(front[0], front[1], right[0], right[1], peakR[0], peakR[1], peak[0], peak[1]);

    g.stroke(...p.edge, 170);
    g.strokeWeight(1.5);
    g.line(front[0], front[1], peak[0], peak[1]);
    g.stroke(...p.edge, 90);
    g.line(right[0], right[1], peakR[0], peakR[1]);
    g.noStroke();

    // veines / éclats incrustés
    for (let i = 0; i < 4; i += 1) {
      let x = lerp(front[0], right[0], random(0.15, 0.85));
      let y = lerp(baseY, top, random(0.15, 0.8));
      g.fill(...p.gem, 150);
      g.quad(x, y - 4, x + 2, y, x, y + 4, x - 2, y);
    }
  }

  // Arbre mort : tronc tordu et branches nues
  drawTree(g, cx, baseY, top, r) {
    g.stroke(52, 74, 60);
    g.strokeCap(ROUND);
    let trunkTop = createVector(cx + random(-0.3, 0.3) * r, top + (r * 0.8));
    g.strokeWeight(r * 0.55);
    g.line(cx, baseY, trunkTop.x, trunkTop.y);
    g.stroke(95, 135, 110);
    g.strokeWeight(r * 0.18);
    g.line(cx - (r * 0.1), baseY, trunkTop.x - (r * 0.1), trunkTop.y);

    // branches (deux niveaux)
    let branches = [];

    for (let i = 0; i < 5; i += 1) {
      let a = -HALF_PI + random(-1.2, 1.2);
      let len = r * random(0.9, 1.6);
      let start = p5.Vector.lerp(createVector(cx, baseY), trunkTop, random(0.55, 1));
      let end = createVector(start.x + (Math.cos(a) * len), start.y + (Math.sin(a) * len * 0.8));
      branches.push([start, end]);
    }

    branches.forEach(([start, end]) => {
      g.stroke(70, 100, 80);
      g.strokeWeight(r * 0.16);
      g.line(start.x, start.y, end.x, end.y);
      let a = Math.atan2(end.y - start.y, end.x - start.x) + random(-0.8, 0.8);
      g.strokeWeight(r * 0.07);
      g.line(end.x, end.y, end.x + (Math.cos(a) * r * 0.6), end.y + (Math.sin(a) * r * 0.6));
    });

    // mousse luminescente
    g.noStroke();

    for (let i = 0; i < 4; i += 1) {
      g.fill(110, 255, 170, 120);
      g.circle(cx + random(-0.3, 0.3) * r, lerp(baseY, trunkTop.y, random(0.1, 0.7)), r * 0.12);
    }
  }

  // Dans le repère du SOL : en debug, le rayon de collision
  showGround() {
    if (Vehicle.debug === true) {
      push();
      noFill();
      stroke(255, 0, 0, 150);
      circle(this.pos.x, this.pos.y, this.r * 2);
      pop();
    }
  }

  show(view) {
    let p = view.toScreen(this.pos.x, this.pos.y, 0);
    let z = view.zoom;

    push();
    image(this.sprite, p.x - ((this.spriteW / 2) * z), p.y - (this.anchorY * z), this.spriteW * z, this.spriteH * z);
    pop();
  }
}

// Poussière lumineuse d'ambiance : errance au bruit de Perlin
// (wanderPerlin) au-dessus de l'arène ; elle réapparaît de l'autre côté du
// monde quand elle en sort (téléportation, comme edges()).
class Mote extends Vehicle {
  static tint = [150, 120, 255];   // couleur, donnée par le lieu traversé

  constructor(x, y) {
    super(x, y);
    this.maxSpeed = random(0.15, 0.45);
    this.maxForce = 0.01;
    this.noiseStep = 0.002;
    this.size = random(1.2, 3);
    this.height = random(10, 160);   // hauteur de flottement
    this.phase = random(TWO_PI);
  }

  applyBehaviors() {
    this.applyForce(this.wanderPerlin());
    this.phase += 0.03;
  }

  // Monde torique à l'échelle de l'arène (field : { x, y, w, h })
  wrap(field) {
    if (this.pos.x < field.x) {
      this.pos.x += field.w;
    } else if (this.pos.x > field.x + field.w) {
      this.pos.x -= field.w;
    }

    if (this.pos.y < field.y) {
      this.pos.y += field.h;
    } else if (this.pos.y > field.y + field.h) {
      this.pos.y -= field.h;
    }
  }

  show(view) {
    let glow = 0.5 + (0.5 * Math.sin(this.phase));
    let p = view.toScreen(this.pos.x, this.pos.y, this.height);

    push();
    noStroke();
    blendMode(ADD);
    fill(Mote.tint[0], Mote.tint[1], Mote.tint[2], 70 * glow);
    circle(p.x, p.y, this.size * 3 * view.zoom);
    pop();
  }
}

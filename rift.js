// Faille qui s'ouvre dans le sol quand une ombre apparaît, puis se
// referme. Un Vehicle fixe (maxSpeed = 0) qui vit un peu moins de 2 s.
// Dessinée sur le sol, après l'obscurité (elle luit).
class Rift extends Vehicle {
  constructor(x, y, size, riftColor) {
    super(x, y);
    this.maxSpeed = 0;
    this.r = size;
    this.color = riftColor;
    this.age = 0;
    this.lifetime = 100;
    this.done = false;
    // zigzag de la fissure, tiré une fois
    this.points = [];

    for (let i = 0; i <= 8; i += 1) {
      this.points.push({ x: map(i, 0, 8, -1, 1), y: random(-0.35, 0.35) });
    }
  }

  applyBehaviors() {
    this.age += 1;
    this.done = this.age > this.lifetime;
  }

  // ouverture de 0 à 1 puis 0 (en cloche)
  opening() {
    return Math.sin(PI * Math.min(1, this.age / this.lifetime));
  }

  // Dans le repère du SOL (la faille est à plat)
  showGround() {
    let open = this.opening();
    let r = this.r * (0.6 + (0.6 * open));

    push();
    translate(this.pos.x, this.pos.y);
    blendMode(ADD);
    noStroke();
    this.color.setAlpha(60 * open);
    fill(this.color);
    ellipse(0, 0, r * 3.2, r * 1.6);

    // fissure lumineuse
    for (let pass = 0; pass < 2; pass += 1) {
      this.color.setAlpha((pass === 0 ? 70 : 230) * open);
      stroke(this.color);
      strokeWeight(pass === 0 ? 8 * open : 2.5);
      noFill();
      beginShape();
      this.points.forEach((p) => vertex(p.x * r * 1.4, p.y * r * open * 1.6));
      endShape();
    }

    this.color.setAlpha(255);
    pop();
  }

  show() {
    // rien de debout : tout est au sol (cf. showGround)
  }
}

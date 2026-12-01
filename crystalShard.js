// Éclat d'un cristal ramassé : il jaillit puis est ASPIRÉ par la lanterne
// du joueur avec seek (sa force d'attraction grandit avec le temps).
class CrystalShard extends Vehicle {
  constructor(x, y, target) {
    super(x, y);
    this.target = target;      // le joueur
    this.vel = p5.Vector.random2D().mult(random(2, 5));
    this.maxSpeed = 9;
    this.maxForce = 0.15;
    this.size = random(2, 4);
    this.age = 0;
    this.done = false;
  }

  applyBehaviors() {
    this.age += 1;
    this.maxForce = Math.min(1.5, 0.15 + (this.age * 0.03));
    this.applyForce(this.seek(this.target.pos));

    let dx = this.target.pos.x - this.pos.x;
    let dy = this.target.pos.y - this.pos.y;
    this.done = ((dx * dx) + (dy * dy) < 200 && this.age > 8) || this.age > 120;
  }

  show(view) {
    let p = view.toScreen(this.pos.x, this.pos.y, 24);
    let s = this.size * view.zoom;

    push();
    blendMode(ADD);
    noStroke();
    fill(80, 220, 255, 70);
    circle(p.x, p.y, s * 4);
    fill(200, 250, 255);
    quad(p.x, p.y - s, p.x + (s * 0.6), p.y, p.x, p.y + s, p.x - (s * 0.6), p.y);
    pop();
  }
}

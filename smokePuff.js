// Bouffée de fumée qui s'échappe d'une ombre éblouie par le flash : un
// Vehicle qui erre (wanderPerlin) en s'éloignant vers le haut de l'écran
// (seek vers un point plus loin), grossit et s'efface.
class SmokePuff extends Vehicle {
  constructor(x, y, smokeColor, height) {
    super(x + random(-8, 8), y + random(-8, 8));
    this.vel = p5.Vector.random2D().mult(random(0.5, 1.5));
    this.maxSpeed = 1.4;
    this.maxForce = 0.08;
    this.noiseStep = 0.02;
    this.color = smokeColor;
    this.height = height;      // hauteur d'affichage (celle du corps)
    this.size = random(6, 12);
    this.life = 1;
    this.done = false;
  }

  applyBehaviors() {
    this.applyForce(this.wanderPerlin().mult(0.5));
    this.applyForce(this.seek(createVector(this.pos.x, this.pos.y - 80)).mult(0.4));
    this.life -= 0.02;
    this.size += 0.35;
    this.done = this.life <= 0;
  }

  show(view) {
    let p = view.toScreen(this.pos.x, this.pos.y, this.height);

    push();
    noStroke();
    this.color.setAlpha(110 * this.life);
    fill(this.color);
    circle(p.x, p.y, this.size * view.zoom);
    this.color.setAlpha(255);
    pop();
  }
}

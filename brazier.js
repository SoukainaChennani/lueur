// Brasier : feu laissé au sol par le flash de Braise (pouvoir du héros).
// Un Vehicle fixe (maxSpeed = 0) qui brûle 4 s. Les ombres qui s'en
// approchent le fuient (flee, cf. Shade.applyBehaviors) : c'est une zone
// de protection. Il éclaire aussi le noir autour de lui.
class Brazier extends Vehicle {
  constructor(x, y) {
    super(x, y);
    this.maxSpeed = 0;
    this.r = 105;            // rayon de la zone qui fait fuir les ombres
    this.life = 240;
    this.done = false;
  }

  applyBehaviors() {
    this.life -= 1;
    this.done = this.life <= 0;
  }

  strength() {
    return Math.min(1, this.life / 40);
  }

  // Dans le repère du SOL, après l'obscurité : cercle de feu qui ondule
  showGround() {
    let a = this.strength();
    let flicker = 0.85 + (0.15 * Math.sin(frameCount * 0.3));

    push();
    translate(this.pos.x, this.pos.y);
    blendMode(ADD);
    noStroke();
    fill(255, 110, 40, 35 * a * flicker);
    circle(0, 0, this.r * 2);
    noFill();
    stroke(255, 150, 60, 200 * a);
    strokeWeight(3);

    // bordure de flammes
    beginShape();

    for (let i = 0; i <= 36; i += 1) {
      let ang = (TWO_PI * i) / 36;
      let wave = 1 + (0.06 * Math.sin((ang * 7) + (frameCount * 0.25)));
      vertex(Math.cos(ang) * this.r * wave, Math.sin(ang) * this.r * wave);
    }

    endShape();
    pop();
  }

  show() {
    // rien de debout : tout est au sol (cf. showGround)
  }
}

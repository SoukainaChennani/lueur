// Étincelle : lancée au hasard (vitesse initiale = initialisation), puis
// freinée par matchVelocity vers une vitesse nulle (frottement).
// Sert aux cristaux ramassés, aux coups reçus et aux ombres éblouies.
class Spark extends Vehicle {
  constructor(x, y, sparkColor, speed = 4) {
    super(x, y);
    this.vel = p5.Vector.random2D().mult(random(0.5, 1) * speed);
    this.maxSpeed = speed * 1.2;
    this.maxForce = 0.12;
    this.color = sparkColor;
    this.life = 1;
    this.decay = random(0.015, 0.03);
    this.size = random(2, 5);
    this.height = 18;       // hauteur d'affichage au-dessus du sol
    this.done = false;
  }

  applyBehaviors() {
    this.applyForce(this.matchVelocity(createVector(0, 0)));
    this.life -= this.decay;
    this.done = this.life <= 0;
  }

  show(view) {
    let p = view.toScreen(this.pos.x, this.pos.y, this.height);
    push();
    blendMode(ADD);
    noStroke();
    this.color.setAlpha(255 * this.life);
    fill(this.color);
    circle(p.x, p.y, this.size * (0.5 + this.life) * view.zoom);
    this.color.setAlpha(255);
    pop();
  }
}

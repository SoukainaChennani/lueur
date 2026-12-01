// Braise qui s'échappe de la flamme du joueur : une étincelle chaude qui
// monte doucement (seek vers un point au-dessus d'elle) avant de s'éteindre.
class Ember extends Spark {
  // glow : couleur de la flamme du héros [r, g, b]
  constructor(x, y, glow = [255, 160, 60]) {
    super(x, y, color(glow[0], glow[1] * random(0.75, 1.2), glow[2]), 1.2);
    this.decay = random(0.02, 0.04);
    this.size = random(1.5, 3.5);
  }

  applyBehaviors() {
    super.applyBehaviors();
    this.applyForce(this.seek(createVector(this.pos.x + random(-20, 20), this.pos.y - 60)).mult(0.4));
  }
}

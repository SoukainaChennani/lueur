// Larve de la Reine : petite ombre invoquée par la Reine des ombres. Pas de
// cerveau : sa sélection d'action est fixe (pursue de sa cible, separate
// pour ne pas s'agglutiner, avoid et boundaries). Rapide mais fragile : un
// seul flash la détruit, et elle se dissout d'elle-même au bout de 10 s.
class MinionShade extends Shade {
  constructor(x, y) {
    super(x, y, null);
    this.species = 'minion';
    this.r = 7;
    this.speedFactor = 1.3;
    this.maxForce = 0.25;
    this.separationRadius = 26;
    this.tentacleCount = 2;
    this.tentacleLength = 3;
    this.hazeColor = color(255, 120, 40, 45);
    this.rimColor = color(255, 150, 60);
    this.bodyColor = color(30, 8, 4);
    this.eyeColor = [255, 150, 60];
    this.life = 600;       // 10 s
    this.dead = false;     // détruite (flash, contact) : l'arène la retire
  }

  applyBehaviors(arena) {
    let field = arena.field;
    this.frames += 1;
    this.life -= 1;

    if (this.spawnFrames > 0) {
      this.spawnFrames -= 1;
    }

    this.maxSpeed = Shade.config.maxSpeed * this.speedFactor;
    this.applyForce(this.pursue(arena.targetFor(this)).mult(1.3));
    this.applyForce(this.separate(arena.shades));
    this.applyForce(this.avoid(arena.rocks).mult(3));
    this.applyForce(this.boundaries(field.x, field.y, field.w, field.h, 30).mult(3));
  }

  isGone() {
    return this.dead || this.life <= 0;
  }
}

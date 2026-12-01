// Essaim : petites ombres rapides qui volent en groupe.
// Le cerveau choisit les mêmes 6 poids que les autres ombres ; en plus,
// l'essaim garde TOUJOURS son vol groupé (règle fixe, non apprise) :
// align (même direction que les voisines) et cohesion (vers le centre du
// groupe), deux comportements du flocking de Reynolds (n° 14 et 15 du
// catalogue du cours). Elles apprennent donc à chasser EN GROUPE.
class SwarmShade extends Shade {
  constructor(x, y, brain) {
    super(x, y, brain);
    this.species = 'swarm';
    this.r = 8;
    this.speedFactor = 1.15;
    this.maxForce = 0.22;
    this.perceptionRadius = 90;
    this.separationRadius = 24;
    this.trailLength = 6;
    this.tentacleCount = 2;
    this.tentacleLength = 4;
    this.alignWeight = 0.8;
    this.cohesionWeight = 0.7;
    this.hazeColor = color(60, 120, 255, 45);
    this.rimColor = color(90, 170, 255);
    this.bodyColor = color(8, 12, 30);
  }

  applyBehaviors(arena) {
    super.applyBehaviors(arena);

    // vol groupé avec les autres membres de l'essaim (sauf si éblouie)
    if (this.stunned === 0) {
      this.applyForce(this.align(arena.swarm).mult(this.alignWeight));
      this.applyForce(this.cohesion(arena.swarm).mult(this.cohesionWeight));
    }
  }
}

// =====================================================================
// obstacle.js — obstacle fixe (à charger après vehicle.js)
// =====================================================================
// Un obstacle est un Vehicle (cf. ARCHITECTURE.md) : fixe par défaut
// (maxSpeed = 0), il peut dériver lentement (wander) si `drifting` est vrai,
// en restant dans l'écran. Les véhicules l'évitent avec avoid(obstacles).
//
// Pour ajouter des obstacles à n'importe quel jeu :
//   <script src="../common/vehicle.js"></script>
//   <script src="../common/obstacle.js"></script>
//   let obstacles = [new Obstacle(x, y, r)];
//   ... dans applyBehaviors : this.applyForce(this.avoid(obstacles).mult(3));
//   ... dans draw : obstacles.forEach((o) => { o.applyBehaviors(); o.update(); o.show(); });
class Obstacle extends Vehicle {
  constructor(x, y, r, obstacleColor = 'green') {
    super(x, y);
    this.r = r;
    this.color = obstacleColor;
    this.maxSpeed = 0;
    this.maxForce = 0.03;
    // dérive lente (wander) ou immobile
    this.drifting = false;
    this.driftSpeed = 0.6;
    this.wanderRadius = 20;
    this.wanderJitter = 0.15;
  }

  // Sélection d'action : immobile, ou dérive lente qui reste dans l'écran
  applyBehaviors() {
    if (this.drifting === false) {
      // immobile : maxSpeed = 0 suffit, update() ramène la vitesse à 0
      // (pas d'écriture directe de vel, règle du prof)
      this.maxSpeed = 0;
      return;
    }

    this.maxSpeed = this.driftSpeed;
    this.applyForce(this.wander());
    this.applyForce(this.boundaries(0, 0, width, height, this.r + 20).mult(3));
  }

  show() {
    push();
    fill(this.color);
    stroke(0);
    strokeWeight(3);
    circle(this.pos.x, this.pos.y, this.r * 2);
    fill(0);
    noStroke();
    circle(this.pos.x, this.pos.y, 10);
    pop();
  }
}

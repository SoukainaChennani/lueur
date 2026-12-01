// Morceau d'un tentacule de fumée d'une ombre. Chaque morceau est un
// Vehicle qui suit le morceau précédent (ou le point d'attache sur l'ombre)
// avec arrive, en gardant un petit écart : la chaîne ondule toute seule,
// comme les anneaux du serpent du cours. Purement visuel (ne touche rien).
class TentacleSegment extends Vehicle {
  constructor(x, y, size) {
    super(x, y);
    this.r = size;
    this.maxSpeed = 14;
    this.maxForce = 3;
    this.slowingDistance = 10;
  }

  // target : point à rejoindre (calculé par l'ombre à partir du morceau
  // précédent)
  applyBehaviors(target) {
    this.applyForce(this.arrive(target));
  }
}

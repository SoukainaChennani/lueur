// Joueur automatique pour l'ENTRAÎNEMENT accéléré des ombres (touche T) et
// la démo de l'écran titre. Une Lueur pilotée par des steering behaviors
// au lieu de la souris, qui joue COMME UN HUMAIN (sinon les ombres
// apprennent contre un adversaire qui n'existe pas) :
//  - elle va chercher les cristaux (arrive), c'est sa priorité ;
//  - elle n'esquive (evade) que les ombres déjà proches (moins de 140 px) ;
//  - son flash n'est pas parfait : elle ne réagit pas à chaque fois ;
//  - un peu de wander pour ne pas être prévisible.
// (Une première version esquivait tout à 230 px et flashait à coup sûr :
// les ombres entraînées contre elle avaient appris à rester à distance, et
// étaient inoffensives face à un vrai joueur.)
class BotPlayer extends Player {
  constructor(x, y) {
    super(x, y);
    // le joueur automatique n'a pas de pouvoir de héros
    this.ability = 'none';
  }

  applyBehaviors(target, arena) {
    this.tick();
    let field = arena.field;
    this.maxSpeed = Player.config.maxSpeed * this.speedMult;
    let danger = 0;

    for (let i = 0; i < arena.shades.length; i += 1) {
      let shade = arena.shades[i];
      let dx = shade.pos.x - this.pos.x;
      let dy = shade.pos.y - this.pos.y;
      let dSq = (dx * dx) + (dy * dy);

      if (dSq < 140 * 140) {
        let closeness = 1 - (Math.sqrt(dSq) / 140);
        danger = Math.max(danger, closeness);
        this.applyForce(this.evade(shade).mult(1.8 * closeness));
      }

      // réflexe imparfait : une chance sur 25 par frame de flasher au contact
      if (dSq < 50 * 50 && Math.random() < 0.04) {
        this.flash();
      }
    }

    let crystal = arena.crystalNearPlayer();

    if (crystal !== null) {
      this.applyForce(this.arrive(crystal.pos).mult(1.2 - (0.6 * danger)));
    }

    this.applyForce(this.wander().mult(0.3));
    this.applyForce(this.avoid(arena.rocks).mult(2));
    this.applyForce(this.boundaries(field.x, field.y, field.w, field.h, 60).mult(3));
  }
}

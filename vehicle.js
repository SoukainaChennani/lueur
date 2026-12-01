// =====================================================================
// vehicle.js — classe de base de tous les éléments du jeu
// (reprise de ma-version/common/vehicle.js : catalogue de Reynolds du cours)
// =====================================================================
// Modèle « simple vehicle » de Craig Reynolds (GDC 1999) :
// https://www.red3d.com/cwr/steer/gdc99/  (cf. docs/STEERING_BEHAVIORS.md)
//
// Chargée dans index.html AVANT toutes les sous-classes.
//
// Organisation en 3 couches :
//  - sélection d'action : applyBehaviors(), redéfinie dans chaque sous-classe ;
//  - steering           : les comportements ci-dessous RENVOIENT une force
//                         (p5.Vector limité à maxForce) et ne modifient jamais
//                         pos / vel ;
//  - locomotion         : applyForce() + update() (intégration d'Euler).
//
// Comportements disponibles (tous renvoient une force) :
//   seek, flee, arrive, pursue, pursuePerfect, evade, offsetPursuit,
//   wander, wanderPerlin, randomWalk, avoid, avoidTube, avoidCollisions,
//   separate, align, cohesion, flock, repel, boundaries, followPath,
//   followFlowField, followLeader, interpose, hide, matchVelocity
//
// Tous les réglages sont des propriétés d'instance avec une valeur par
// défaut (modifiables dans le constructeur d'une sous-classe ou par un
// curseur). Les aides visuelles ne sont dessinées que si Vehicle.debug.
// Tests : node --test tests/*.test.mjs (depuis le dossier lueur)
class Vehicle {
  // Mode debug partagé (touche D / checkbox)
  static debug = false;

  constructor(x, y) {
    // État physique
    this.pos = createVector(x, y);
    this.vel = createVector(0, 0);
    this.acc = createVector(0, 0);
    this.maxSpeed = 4;
    this.maxForce = 0.2;

    // Rayon (collisions, évitement, dessin) et couleur
    this.r = 16;
    this.color = 'white';

    // arrive : distance à partir de laquelle on freine
    this.slowingDistance = 100;

    // pursue / evade : nombre de frames de prédiction (poursuite naïve)
    this.predictionFrames = 20;

    // wander (cercle de Reynolds)
    this.wanderDistance = 80;
    this.wanderRadius = 40;
    this.wanderTheta = random(TWO_PI);
    this.wanderJitter = 0.3;

    // wanderPerlin : position dans le bruit et vitesse de défilement
    this.noiseOffset = random(1000);
    this.noiseStep = 0.01;

    // randomWalk : direction courante et temps (s) avant d'en changer
    this.randomWalkDirection = p5.Vector.random2D();
    this.randomWalkTimer = random(0, 3);

    // avoid (algorithme du cours) : nombre de frames regardées devant le
    // véhicule, et demi-largeur de la zone d'évitement
    this.avoidLookAhead = 30;
    this.avoidZoneWidth = this.r;

    // avoidTube (variante de Reynolds) : longueur du tube de détection
    this.avoidTubeLength = 60;

    // Groupes (separate, align, cohesion, flock, followLeader)
    this.perceptionRadius = 60;
    this.separationRadius = this.r * 3;
    this.separationWeight = 1.5;
    this.alignWeight = 1;
    this.cohesionWeight = 1;
    this.leaderBehindDistance = 40;
    this.leaderSightRadius = 50;

    // followPath : distance de prédiction le long du chemin
    this.pathLookAhead = 25;

    // Traînée : positions passées (0 = pas de traînée)
    this.trailLength = 0;
    this.trail = [];
  }

  // ===================================================================
  // COUCHE 1 — SÉLECTION D'ACTION (à redéfinir dans les sous-classes)
  // ===================================================================

  applyBehaviors() {
    // Par défaut aucune force : un Vehicle « nu » ne bouge pas tout seul
  }

  // ===================================================================
  // COUCHE 2 — STEERING BEHAVIORS
  // ===================================================================

  // seek : vitesse désirée vers la cible à vitesse max ;
  // force = vitesse désirée - vitesse actuelle, limitée à maxForce.
  // Avec arrival = true, on freine dans la zone slowingDistance.
  seek(target, arrival = false) {
    let desired = p5.Vector.sub(target, this.pos);
    let distance = desired.mag();
    let speed = this.maxSpeed;

    if (arrival === true && distance < this.slowingDistance) {
      speed = map(distance, 0, this.slowingDistance, 0, this.maxSpeed);
    }

    desired.setMag(speed);
    return this.steerTowards(desired);
  }

  // flee : l'inverse de seek. Ne fuit que si la cible est à moins de
  // panicDistance (Infinity = toujours).
  flee(target, panicDistance = Infinity) {
    if (this.pos.dist(target) > panicDistance) {
      return createVector(0, 0);
    }

    return this.seek(target).mult(-1);
  }

  // arrive (Reynolds : arrival) : on s'arrête pile sur la cible
  arrive(target) {
    return this.seek(target, true);
  }

  // matchVelocity : amène la vitesse actuelle vers une vitesse désirée
  matchVelocity(desiredVelocity) {
    return this.steerTowards(desiredVelocity.copy());
  }

  // Position de la cible dans predictionFrames frames (poursuite naïve)
  naivePrediction(vehicle) {
    return p5.Vector.add(vehicle.pos, p5.Vector.mult(vehicle.vel, this.predictionFrames));
  }

  // pursue (poursuite naïve) : seek vers la position future de la cible
  pursue(vehicle) {
    return this.seek(this.naivePrediction(vehicle));
  }

  // evade : flee depuis la position future de la cible
  evade(vehicle, panicDistance = Infinity) {
    return this.flee(this.naivePrediction(vehicle), panicDistance);
  }

  // Point d'intersection (poursuite parfaite) : là où l'on rencontre la
  // cible si elle garde sa vitesse et si l'on vole tout droit à maxSpeed.
  // On cherche t > 0 tel que |D + V t| = s t (D = cible - nous, V = vitesse
  // de la cible, s = maxSpeed) :  (V·V - s²) t² + 2 (D·V) t + D·D = 0.
  // Renvoie un p5.Vector, ou null s'il n'y a pas de solution.
  interceptPoint(vehicle) {
    let toTarget = p5.Vector.sub(vehicle.pos, this.pos);
    let a = vehicle.vel.magSq() - (this.maxSpeed * this.maxSpeed);
    let b = 2 * toTarget.dot(vehicle.vel);
    let c = toTarget.magSq();
    let time = -1;

    if (abs(a) < 0.0001) {
      if (b < 0) {
        time = -c / b;
      }
    } else {
      let discriminant = (b * b) - (4 * a * c);

      if (discriminant >= 0) {
        let root = sqrt(discriminant);
        time = Vehicle.smallestPositive((-b - root) / (2 * a), (-b + root) / (2 * a));
      }
    }

    if (time <= 0) {
      return null;
    }

    return p5.Vector.add(vehicle.pos, p5.Vector.mult(vehicle.vel, time));
  }

  // pursuePerfect : seek vers le point d'intersection ; poursuite naïve
  // s'il n'existe pas
  pursuePerfect(vehicle) {
    let point = this.interceptPoint(vehicle);

    if (point === null) {
      return this.pursue(vehicle);
    }

    if (Vehicle.debug === true) {
      this.drawPoint(point, 'red', 10);
    }

    return this.seek(point);
  }

  // offsetPursuit : poursuit un point décalé dans le repère de la cible
  // (offset.x = devant / derrière, offset.y = côté) : formations, fly-by
  offsetPursuit(vehicle, offset) {
    let point = p5.Vector.add(vehicle.pos, offset.copy().rotate(vehicle.vel.heading()));
    let time = this.pos.dist(point) / this.maxSpeed;
    point.add(p5.Vector.mult(vehicle.vel, time));
    return this.arrive(point);
  }

  // wander (Reynolds) : un point se déplace au hasard sur un cercle projeté
  // devant le véhicule ; on fait un seek vers ce point.
  // wanderRadius = intensité, wanderJitter = vitesse de changement.
  wander() {
    let center = this.vel.copy();

    if (center.magSq() === 0) {
      center = createVector(1, 0);
    }

    center.setMag(this.wanderDistance);
    center.add(this.pos);

    this.wanderTheta += random(-this.wanderJitter, this.wanderJitter);
    let angle = this.wanderTheta + this.vel.heading();
    let target = createVector(
      center.x + (this.wanderRadius * cos(angle)),
      center.y + (this.wanderRadius * sin(angle))
    );

    if (Vehicle.debug === true) {
      push();
      noFill();
      stroke(255, 100);
      circle(center.x, center.y, this.wanderRadius * 2);
      line(this.pos.x, this.pos.y, center.x, center.y);
      pop();
      this.drawPoint(target, 'yellow', 8);
    }

    return this.seek(target);
  }

  // wanderPerlin : la direction désirée suit un bruit de Perlin (variante
  // fluide citée par Reynolds)
  wanderPerlin() {
    this.noiseOffset += this.noiseStep;
    let angle = noise(this.noiseOffset) * TWO_PI * 2;
    let desired = p5.Vector.fromAngle(angle).mult(this.maxSpeed);
    return this.steerTowards(desired);
  }

  // randomWalk : nouvelle direction au hasard toutes les `interval`
  // secondes, suivie à vitesse max
  randomWalk(interval = 3) {
    this.randomWalkTimer -= min(deltaTime, 100) / 1000;

    if (this.randomWalkTimer <= 0) {
      this.randomWalkDirection = p5.Vector.random2D();
      this.randomWalkTimer = interval;
    }

    return this.steerTowards(this.randomWalkDirection.copy().setMag(this.maxSpeed));
  }

  // avoid — obstacle avoidance, ALGORITHME DU COURS (version de
  // l'enseignant, avoid + avoidCorrige réunis) :
  //  1. on teste 3 points : au bout de ahead (avoidLookAhead frames de
  //     vitesse), au bout de ahead / 2, et la position actuelle ;
  //  2. on prend l'obstacle le plus proche (distance bord à bord) ;
  //  3. si l'un des points est à moins de r_obstacle + avoidZoneWidth + r,
  //     la vitesse désirée va du centre de l'obstacle vers le point le plus
  //     menacé, à maxSpeed ; force = désirée - vitesse (formule de Reynolds).
  // obstacles : tableau d'objets ayant pos et r (Obstacle, ou d'autres
  // véhicules pour les traiter comme des obstacles). Le véhicule s'ignore.
  avoid(obstacles) {
    let closest = this.closestObstacle(obstacles);

    if (closest === null) {
      return createVector(0, 0);
    }

    let ahead = p5.Vector.mult(this.vel, this.avoidLookAhead);
    let ahead2 = p5.Vector.mult(ahead, 0.5);
    let points = [
      p5.Vector.add(this.pos, ahead),
      p5.Vector.add(this.pos, ahead2),
      this.pos.copy(),
    ];

    let threatened = points[0];
    let threatDistance = Infinity;

    points.forEach((point) => {
      let distance = point.dist(closest.pos);

      if (distance < threatDistance) {
        threatDistance = distance;
        threatened = point;
      }
    });

    let danger = threatDistance < closest.r + this.avoidZoneWidth + this.r;

    if (Vehicle.debug === true) {
      this.drawAvoidDebug(ahead, ahead2, points, danger);
    }

    if (danger === false) {
      return createVector(0, 0);
    }

    let desired = p5.Vector.sub(threatened, closest.pos);

    // Point pile au centre de l'obstacle : on choisit un côté
    if (desired.magSq() === 0) {
      desired = this.vel.copy().rotate(HALF_PI);
    }

    if (desired.magSq() === 0) {
      desired = createVector(1, 0);
    }

    if (Vehicle.debug === true) {
      this.drawVector(closest.pos, desired.copy().setMag(closest.r + 20), 'yellow');
    }

    desired.setMag(this.maxSpeed);
    return this.steerTowards(desired);
  }

  // Obstacle le plus proche (distance bord à bord), en s'ignorant soi-même
  closestObstacle(obstacles) {
    let closest = null;
    let best = Infinity;

    obstacles.forEach((obstacle) => {
      if (obstacle === this) {
        return;
      }

      let distance = this.pos.dist(obstacle.pos) - obstacle.r;

      if (distance < best) {
        best = distance;
        closest = obstacle;
      }
    });

    return closest;
  }

  // avoidTube — obstacle avoidance, variante de l'article de Reynolds : un
  // tube de largeur 2r devant le véhicule (longueur proportionnelle à la
  // vitesse) ; l'obstacle menaçant le plus proche donne une force
  // LATÉRALE opposée à son décalage.
  avoidTube(obstacles) {
    if (this.vel.magSq() === 0) {
      return createVector(0, 0);
    }

    let forward = this.vel.copy().normalize();
    let lookAhead = this.avoidTubeLength + ((this.vel.mag() / this.maxSpeed) * this.avoidTubeLength);
    let closestDistance = Infinity;
    let closestLateral = null;

    obstacles.forEach((obstacle) => {
      if (obstacle === this) {
        return;
      }

      let local = p5.Vector.sub(obstacle.pos, this.pos);
      let forwardDistance = local.dot(forward);

      if (forwardDistance < 0 || forwardDistance > lookAhead + obstacle.r) {
        return;
      }

      let lateral = p5.Vector.sub(local, p5.Vector.mult(forward, forwardDistance));

      if (lateral.mag() < obstacle.r + this.r && forwardDistance < closestDistance) {
        closestDistance = forwardDistance;
        closestLateral = lateral;
      }
    });

    if (Vehicle.debug === true) {
      let end = p5.Vector.add(this.pos, p5.Vector.mult(forward, lookAhead));
      push();
      strokeCap(SQUARE);
      strokeWeight(this.r * 2);

      if (closestLateral === null) {
        stroke(0, 255, 0, 40);
      } else {
        stroke(255, 0, 0, 60);
      }

      line(this.pos.x, this.pos.y, end.x, end.y);
      pop();
    }

    if (closestLateral === null) {
      return createVector(0, 0);
    }

    if (closestLateral.magSq() === 0) {
      closestLateral = forward.copy().rotate(HALF_PI);
    }

    return closestLateral.mult(-1).setMag(this.maxForce);
  }

  // avoidCollisions (unaligned collision avoidance) : moment d'approche
  // maximale t = -(pr·vr) / |vr|² avec chaque autre véhicule ; on s'écarte
  // de la menace la plus imminente.
  avoidCollisions(vehicles, horizon = 60) {
    let soonest = Infinity;
    let threat = null;

    vehicles.forEach((other) => {
      if (other === this) {
        return;
      }

      let relativePos = p5.Vector.sub(other.pos, this.pos);
      let relativeVel = p5.Vector.sub(other.vel, this.vel);
      let speedSq = relativeVel.magSq();

      if (speedSq === 0) {
        return;
      }

      let time = -relativePos.dot(relativeVel) / speedSq;

      if (time <= 0 || time > horizon) {
        return;
      }

      let mine = p5.Vector.add(this.pos, p5.Vector.mult(this.vel, time));
      let theirs = p5.Vector.add(other.pos, p5.Vector.mult(other.vel, time));

      if (mine.dist(theirs) < this.r + other.r && time < soonest) {
        soonest = time;
        threat = { mine, theirs };
      }
    });

    if (threat === null) {
      return createVector(0, 0);
    }

    let away = p5.Vector.sub(threat.mine, threat.theirs);

    if (away.magSq() === 0) {
      away = this.vel.copy().rotate(HALF_PI);
    }

    return this.steerTowards(away.setMag(this.maxSpeed));
  }

  // separate : répulsion des voisins plus proches que separationRadius,
  // chaque écart pondéré par 1 / distance (les plus proches comptent plus).
  // Boucle O(n²) : on compare les distances AU CARRÉ (pas de racine pour
  // les voisins hors rayon), cf. bonnes pratiques p5 de l'enseignant.
  separate(vehicles) {
    let sum = createVector(0, 0);
    let count = 0;
    let radiusSq = this.separationRadius * this.separationRadius;

    vehicles.forEach((other) => {
      if (other === this) {
        return;
      }

      let dx = this.pos.x - other.pos.x;
      let dy = this.pos.y - other.pos.y;
      let distanceSq = (dx * dx) + (dy * dy);

      if (distanceSq > 0 && distanceSq < radiusSq) {
        // écart normalisé puis divisé par la distance = (dx, dy) / d²
        sum.x += dx / distanceSq;
        sum.y += dy / distanceSq;
        count += 1;
      }
    });

    if (count === 0 || sum.magSq() === 0) {
      return createVector(0, 0);
    }

    return this.steerTowards(sum.setMag(this.maxSpeed));
  }

  // Vrai si other est un voisin (autre que soi) dans perceptionRadius
  isNeighbor(other, radiusSq) {
    if (other === this) {
      return false;
    }

    let dx = this.pos.x - other.pos.x;
    let dy = this.pos.y - other.pos.y;
    return (dx * dx) + (dy * dy) < radiusSq;
  }

  // align : s'aligner sur la vitesse moyenne des voisins
  align(vehicles) {
    let sum = createVector(0, 0);
    let count = 0;
    let radiusSq = this.perceptionRadius * this.perceptionRadius;

    vehicles.forEach((other) => {
      if (this.isNeighbor(other, radiusSq)) {
        sum.add(other.vel);
        count += 1;
      }
    });

    if (count === 0 || sum.magSq() === 0) {
      return createVector(0, 0);
    }

    return this.steerTowards(sum.setMag(this.maxSpeed));
  }

  // cohesion : aller vers le centre de gravité des voisins
  cohesion(vehicles) {
    let center = createVector(0, 0);
    let count = 0;
    let radiusSq = this.perceptionRadius * this.perceptionRadius;

    vehicles.forEach((other) => {
      if (this.isNeighbor(other, radiusSq)) {
        center.add(other.pos);
        count += 1;
      }
    });

    if (count === 0) {
      return createVector(0, 0);
    }

    return this.seek(center.div(count));
  }

  // repel (évitement de contact) : s'écarter des objets (pos, r) dont le
  // BORD est à moins de `margin` du nôtre, d'autant plus fort qu'on est
  // près. Sert aux obstacles minces et nombreux (piquets de clôture) que
  // avoid(), qui ne regarde que l'obstacle le plus proche, laisserait passer.
  repel(objects, margin = 20) {
    let sum = createVector(0, 0);

    objects.forEach((other) => {
      if (other === this) {
        return;
      }

      let dx = this.pos.x - other.pos.x;
      let dy = this.pos.y - other.pos.y;
      let reach = this.r + other.r + margin;
      let distanceSq = (dx * dx) + (dy * dy);

      if (distanceSq === 0 || distanceSq >= reach * reach) {
        return;
      }

      let distance = Math.sqrt(distanceSq);
      // 1 au contact (ou dedans), 0 à la limite de la marge
      let strength = constrain((reach - distance) / margin, 0, 1);
      sum.x += (dx / distance) * strength;
      sum.y += (dy / distance) * strength;
    });

    if (sum.magSq() === 0) {
      return createVector(0, 0);
    }

    return this.steerTowards(sum.setMag(this.maxSpeed));
  }

  // flock (boids) : somme pondérée separation + align + cohesion
  flock(vehicles) {
    let force = createVector(0, 0);
    force.add(this.separate(vehicles).mult(this.separationWeight));
    force.add(this.align(vehicles).mult(this.alignWeight));
    force.add(this.cohesion(vehicles).mult(this.cohesionWeight));
    return force;
  }

  // boundaries (containment) : près d'un bord du rectangle [x, y, w, h]
  // (marge comprise), vitesse désirée « réfléchie » vers l'intérieur.
  // Corrige l'enseignant : on renvoie bien la FORCE (désirée - vitesse).
  boundaries(x = 0, y = 0, w = width, h = height, margin = 50) {
    let desired = null;

    if (this.pos.x < x + margin) {
      desired = createVector(this.maxSpeed, this.vel.y);
    } else if (this.pos.x > x + w - margin) {
      desired = createVector(-this.maxSpeed, this.vel.y);
    }

    if (this.pos.y < y + margin) {
      desired = createVector(this.vel.x, this.maxSpeed);
    } else if (this.pos.y > y + h - margin) {
      desired = createVector(this.vel.x, -this.maxSpeed);
    }

    if (Vehicle.debug === true) {
      push();
      noFill();
      stroke(255, 0, 0, 80);
      rect(x + margin, y + margin, w - (2 * margin), h - (2 * margin));
      pop();
    }

    if (desired === null) {
      return createVector(0, 0);
    }

    return this.steerTowards(desired.setMag(this.maxSpeed));
  }

  // followPath : on projette la position future sur le chemin ; si elle
  // sort du rayon, on vise un point un peu plus loin sur le chemin.
  // path : { points: [p5.Vector...], radius: Number }
  followPath(path) {
    let future = p5.Vector.add(this.pos, this.vel.copy().setMag(this.pathLookAhead));
    let bestDistance = Infinity;
    let bestNormal = null;
    let bestDirection = null;

    for (let i = 0; i < path.points.length - 1; i += 1) {
      let a = path.points[i];
      let b = path.points[i + 1];
      let normal = Vehicle.closestPointOnSegment(future, a, b);
      let distance = future.dist(normal);

      if (distance < bestDistance) {
        bestDistance = distance;
        bestNormal = normal;
        bestDirection = p5.Vector.sub(b, a).normalize();
      }
    }

    if (bestNormal === null || bestDistance <= path.radius) {
      return createVector(0, 0);
    }

    return this.seek(p5.Vector.add(bestNormal, bestDirection.mult(this.pathLookAhead)));
  }

  // followFlowField : la vitesse désirée est lue dans le champ à la
  // position future. flowField doit fournir lookup(p5.Vector) -> p5.Vector.
  followFlowField(flowField) {
    let future = p5.Vector.add(this.pos, p5.Vector.mult(this.vel, 10));
    let desired = flowField.lookup(future).copy();
    return this.steerTowards(desired.setMag(this.maxSpeed));
  }

  // followLeader : arrive derrière le leader, s'écarte si on est devant
  // lui, et se sépare des autres suiveurs
  followLeader(leader, followers) {
    let direction = leader.vel.copy();

    if (direction.magSq() === 0) {
      direction = createVector(1, 0);
    }

    direction.normalize();
    let behind = p5.Vector.add(leader.pos, p5.Vector.mult(direction, -this.leaderBehindDistance));
    let ahead = p5.Vector.add(leader.pos, p5.Vector.mult(direction, this.leaderBehindDistance));
    let force = this.arrive(behind);

    if (this.pos.dist(ahead) < this.leaderSightRadius || this.pos.dist(leader.pos) < this.leaderSightRadius) {
      force.add(this.evade(leader).mult(2));
    }

    force.add(this.separate(followers).mult(this.separationWeight));
    return force;
  }

  // interpose : se placer au milieu des positions futures de deux véhicules
  interpose(vehicleA, vehicleB) {
    let middle = p5.Vector.add(vehicleA.pos, vehicleB.pos).mult(0.5);
    let time = this.pos.dist(middle) / this.maxSpeed;
    let futureA = p5.Vector.add(vehicleA.pos, p5.Vector.mult(vehicleA.vel, time));
    let futureB = p5.Vector.add(vehicleB.pos, p5.Vector.mult(vehicleB.vel, time));
    return this.arrive(p5.Vector.add(futureA, futureB).mult(0.5));
  }

  // hide : se cacher derrière l'obstacle le plus proche, à l'opposé du
  // poursuivant ; sans obstacle, on s'évade
  hide(pursuer, obstacles) {
    let bestDistance = Infinity;
    let bestSpot = null;

    obstacles.forEach((obstacle) => {
      let away = p5.Vector.sub(obstacle.pos, pursuer.pos);
      away.setMag(obstacle.r + this.r + 10);
      let spot = p5.Vector.add(obstacle.pos, away);
      let distance = this.pos.dist(spot);

      if (distance < bestDistance) {
        bestDistance = distance;
        bestSpot = spot;
      }
    });

    if (bestSpot === null) {
      return this.evade(pursuer);
    }

    return this.arrive(bestSpot);
  }

  // Formule commune : force = vitesse désirée - vitesse actuelle, limitée
  // à maxForce (desired doit déjà avoir la norme voulue)
  steerTowards(desired) {
    let force = p5.Vector.sub(desired, this.vel);
    force.limit(this.maxForce);
    return force;
  }

  // ===================================================================
  // COUCHE 3 — LOCOMOTION
  // ===================================================================

  applyForce(force) {
    this.acc.add(force);
  }

  // Intégration d'Euler : v = tronque(v + a, maxSpeed) ; p = p + v
  update() {
    this.vel.add(this.acc);
    this.vel.limit(this.maxSpeed);
    this.pos.add(this.vel);
    this.acc.set(0, 0);
    this.recordTrail();
  }

  recordTrail() {
    if (this.trailLength <= 0) {
      this.trail = [];
      return;
    }

    this.trail.push(this.pos.copy());

    if (this.trail.length > this.trailLength) {
      this.trail.splice(0, this.trail.length - this.trailLength);
    }
  }

  // ===================================================================
  // UTILITAIRES
  // ===================================================================

  static smallestPositive(t1, t2) {
    let candidates = [t1, t2].filter((t) => t > 0);

    if (candidates.length === 0) {
      return -1;
    }

    return min(candidates);
  }

  // Point le plus proche de p sur le segment [a, b]
  static closestPointOnSegment(p, a, b) {
    let ab = p5.Vector.sub(b, a);
    let lengthSq = ab.magSq();

    if (lengthSq === 0) {
      return a.copy();
    }

    let t = constrain(p5.Vector.sub(p, a).dot(ab) / lengthSq, 0, 1);
    return p5.Vector.add(a, ab.mult(t));
  }

  // Angle (radians) entre notre vitesse et la direction vers `point`
  headingAngleTo(point) {
    if (this.vel.magSq() === 0) {
      return PI;
    }

    return abs(this.vel.angleBetween(p5.Vector.sub(point, this.pos)));
  }

  // Monde torique : sortir d'un côté fait réapparaître de l'autre
  edges() {
    if (this.pos.x > width + this.r) {
      this.pos.x = -this.r;
    } else if (this.pos.x < -this.r) {
      this.pos.x = width + this.r;
    }

    if (this.pos.y > height + this.r) {
      this.pos.y = -this.r;
    } else if (this.pos.y < -this.r) {
      this.pos.y = height + this.r;
    }
  }

  // ===================================================================
  // AFFICHAGE (à redéfinir dans les sous-classes pour changer le look)
  // ===================================================================

  show() {
    this.drawTrail();

    push();
    translate(this.pos.x, this.pos.y);
    rotate(this.vel.heading());
    fill(this.color);
    stroke(0);
    triangle(-this.r, -this.r / 2, -this.r, this.r / 2, this.r, 0);
    pop();

    if (Vehicle.debug === true) {
      this.drawVector(this.pos, p5.Vector.mult(this.vel, 10), 'red');
    }
  }

  drawTrail(trailColor = this.color) {
    if (this.trail.length < 2) {
      return;
    }

    let base = color(trailColor);

    push();
    noFill();
    strokeWeight(2);

    for (let i = 1; i < this.trail.length; i += 1) {
      let a = this.trail[i - 1];
      let b = this.trail[i];

      // pas de trait à travers l'écran quand on reboucle sur un bord
      if (a.dist(b) < 100) {
        base.setAlpha(map(i, 0, this.trail.length, 0, 160));
        stroke(base);
        line(a.x, a.y, b.x, b.y);
      }
    }

    pop();
  }

  // Debug de avoid : ahead (jaune), ahead2 (violet), points testés et
  // zone d'évitement (rouge si danger)
  drawAvoidDebug(ahead, ahead2, points, danger) {
    this.drawVector(this.pos, ahead, 'yellow');
    this.drawVector(this.pos, ahead2, 'purple');

    push();
    strokeCap(ROUND);
    strokeWeight(this.avoidZoneWidth * 2);

    if (danger === true) {
      stroke(255, 60, 60, 50);
    } else {
      stroke(255, 255, 255, 30);
    }

    line(this.pos.x, this.pos.y, points[0].x, points[0].y);
    pop();

    this.drawPoint(points[0], 'red', 8);
    this.drawPoint(points[1], 'lightblue', 8);
  }

  drawVector(origin, vector, vectorColor = 'red') {
    if (vector.magSq() === 0) {
      return;
    }

    push();
    stroke(vectorColor);
    strokeWeight(2);
    fill(vectorColor);
    translate(origin.x, origin.y);
    line(0, 0, vector.x, vector.y);
    rotate(vector.heading());
    translate(vector.mag() - 6, 0);
    triangle(0, 3, 0, -3, 6, 0);
    pop();
  }

  drawPoint(point, pointColor = 'green', size = 8) {
    push();
    noStroke();
    fill(pointColor);
    circle(point.x, point.y, size);
    pop();
  }
}

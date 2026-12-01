// Tests de vehicle.js et obstacle.js (sans navigateur).
// Lancer depuis le dossier lueur : node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Mini p5.Vector : seulement ce dont common/vehicle.js a besoin
class Vector {
  constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  set(x, y) { this.x = x; this.y = y; return this; }
  copy() { return new Vector(this.x, this.y); }
  add(v) { this.x += v.x; this.y += v.y; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; return this; }
  mult(n) { this.x *= n; this.y *= n; return this; }
  div(n) { this.x /= n; this.y /= n; return this; }
  mag() { return Math.hypot(this.x, this.y); }
  magSq() { return (this.x * this.x) + (this.y * this.y); }
  normalize() { const m = this.mag(); return m > 0 ? this.div(m) : this; }
  setMag(n) { return this.normalize().mult(n); }
  limit(n) { return this.mag() > n ? this.setMag(n) : this; }
  heading() { return Math.atan2(this.y, this.x); }
  rotate(a) { const c = Math.cos(a); const s = Math.sin(a); return this.set((this.x * c) - (this.y * s), (this.x * s) + (this.y * c)); }
  dot(v) { return (this.x * v.x) + (this.y * v.y); }
  dist(v) { return Math.hypot(this.x - v.x, this.y - v.y); }
  angleBetween(v) { return Math.atan2((this.x * v.y) - (this.y * v.x), this.dot(v)); }
  static add(a, b) { return a.copy().add(b); }
  static sub(a, b) { return a.copy().sub(b); }
  static mult(a, n) { return a.copy().mult(n); }
  static fromAngle(a) { return new Vector(Math.cos(a), Math.sin(a)); }
  static random2D() { return Vector.fromAngle(0.7); }
}

function load() {
  const scope = vm.createContext({
    p5: { Vector },
    createVector: (x, y) => new Vector(x, y),
    random: (a = 1, b) => (b === undefined ? a / 2 : (a + b) / 2),
    map: (v, a, b, c, d) => c + (((v - a) / (b - a)) * (d - c)),
    constrain: (v, a, b) => Math.max(a, Math.min(b, v)),
    min: (...args) => Math.min(...args.flat()),
    max: (...args) => Math.max(...args.flat()),
    abs: Math.abs, sqrt: Math.sqrt, cos: Math.cos, sin: Math.sin,
    noise: () => 0.5,
    PI: Math.PI, TWO_PI: Math.PI * 2, HALF_PI: Math.PI / 2,
    width: 1000, height: 800, deltaTime: 16,
  });

  for (const file of ['vehicle.js', 'obstacle.js']) {
    vm.runInContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), scope);
  }

  return { scope, ...vm.runInContext('({ Vehicle, Obstacle })', scope) };
}

const EPS = 1e-9;

test('tous les comportements renvoient une force limitée à maxForce', () => {
  const { Vehicle, Obstacle } = load();
  const v = new Vehicle(100, 100);
  v.vel.set(3, 1);
  const other = new Vehicle(130, 110);
  other.vel.set(-2, 0);
  const third = new Vehicle(90, 140);
  const obstacles = [new Obstacle(200, 120, 40)];
  const target = new Vector(500, 300);
  const path = { points: [new Vector(0, 400), new Vector(1000, 400)], radius: 20 };

  const forces = {
    seek: v.seek(target),
    flee: v.flee(target),
    arrive: v.arrive(target),
    pursue: v.pursue(other),
    pursuePerfect: v.pursuePerfect(other),
    evade: v.evade(other),
    offsetPursuit: v.offsetPursuit(other, new Vector(-30, 20)),
    wander: v.wander(),
    wanderPerlin: v.wanderPerlin(),
    randomWalk: v.randomWalk(),
    avoid: v.avoid(obstacles),
    avoidTube: v.avoidTube(obstacles),
    avoidCollisions: v.avoidCollisions([v, other, third]),
    separate: v.separate([v, other, third]),
    align: v.align([v, other, third]),
    cohesion: v.cohesion([v, other, third]),
    repel: v.repel([v, other, third], 30),
    boundaries: v.boundaries(0, 0, 1000, 800, 150),
    followPath: v.followPath(path),
    interpose: v.interpose(other, third),
    hide: v.hide(other, obstacles),
    matchVelocity: v.matchVelocity(new Vector(0, 0)),
  };

  for (const [name, force] of Object.entries(forces)) {
    assert.ok(force instanceof Vector, `${name} doit renvoyer un vecteur`);
    assert.ok(Number.isFinite(force.x) && Number.isFinite(force.y), `${name} : pas de NaN`);
    assert.ok(force.mag() <= v.maxForce + EPS, `${name} : ${force.mag()} > maxForce`);
  }
});

test('seek va vers la cible, flee s\'en éloigne, arrive s\'arrête dessus', () => {
  const { Vehicle } = load();
  const v = new Vehicle(0, 0);
  assert.ok(v.seek(new Vector(100, 0)).x > 0);
  assert.ok(v.flee(new Vector(100, 0)).x < 0);
  assert.equal(v.flee(new Vector(100, 0), 50).mag(), 0, 'hors distance de panique : pas de fuite');
  assert.equal(v.arrive(new Vector(0, 0)).mag(), 0, 'sur la cible et à l\'arrêt : force nulle');
});

test('interceptPoint : missile et cible arrivent au même instant ; null si la cible est trop rapide', () => {
  const { Vehicle } = load();
  const hunter = new Vehicle(0, 0);
  hunter.maxSpeed = 10;
  const prey = new Vehicle(100, 0);
  prey.vel.set(0, 5);
  const point = hunter.interceptPoint(prey);
  assert.ok(Math.abs((point.mag() / 10) - (point.y / 5)) < 1e-6);
  prey.vel.set(20, 0);
  assert.equal(hunter.interceptPoint(prey), null);
});

test('avoid (algorithme du cours) : écarte d\'un obstacle devant, ignore un obstacle derrière', () => {
  const { Vehicle, Obstacle } = load();
  const v = new Vehicle(100, 300);
  v.vel.set(4, 0);
  v.maxForce = 1;

  // Obstacle devant, légèrement au-dessus : la force doit pousser vers le bas (y > 0)
  const ahead = v.avoid([new Obstacle(200, 290, 30)]);
  assert.ok(ahead.mag() > 0);
  assert.ok(ahead.y > 0, 'on s\'écarte du côté opposé à l\'obstacle');

  // Obstacle loin derrière : aucune force
  assert.equal(v.avoid([new Obstacle(-400, 300, 30)]).mag(), 0);

  // Pas d'obstacle : aucune force ; le véhicule s'ignore lui-même
  assert.equal(v.avoid([]).mag(), 0);
  assert.equal(v.avoid([v]).mag(), 0);
});

test('les autres véhicules peuvent servir d\'obstacles à avoid', () => {
  const { Vehicle } = load();
  const v = new Vehicle(100, 300);
  v.vel.set(4, 0);
  const blocker = new Vehicle(160, 305);
  assert.ok(v.avoid([v, blocker]).mag() > 0);
});

test('separate repousse loin du voisin (corrige l\'enseignant : maxSpeed, vel, maxForce)', () => {
  const { Vehicle } = load();
  const v = new Vehicle(100, 100);
  const neighbor = new Vehicle(110, 100);
  const force = v.separate([v, neighbor]);
  assert.ok(force.x < 0);
});

test('boundaries renvoie une FORCE vers l\'intérieur (corrige l\'enseignant)', () => {
  const { Vehicle } = load();
  const v = new Vehicle(10, 400);
  v.vel.set(-3, 0);
  const force = v.boundaries(0, 0, 1000, 800, 50);
  assert.ok(force.x > 0);
  assert.ok(force.mag() <= v.maxForce + EPS);
});

test('update intègre la force et limite la vitesse ; un Obstacle fixe ne bouge pas', () => {
  const { Vehicle, Obstacle } = load();
  const v = new Vehicle(0, 0);
  v.applyForce(new Vector(100, 0));
  v.update();
  assert.ok(Math.abs(v.vel.mag() - v.maxSpeed) < EPS);
  assert.equal(v.acc.mag(), 0);

  const o = new Obstacle(50, 50, 20);
  assert.ok(o instanceof Vehicle);
  o.applyBehaviors();
  o.update();
  assert.equal(o.pos.x, 50);
  assert.equal(o.pos.y, 50);
});

test("repel : s'écarte des objets proches, ignore les lointains et soi-même", () => {
  const { Vehicle, Obstacle } = load();
  const v = new Vehicle(100, 100);
  const post = new Obstacle(130, 100, 6);
  const force = v.repel([v, post], 20);
  assert.ok(force.x < 0, "repoussé à l'opposé du piquet");
  assert.ok(force.mag() <= v.maxForce + EPS);
  assert.equal(v.repel([new Obstacle(400, 100, 6)], 20).mag(), 0, 'trop loin : rien');
  assert.equal(v.repel([v], 20).mag(), 0, "s'ignore soi-même");
});

test("separate / align / cohesion en distances au carré : mêmes sens qu'avant", () => {
  const { Vehicle } = load();
  const v = new Vehicle(100, 100);
  const a = new Vehicle(120, 100);
  a.vel.set(0, 3);
  const far = new Vehicle(900, 700);
  far.vel.set(-3, 0);
  assert.ok(v.separate([v, a, far]).x < 0, "séparation : s'éloigne du voisin proche");
  assert.ok(v.align([v, a, far]).y > 0, 'alignement : seul le voisin proche compte');
  assert.ok(v.cohesion([v, a, far]).x > 0, 'cohésion : vers le voisin proche, pas le lointain');
});

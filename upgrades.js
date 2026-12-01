// Pouvoirs à choisir entre les vagues (données, pas de classe). Après
// chaque vague, 3 cartes sont tirées au hasard parmi celles qui ne sont pas
// au niveau maximum ; le joueur en garde une pour le reste de la partie.
// Pendant ce temps, les ombres évoluent CONTRE ses nouveaux pouvoirs.
const UPGRADES = [
  { key: 'flash', name: 'Flash élargi', desc: 'Rayon du flash +25 %', icon: '◎', max: 4 },
  { key: 'cooldown', name: 'Recharge rapide', desc: 'Flash prêt 20 % plus vite', icon: '↻', max: 4 },
  { key: 'speed', name: 'Pas léger', desc: 'Vitesse +10 %', icon: '»', max: 4 },
  { key: 'heart', name: 'Cœur de cristal', desc: '+1 vie (5 au maximum)', icon: '♥', max: 99 },
  { key: 'magnet', name: 'Aimant', desc: 'Les cristaux viennent à vous (seek)', icon: '✧', max: 3 },
  { key: 'shield', name: 'Bouclier de lumière', desc: 'Absorbe le premier coup de chaque vague', icon: '⬡', max: 1 },
  { key: 'decoy', name: 'Leurre', desc: 'Touche E ou clic droit : une fausse lanterne attire les ombres', icon: '✦', max: 3 },
  { key: 'nova', name: 'Onde de choc', desc: 'Le flash repousse violemment les ombres', icon: '✺', max: 1 },
];

# LUEUR — ils apprennent

Projet final « IA réactives », Master 2 IA2 (2026-2027).

LUEUR est un jeu p5.js où les ennemis se déplacent uniquement grâce aux **steering behaviors** et apprennent à me chasser grâce à un **algorithme génétique**.

## Concept

Dans un univers sombre, je dois récupérer des cristaux, esquiver les ombres et les éblouir avec mon flash.

Chaque ombre possède un réseau de neurones (14 capteurs → 10 neurones → 7 sorties) qui ajuste les poids de ses comportements : `pursue`, `seek`, `arrive`, `separate`, `wander`, `flee` et sa vitesse.

À chaque fin de vague, les meilleures ombres évoluent grâce à la sélection, l'élitisme, le croisement et la mutation. Elles apprennent ainsi à s'adapter à ma façon de jouer, et leurs générations sont sauvegardées dans le navigateur.

Autres comportements utilisés : `align`, `cohesion`, `followLeader`, `evade`, `avoid`, `boundaries` et `matchVelocity`.

## À découvrir

- **Jouer quelques vagues** pour observer l'évolution des ombres.
- **D** : visualiser les vecteurs et les poids des comportements, ainsi que le réseau de neurones en direct.
- **T** : accélérer l'entraînement et observer l'évolution des générations, notamment la part de `pursue` qui augmente au fil des générations.
- **Vague 5** : affronter la Reine des ombres, avec ses charges, ondes d'obscurité et larves.

## Difficultés rencontrées

- **L'apprentissage** : mes ombres avaient appris à rester à distance à cause d'un bot trop doué en esquive. J'ai revu le bot et la fitness pour favoriser le contact et l'encerclement, puis relancé l'entraînement.
- **Les contraintes du cours** : vérifier que tous les éléments animés utilisent `Vehicle`, que chaque classe est dans son fichier et que les déplacements passent par des forces, sans modification directe de la position ou de la vitesse.
- **Le gameplay** : les trois héros se ressemblaient trop. J'ai ajouté un pouvoir propre à chacun : flash répété pour Lueur, ruée pour Vive et feu au sol pour Braise.
- **Le rendu** : vue 2.5D, éclairage dynamique et WebGL, avec pas mal d'essais sur le bloom, la caméra et l'interface.

Les versions intermédiaires sont dans [`docs/traces/`](docs/traces/).

## Lancer en local

- Live Server sur `index.html` ou `npx serve .`
- Tests : `node --test tests/*.test.mjs`

## Contrôles

| Touche | Action |
|---|---|
| Souris | Diriger le personnage |
| Clic / Espace | Flash |
| Maj | Bond (Vive) |
| E / clic droit | Leurre (si le pouvoir est choisi) |
| 1 / 2 / 3 | Choisir un pouvoir |
| D | Debug |
| T | Entraînement accéléré |
| L | Laboratoire |
| M | Son |
| Échap / P | Pause |

L'écran de préparation permet de choisir le héros, la difficulté, le monde et la caméra.

## Assistant IA

Claude Opus 5.5 (Claude Code, VS Code)

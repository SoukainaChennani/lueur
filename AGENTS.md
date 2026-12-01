# AGENTS.md — règles pour les assistants IA (Claude Code, Codex, Copilot…)

Jeu p5.js (mode global, sans bundler), projet final du cours « IA réactives ». À lire avant toute modification : `SPECIFICATION.md` et `HANDOFF.md`. Ce sont les règles du prof (`../version-prof/ARCHITECTURE.md`, en lecture seule).

## Règles non négociables

1. **Une classe maximum par fichier**, nommée comme la classe en camelCase. Aucune classe dans `sketch.js`.
2. **Tout élément affiché et animé (ou mobile) est un `Vehicle`** ou une sous-classe, et bouge par steering behaviors : forces → `applyForce()` → `update()`. Les éléments fixes (rochers) sont des `Vehicle` avec `maxSpeed = 0`.
3. Un comportement **renvoie une force** limitée à `maxForce` et ne modifie jamais `pos`/`vel`. `applyBehaviors()` combine les forces.
4. Les aides visuelles s'affichent seulement si `Vehicle.debug` (touche D).
5. Bonnes pratiques p5 :
   - `push`/`pop` dans `show()` ;
   - distances au carré dans les boucles ;
   - pré-rendu dans `setup()` ;
   - éléments DOM gardés en mémoire ;
   - aucun `console.log`.
6. Seules les techniques du cours sont permises : catalogue de Reynolds, algorithme génétique du TP 9.
7. **Le README** reste court ; il est validé par l'étudiant avant d'être écrit.
8. Mettre à jour `HANDOFF.md` après chaque opération. Ne pas committer sans demande.
9. Après toute modification : `node --test tests/*.test.mjs`.

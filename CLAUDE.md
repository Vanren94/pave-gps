# Consignes pour Claude Code

Projet : « Pavé », GPS web de Saint-Maur-des-Fossés dessiné en cubes. Lire `README.md` d'abord. Répondre en français.

## Règles du projet

1. **Vie privée.** Aucun nom, prénom ni adresse mail, ni dans le code, ni dans les pages, ni dans les commits. Avant un commit, vérifier `git config user.name` (attendu : `Vanren94`) et `git config user.email` (attendu : l'adresse `noreply.github.com` du compte). Ne rien publier sans accord.
2. **Données libres seulement**, citées dans `site/js/sources.js` et `LICENCES.md` avec leur licence et leur date. La ligne « © IGN, OpenStreetMap » reste visible dans toutes les vues, et les données préparées restent sous ODbL.
3. **Aucune référence à un jeu existant** : pas de nom, de logo, de texture ni de personnage. Le style est un village en cubes original.
4. **Palette minérale et claire** (`site/js/palette.js` pour les cubes, table `T` de `site/js/style.js` pour la carte, de jour et de nuit) : sable, pierre, gris, un peu de noir. Le bleu émail `#1F55D6` est la seule couleur vive, réservée à l'itinéraire, à la destination et aux actions.
5. **Ne rien inventer sur la carte** : un détail qui n'est pas dans les données n'est pas affiché comme un fait. Une limitation de vitesse, un feu ou un horaire absent des données reste absent de l'écran.
6. **Textes courts, en français simple**, sans majuscules décoratives ni jargon.
7. **Droit français.** Aucune donnée ni alerte sur les radars ou les contrôles. Aucun nom de praticien (règle `anonyme` de `outils/05_lieux.py`). Pas de croix pour la santé : mortier, H et cœur. Le CO₂ et la zone à faibles émissions restent affichés dans le choix du trajet, les mentions légales restent accessibles partout.

## Architecture

- Modules ES natifs, sans outil de construction pour développer. `outils/09_assembler.mjs` fabrique `Pave-GPS.html` (fichier unique).
- Repère local en mètres, x vers l'est, y vers le nord (`site/js/geo.js`).
- `itineraire.js`, `guidage.js`, `recherche.js` et `batir.js` ne touchent pas à la page : ils se testent dans Node.
- `cubes.js` ajoute les couches WebGL à MapLibre : sol et ombres, cubes, véhicule. Les bâtiments, arbres, lampadaires, feux et ponts d'un carreau de 400 m sont fabriqués à la demande (`batir.js`).
- `app.js` tient les vues : explorer, fiche, choix du départ, trajet, guidage, arrivée. Le départ est la vraie position ou un lieu choisi, jamais un point inventé.
- Consignes (`instructions` dans `itineraire.js`) : une décision par carrefour, puis fusion des décisions trop rapprochées, puis angle mesuré sur le tracé. Le panneau, la voix et la flèche au sol lisent le même objet.
- Noms de rue : couche `nomrue`, une ligne propre par rue, préparée par `outils/06_couches.py`. Ils passent avant les commerces. Sur le trajet, les noms viennent de la source `plaques`.
- Bâtiment d'une adresse : calculé d'avance à partir des parcelles (`outils/11_adresses.py`), lu par `Recherche.batiment(k)`. Un clic sur une maison fait le chemin inverse.
- `donnees.js` lit les fichiers `.bin`, ou les mêmes octets inclus dans la page (`Pave-GPS.html`), ou un tableau JSON en base64 si la page porte `<meta name="donnees" content="json">` (pour un hébergement qui ne sert pas les `.bin`).
- MapLibre n'évalue `layout` et `filter` qu'aux zooms entiers : pour un seuil fin, utiliser `minzoom`.
- Un `jumpTo` à chaque image annule les gestes : pendant le guidage, un appui suspend le suivi (`N.tenu`).
- Une ligne de code ne doit jamais contenir `//` avant la fin des instructions.

## Avant de dire que c'est fini

- `npm test` passe en entier.
- Regarder de vraies captures : `python tests/scene.py '{"etapes":[["photo","essai"]]}'` (demande Python, Playwright et Chrome), sur ordinateur (1280 × 800) et téléphone (390 × 844).
- Lancer `node outils/09_assembler.mjs` : la commande refait `Pave-GPS.html` et met à jour la liste des fichiers et la version dans `site/sw.js`.

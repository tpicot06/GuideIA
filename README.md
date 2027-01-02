# GuideIA

Guide touristique de poche sur une carte : mode libre ou circuit, à pied ou en voiture, partout en France et au-delà (selon la couverture de Wikipédia en français).

- Application web statique, sans serveur ni étape de construction. Ouvrir `index.html` via HTTPS (ou `localhost`).
- Lieux : Wikipédia. Carte : OpenStreetMap. Itinéraires : routing.openstreetmap.de. Récits : API Claude, avec la clé saisie dans les réglages.
- La clé, les traces et les photos restent dans le navigateur. Ne jamais mettre de clé dans ce dépôt.
- `lib.js` : calculs, testés par `node tests.mjs`. `app.js` : interface. `sw.js` : cache hors ligne.
- `rando.js` : mode Rando (circuit GPX exporté d'AllTrails, place sur le sentier, date et position des photos). Sommets, lacs et refuges : overpass-api.de.
- `vendor/` : Leaflet 1.9.4 et `@anthropic-ai/sdk` 1.25.0 (regroupé par esbuild, format ESM), `mp4-muxer` 5.2.2, police Patrick Hand, `aac.worker.js` tiré de `@mediabunny/aac-encoder` 1.66.8 (MPL-2.0, contient FFmpeg sous LGPL 2.1 ; sources : github.com/Vanilagy/mediabunny).
- `backup.js` : sauvegarde et reprise des visites dans un seul fichier (sans la clé Claude).
- `film.js` : dessin du film souvenir. `video.js` : bande-son et encodage, sur le téléphone.
- `musique/aventure.mp3` : « Adventure - Adventure Music » de gr0za, https://pixabay.com/music/orchestral-adventure-adventure-music-596441/, sous Pixabay Content License (à ne pas redistribuer seul).

Adresse : https://tpicot06.github.io/GuideIA/. Toute modification de la branche `main` met le site à jour.

## GuideIA Pro (`pro/`)

Version d'essai pour un chauffeur d'autocar, à l'adresse `…/GuideIA/pro/`. On prépare un trajet (étapes, endroits, récits écrits par Claude à partir de plusieurs sources, puis relus), on l'envoie au chauffeur par un lien ou un fichier, et les récits partent seuls au bon endroit de la route, avec la voix du téléphone.

- Le chauffeur n'a pas besoin de clé Claude. Elle sert seulement à préparer les récits.
- Aucune destination n'est imposée. `pro/trajets/alpilles.json` est un exemple, ouvert aussi par `pro/#trajet=alpilles`.
- « Essayer sans rouler » joue le trajet sur place, pour relire ou faire une démonstration.
- Si le car quitte le tracé, chaque récit part au plus près de son lieu, dans l'ordre du trajet, entre 4 et 12 km selon sa durée.
- Le début d'une région ou d'un parc naturel vient de `pro/limites.json` (données OpenStreetMap et Overture Maps, licence ODbL, Europe de l'Ouest, fabriqué par `pro/outils/limites.py`). Une région sans limite officielle démarre à un lieu choisi par Claude. Le départ se déplace du doigt sur la carte.
- La page doit rester à l'écran pendant la route. Après la première ouverture, un trajet déjà calculé fonctionne sans réseau.
- Style « Route du soir » : toujours sombre. En route, le rond montre la carte qui se rapproche avant chaque récit, et son anneau se remplit pendant la lecture. Police Red Hat Display (licence OFL).
- Fichiers : `pro.js` (écrans), `trajet.js` (fonctions pures, testées par `node pro/tests.mjs`), `sw.js` (cache séparé de celui de GuideIA).

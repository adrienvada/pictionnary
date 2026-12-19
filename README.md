# Pictionary des fêtes

Jeu de Pictionary familial (FR / EN / AR) : plateau 3D sur l'écran principal, téléphones en manettes, dessins sur papier.

En ligne : https://adrienvada.fr/pictionnary/

## Jouer

1. Sur la télé ou l'ordinateur : ouvrir la page, **Ouvrir le plateau**, régler équipes et chrono, **Lancer la partie**.
2. Bouton **QR** : chaque joueur scanne avec son téléphone (aucun compte), entre son prénom et choisit son équipe.
3. Sans téléphone, tout se joue sur l'écran principal : le dessinateur maintient la carte pour voir le mot.

## Fichiers

- `index.html` : le jeu complet (Three.js, qrcode-generator et PeerJS 1.5.5 chargés depuis cdnjs).
- `words.json` : les mots, `{"O": [["français", "english", "عربي"], …], "N": …, "A": …, "P": …, "D": …}`
  (Objets, Nature, Actions, Personnes, Difficile). Si le fichier ne se charge pas, la liste intégrée à `index.html` sert de repli.
  Les mots modifiés dans le jeu restent sur l'appareil ; **Mots → Exporter** télécharge un `words.json` à recommiter ici.

## Réseau

L'écran principal ouvre un pair PeerJS `adrienvada-pict-<code>` sur le serveur public `0.peerjs.com` ;
les téléphones s'y connectent en WebRTC (data channel). L'écran principal reste la seule autorité et renvoie l'état complet à chaque changement.

Test local : `python3 -m http.server` à la racine, puis http://localhost:8000/ (le QR code pointe alors vers l'adresse locale).

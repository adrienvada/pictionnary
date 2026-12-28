# Pictionary des fêtes

Jeu de Pictionary familial (FR / EN / AR / RU) : plateau 3D sur un écran central, un téléphone par équipe, dessins sur papier.

En ligne : https://adrienvada.fr/pictionnary/

## Jouer

1. **Écran central** (télé, ordinateur, tablette ou téléphone posé à l'horizontale au milieu de la table) : ouvrir la page,
   **Créer une partie**, régler les équipes et leurs joueurs, le chrono et la fréquence des cases défi (1 case sur 2 ou sur 3).
   Il affiche le plateau 3D, le dé, le chrono et les équipes, jamais le mot. Bouton ⛶ pour le plein écran.
2. **Un téléphone par équipe** : scanner le QR code (aucun compte), choisir l'équipe et saisir les prénoms de ses joueurs.
3. **Lancer la partie**. L'application désigne le dessinateur, à tour de rôle dans chaque équipe. Le mot n'apparaît
   sur le téléphone de l'équipe que tant que le dessinateur maintient la carte.
4. Option : un autre appareil peut choisir **Afficher le plateau ici** après le scan, pour un second écran sans jouer.
5. Sans téléphone, tout se joue sur l'écran central : le dessinateur maintient la carte pour voir le mot.

## Fichiers

- `index.html` : le jeu complet (Three.js, qrcode-generator, PeerJS 1.5.5 et MQTT.js 5.18.1 chargés depuis cdnjs).
- `words.json` : les mots, `{"O": [["français", "english", "عربي", "русский"], …], "N": …, "A": …, "P": …, "D": …}`
  (Objets, Nature, Actions, Personnes, Difficile). Si le fichier ne se charge pas, la liste intégrée à `index.html` sert de repli.
  Les mots modifiés dans le jeu restent sur l'appareil ; **Mots → Exporter** télécharge un `words.json` à recommiter ici.

## Réseau

Plusieurs voies en parallèle, l'écran central restant la seule autorité (état complet à chaque changement, numéroté) :
- PeerJS `adrienvada-pict-<code>` (serveur public `0.peerjs.com`), liaison directe WebRTC ;
- relais MQTT sur WebSocket (brokers publics HiveMQ `:8884` et EMQX `:8084`), pour les réseaux où WebRTC ne passe pas ;
- Supabase Realtime (projet du site adrienvada.fr, canal `pict-<code>`) : relais par le port HTTPS habituel. Activé par
  défaut (`SB_ON` dans `index.html`) ; `?sb=0` le coupe.

**Prendre le relais.** Si l'écran central s'éteint (batterie…), les téléphones et les écrans « plateau seul » affichent
au bout d'environ 15 s le bouton **🛟 Prendre le relais** : l'appareil qui appuie devient l'écran central, avec le même
code, et la partie reprend là où elle en était (un chrono interrompu passe à « Temps écoulé », on juge le mot).
Si l'ancien écran revient, il s'efface tout seul et affiche le plateau.

Options de test : `?relay=ws://…,ws://…` (autres brokers), `?p2p=0` (relais seul), `?sb=0` (sans Supabase),
`?sb=ws://…` (autre serveur Realtime, pour les tests).

Test local : `python3 -m http.server` à la racine, puis http://localhost:8000/ (le QR code pointe alors vers l'adresse locale).

## Mots

`words.json` : 200 mots par catégorie, plutôt difficiles (français | anglais | arabe | russe). Quand un mot a plusieurs sens dans une langue, le sens attendu est précisé entre parenthèses dans cette langue, par exemple « souris (animal) » ou « мир (без войны) ». Le compteur ignore ces parenthèses. L’arabe est du palestinien courant (pas de l’arabe littéraire) ; les actions y sont au présent (« يطبخ »). Le mot à deviner doit être aussi simple et aussi court dans les quatre langues : si une langue n’a pas de mot courant, on change de mot plutôt que de l’expliquer. L’écran central compte combien de fois chaque mot est tiré (sur l’appareil) et tire toujours d’abord les moins utilisés : un mot ne revient qu’une fois tous les autres de sa catégorie sortis. Si la table `pict_mots` existe dans le projet Supabase (script [`supabase/pict_mots.sql`](supabase/pict_mots.sql), à coller une fois dans le SQL Editor), ce compteur est partagé entre tous les appareils et toutes les parties. La page [`mots.html`](https://adrienvada.fr/pictionnary/mots.html)
liste tous les mots avec une case à cocher pour repérer ceux qui sont trop simples à dessiner, puis copie la liste.

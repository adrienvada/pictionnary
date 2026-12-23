# Serveur de partie sur Cloudflare

Un Worker et un Durable Object par code de partie. Le jeu tourne toujours dans l'écran central ; ce serveur :

- **relaie** les messages entre l'écran central et les appareils, par le port HTTPS habituel (passe sur les réseaux
  qui bloquent WebRTC et les ports 8084/8884 des relais MQTT) ;
- **garde le dernier état** de chaque partie : un appareil qui se connecte le reçoit tout de suite, et un appareil qui
  prend le relais, ou l'écran central qui revient, repart de l'état le plus récent.

Coût : l'offre gratuite de Cloudflare Workers suffit largement (une soirée de jeu utilise quelques milliers de
requêtes sur 100 000 par jour). En cas de dépassement, le serveur refuse les messages, sans facturation, et le jeu
continue par PeerJS et MQTT.

## Déployer (une fois)

Depuis ce dossier, sur un ordinateur avec Node.js :

```sh
npx wrangler login      # ouvre le navigateur : connexion au compte Cloudflare
npx wrangler deploy     # affiche l'adresse, par ex. https://pictionnary-relay.<sous-domaine>.workers.dev
```

Puis, dans `index.html`, mettre cette adresse dans `CF_URL` (ligne `const CF_URL=…`) et publier.

## Tester en local

```sh
npx wrangler dev --port 8787
```

puis ouvrir la page avec `?cf=http://127.0.0.1:8787` (avec `&p2p=0&relay=ws://127.0.0.1:1` pour n'utiliser que ce serveur).

## Protocole

- `GET /room/<code>?sub=h,p` : WebSocket. Messages `{"t":"/h"|"/p","d":{…}}`, renvoyés aux autres abonnés du canal
  (`/h` : écran central → appareils ; `/p` : appareils → écran central). Un abonné à `/h` reçoit d'abord le dernier état.
- `GET /room/<code>/state` : `{s, at, now}`, dernier état et heure du dernier message de l'écran central.

Seules les pages servies depuis adrienvada.fr (ou en local) sont acceptées.

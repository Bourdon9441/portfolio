# Portfolio — Paul le Bourdon

Site portfolio personnel avec :

- **Site public** : présentation de Paul, ses passions, compétences, projets, matériel, outils et ambitions, avec un **design « Nothing OS »** (fond noir, typographie point-matrice Doto, accent rouge).
- **Comptes utilisateurs** : n'importe qui peut créer un compte sur `/login`. Un compte visiteur peut uniquement **écrire des messages à Paul** et **partager des fichiers avec lui** (15 Mo max par fichier).
- **Espace admin** : page séparée sur `/admin` (compte `paul`), avec 6 onglets :
  - **Contenu** : modifier hyper simplement **tous les textes du site** (accueil, qui suis-je, passions, compétences, projets, matériel, outils, ambitions, conclusion, pied de page) — chaque section est un petit formulaire, on enregistre et le site est à jour ;
  - **Projets** : ajouter / modifier / réordonner / supprimer les projets du site public, avec pour chaque projet une **image** (5 Mo max, affichée sur le site) et un **dossier de fichiers** privés (15 Mo max par fichier, téléchargeables depuis l'admin) ;
  - **Comptes** : voir et supprimer les comptes visiteurs (leurs messages et fichiers sont supprimés avec) ;
  - **Messages** : tous les fils de discussion, avec réponse directe à chaque visiteur ;
  - **Fichiers** : tous les fichiers partagés, téléchargeables et supprimables ;
  - **Réglages** : changement du mot de passe admin.
- **Deux hébergements possibles** : Cloudflare Workers (gratuit, sans serveur) ou Raspberry Pi 4 avec Docker.

## Option A — Héberger sur Cloudflare Workers (recommandé, gratuit)

1. Créez un compte gratuit sur https://dash.cloudflare.com/ (si ce n'est pas déjà fait).
2. Dans le tableau de bord : **Workers & Pages → Create → Workers → Connect to Git**, puis sélectionnez le dépôt GitHub du portfolio (commande de déploiement : `npx wrangler deploy`).
3. Créez le stockage : **Workers & Pages → KV → Create namespace**, nommez-le `portfolio`, puis copiez son ID.
4. Dans `wrangler.toml` (modifiable directement sur GitHub), collez l'ID dans `[[kv_namespaces]]`, puis validez : le déploiement se relance automatiquement.
5. C'est tout — les fichiers statiques (`public/`) sont déjà déclarés dans `wrangler.toml` via le binding `ASSETS`.

Le site est en ligne sur `https://portfolio.<votre-sous-domaine>.workers.dev`, l'admin sur `/admin`. Un domaine personnalisé peut être ajouté dans *Settings → Domains & Routes*.

Sur Cloudflare, tout est stocké dans le **KV** : comptes, sessions, messages, projets et fichiers (encodés en base64, 15 Mo max par fichier).

**Obligatoire au premier lancement** : définissez le secret du mot de passe admin initial, jamais écrit dans le code :

```bash
npx wrangler secret put ADMIN_INITIAL_PASSWORD
```

(Le compte `paul` n'est créé qu'à la première exécution sans utilisateurs, avec ce mot de passe. S'il est absent, aucun compte n'est créé et une erreur claire est journalisée.)

## Option B — Héberger sur le Raspberry Pi 4

Depuis le dossier du projet, sur le Raspberry Pi :

```bash
docker compose up -d --build
```

Le site est servi sur le port 3000 (`http://IP_DU_RASPBERRY:3000`). Les données (comptes, messages, projets, fichiers) sont stockées dans `data/db.json` et `data/uploads/`.

Pour l'exposer sur Internet, le plus simple et le plus sûr est **Cloudflare Tunnel** (gratuit, sans ouvrir de port sur votre box) :

```bash
docker run -d --name cloudflared --restart unless-stopped \
  --network host cloudflare/cloudflared:latest tunnel --no-autoupdate run \
  --token VOTRE_TOKEN_CLOUDFLARE
```

Créez le tunnel et le nom de domaine sur https://one.dash.cloudflare.com/. Vous pouvez aussi restreindre `/admin` par IP dans Cloudflare (Zero Trust → Access).

## Mise en route commune

### Comptes

- **Admin** : identifiant `paul`, mot de passe initial défini par le secret `ADMIN_INITIAL_PASSWORD` (Cloudflare) ou la variable `ADMIN_PASSWORD` (Docker), uniquement au tout premier démarrage. **Important : changez-le dès la première connexion** (`/admin` → onglet Réglages) — changer le mot de passe déconnecte les autres sessions, et un bouton « Déconnecter partout » ferme toutes les sessions du compte.
- **Visiteurs** : ils créent eux-mêmes leur compte sur `/login` (onglet « Créer un compte »). Ils n'ont accès qu'à leur espace `/compte` : messagerie avec Paul et partage de fichiers. Ils ne voient ni les projets en édition, ni les autres comptes, ni les fichiers des autres.

## Structure

```
portfolio/
├── server.js              # Version Node/Express (Raspberry Pi, Docker)
├── worker.js              # Routeur Cloudflare Workers : API + fichiers statiques
├── functions/             # API Cloudflare (comptes, projets, messages, fichiers)
│   ├── api/
│   └── lib/               #   stockage KV, sessions, hachage des mots de passe
├── wrangler.toml          # Configuration Cloudflare Workers (assets, KV)
├── Dockerfile             # Image Docker (Raspberry Pi)
├── docker-compose.yml
├── test.js                # Tests version Node (npm test)
├── test-cloudflare.mjs    # Tests version Cloudflare
├── data/                  # Stockage version Node (créé automatiquement, ignoré par git)
└── public/                # Site public + login + compte + admin (commun aux deux versions)
    ├── index.html
    ├── login.html         # Connexion / création de compte
    ├── compte.html        # Espace visiteur (messages + fichiers)
    ├── admin.html         # Espace admin (6 onglets)
    └── css/  js/  assets/
```

## Application (PWA)

Le site est installable comme une application : depuis Chrome/Edge/Safari, utilisez « Installer l'application » (icône dans la barre d'adresse) pour l'ajouter à l'écran d'accueil. Une fois visitées, la page d'accueil et les pages de connexion fonctionnent même hors ligne (cache du service worker ; les données restent toujours chargées en direct).

## Tests

```bash
npm install
npm test                  # version Node/Express
node test-cloudflare.mjs  # version Cloudflare
```

## Sécurité

- Mots de passe stockés hachés (scrypt sur Node, PBKDF2-SHA256 sur Cloudflare), jamais en clair ; aucun mot de passe par défaut dans le code.
- Sessions par cookie `HttpOnly; Secure; SameSite=Lax`, expiration automatique après 24 h.
- Anti force-brute : 5 tentatives de connexion, puis blocage 15 minutes (par IP et par nom d'utilisateur).
- Inscription : mot de passe de 8 caractères minimum.
- Quota visiteurs : 10 fichiers et 30 Mo maximum par compte ; types acceptés : PDF, images (sauf SVG), texte et zip — les extensions `.html`, `.svg`, `.exe` sont toujours refusées.
- Changement de mot de passe : invalide toutes les autres sessions du compte + bouton « Déconnecter partout ».
- En-têtes : `X-Content-Type-Options: nosniff` sur les fichiers et images, CSP `default-src 'self'` sur toutes les pages, aucun `innerHTML` côté front.
- Les comptes visiteurs ne peuvent ni lister les autres comptes, ni lire les messages des autres, ni accéder aux fichiers des autres (contrôles côté serveur sur chaque route).
- Le compte admin ne peut pas être supprimé depuis l'interface.

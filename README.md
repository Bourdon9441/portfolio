# Portfolio — Paul le Bourdon

Site portfolio personnel avec :

- **Site public** : présentation de Paul, ses passions, compétences, projets, matériel, outils et ambitions (fidèle à la charte du portfolio PDF).
- **Espace admin** : page séparée sur `/admin`, protégée par mot de passe, pour ajouter / modifier / réordonner / supprimer des projets et configurer l'assistant IA.
- **Bourdon AI** : assistant de discussion intégré. Deux modes au choix :
  - **Cloudflare Workers AI** (version Cloudflare) — inclus gratuitement, aucune clé à configurer ;
  - **API Mistral** (version Raspberry Pi) — avec une clé de console.mistral.ai.
- **Deux hébergements possibles** : Cloudflare Pages (gratuit, sans serveur) ou Raspberry Pi 4 avec Docker.

## Option A — Héberger sur Cloudflare Workers (recommandé, gratuit)

1. Créez un compte gratuit sur https://dash.cloudflare.com/ (si ce n'est pas déjà fait).
2. Dans le tableau de bord : **Workers & Pages → Create → Workers → Connect to Git**, puis sélectionnez le dépôt GitHub du portfolio (commande de déploiement : `npx wrangler deploy`).
3. Créez le stockage : **Workers & Pages → KV → Create namespace**, nommez-le par exemple `portfolio`, puis **copiez son ID**.
4. Dans `wrangler.toml` (modifiable directement sur GitHub), décommentez le bloc `[[kv_namespaces]]` et collez l'ID à la place de `COLLER_ICI_L_ID_DU_NAMESPACE`, puis validez : le déploiement se relance automatiquement.
5. C'est tout — la liaison **Workers AI** (`AI`) et les fichiers statiques (`public/`) sont déjà déclarés dans `wrangler.toml`.

Le site est en ligne sur `https://portfolio-paul-le-bourdon.<votre-sous-domaine>.workers.dev`, l'admin sur `/admin`. Un domaine personnalisé peut être ajouté dans *Settings → Domains & Routes*.

Sur Cloudflare, l'assistant IA utilise **Workers AI** (modèle Llama 3.1) : rien à payer, rien à configurer. Vous pouvez aussi coller une clé Mistral dans l'admin pour l'utiliser à la place.

Facultatif : variable d'environnement **`ADMIN_PASSWORD`** (Settings → Variables and Secrets) pour choisir le mot de passe initial (sinon : `bourdon-2026`).

## Option B — Héberger sur le Raspberry Pi 4

Depuis le dossier du projet, sur le Raspberry Pi :

```bash
docker compose up -d --build
```

Le site est servi sur le port 3000 (`http://IP_DU_RASPBERRY:3000`). Les projets sont stockés dans `data/db.json`.

Pour l'exposer sur Internet, le plus simple et le plus sûr est **Cloudflare Tunnel** (gratuit, sans ouvrir de port sur votre box) :

```bash
docker run -d --name cloudflared --restart unless-stopped \
  --network host cloudflare/cloudflared:latest tunnel --no-autoupdate run \
  --token VOTRE_TOKEN_CLOUDFLARE
```

Créez le tunnel et le nom de domaine sur https://one.dash.cloudflare.com/. Vous pouvez aussi restreindre `/admin` par IP dans Cloudflare (Zero Trust → Access).

## Mise en route commune

### Mot de passe admin

Le mot de passe initial est **`bourdon-2026`** (ou la valeur de `ADMIN_PASSWORD` au premier démarrage).

**Important :** changez-le dès la première connexion dans l'espace admin (`/admin` → section « Assistant IA » → champ « Nouveau mot de passe admin »).

### L'assistant IA (Bourdon AI)

- **Sur Cloudflare** : fonctionne immédiatement grâce à Workers AI.
- **Sur Raspberry Pi** : créez une clé sur https://console.mistral.ai/ (des crédits gratuits sont offerts à l'inscription), connectez-vous sur `/admin` et collez-la dans « Clé API Mistral ». Elle reste côté serveur, jamais envoyée aux visiteurs.

## Structure

```
portfolio/
├── server.js              # Version Node/Express (Raspberry Pi, Docker)
├── worker.js              # Routeur Cloudflare Workers : API + fichiers statiques
├── functions/             # API Cloudflare (login, projets, réglages, chat IA)
│   ├── api/
│   └── lib/               #   stockage KV, sessions, prompt IA
├── wrangler.toml          # Configuration Cloudflare Workers (assets, KV, AI)
├── Dockerfile             # Image Docker (Raspberry Pi)
├── docker-compose.yml
├── test.js                # Tests version Node (npm test)
├── test-cloudflare.mjs    # Tests version Cloudflare
├── data/db.json           # Stockage version Node (créé automatiquement)
└── public/                # Site public + admin + assets (commun aux deux versions)
    ├── index.html
    ├── admin.html
    ├── css/  js/  assets/
```

## Tests

```bash
npm install
npm test                  # version Node/Express
node test-cloudflare.mjs  # version Cloudflare Pages
```

## Sécurité

- Mot de passe admin stocké haché (scrypt sur Node, PBKDF2-SHA256 sur Cloudflare), jamais en clair.
- Sessions par cookie HttpOnly, expiration automatique après 12 h.
- Protection anti force-brute sur la version Node : 5 tentatives, puis blocage de 5 minutes par IP.
- La clé API Mistral n'est jamais exposée au navigateur ; les requêtes IA passent par le serveur.

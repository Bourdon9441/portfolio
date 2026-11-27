# Portfolio — Paul le Bourdon

Site portfolio personnel avec :

- **Site public** : présentation de Paul, ses passions, compétences, projets, matériel, outils et ambitions (fidèle à la charte du portfolio PDF).
- **Espace admin** : page séparée sur `/admin`, protégée par mot de passe, pour ajouter / modifier / réordonner / supprimer des projets et configurer l'assistant IA.
- **Bourdon AI** : assistant de discussion intégré. Deux modes au choix :
  - **Cloudflare Workers AI** (version Cloudflare) — inclus gratuitement, aucune clé à configurer ;
  - **API Mistral** (version Raspberry Pi) — avec une clé de console.mistral.ai.
- **Deux hébergements possibles** : Cloudflare Pages (gratuit, sans serveur) ou Raspberry Pi 4 avec Docker.

## Option A — Héberger sur Cloudflare Pages (recommandé, gratuit)

1. Créez un compte gratuit sur https://dash.cloudflare.com/ (si ce n'est pas déjà fait).
2. Dans le tableau de bord : **Workers & Pages → Create → Pages → Connect to Git**, puis sélectionnez le dépôt GitHub du portfolio.
3. Réglages de build :
   - **Framework preset** : None
   - **Build command** : *(laisser vide)*
   - **Build output directory** : `public`
4. Une fois le projet créé, ajoutez les liaisons dans **Settings → Bindings** :
   - **KV namespace** : créez un namespace (par exemple `portfolio`) sous *Workers & Pages → KV*, puis liez-le avec le nom de variable **`DB`**.
   - **Workers AI** : activez la liaison avec le nom de variable **`AI`** (bouton *Add binding → Workers AI*).
   - Facultatif : variable d'environnement **`ADMIN_PASSWORD`** pour choisir le mot de passe initial (sinon : `bourdon-2026`).
5. Redéployez (*Deployments → Retry deployment*) pour appliquer les liaisons.

Le site est en ligne sur `https://votre-projet.pages.dev`, l'admin sur `https://votre-projet.pages.dev/admin`. Un domaine personnalisé peut être ajouté dans *Custom domains*.

Sur Cloudflare, l'assistant IA utilise **Workers AI** (modèle Llama 3.1) : rien à payer, rien à configurer. Vous pouvez aussi coller une clé Mistral dans l'admin pour l'utiliser à la place.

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
├── functions/             # Version Cloudflare Pages (API serverless)
│   ├── api/               #   login, projets, réglages, chat IA
│   └── lib/               #   stockage KV, sessions, prompt IA
├── wrangler.toml          # Configuration Cloudflare Pages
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

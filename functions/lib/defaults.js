export const DEFAULT_PROJECTS = [
  {
    id: 'bourdon-cloud',
    name: 'BOURDON CLOUD',
    status: 'EN SERVICE',
    summary: 'Cloud personnel basé sur Nextcloud, hébergé sur un Raspberry Pi 4, avec Docker, MariaDB et Redis.',
    description: "Objectif : disposer de son propre espace de stockage et apprendre l'administration serveur.",
    tags: ['Nextcloud', 'Docker', 'MariaDB', 'Redis', 'Raspberry Pi 4'],
    order: 1
  },
  {
    id: 'bourdon-board',
    name: 'BOURDON BOARD',
    status: 'EN DÉVELOPPEMENT',
    summary: 'Tableau de bord web personnalisable : pages personnalisables, widgets, organisation libre.',
    description: "Intégrations API et sauvegarde locale, pour un espace de contrôle entièrement sur mesure.",
    tags: ['HTML', 'CSS', 'JavaScript', 'API'],
    order: 2
  },
  {
    id: 'bourdon-ai',
    name: 'BOURDON AI',
    status: 'EN DÉVELOPPEMENT',
    summary: 'Assistant intelligent avec LM Studio et modèles locaux.',
    description: "Capable d'interagir avec ses outils et d'aider dans ses projets.",
    tags: ['LM Studio', 'IA locale', 'Agents IA'],
    order: 3
  },
  {
    id: 'bourdonvois',
    name: 'BOURDONVOIS',
    status: 'CONCEPT',
    summary: "Assistant vocal pour Windows : expérience vocale avec IA et interface animée.",
    description: '',
    tags: ['IA', 'Windows', 'Voix'],
    order: 4
  },
  {
    id: 'pokevalue',
    name: 'POKEVALUE',
    status: 'CONCEPT',
    summary: "Application pour organiser une collection de cartes Pokémon et en estimer la valeur.",
    description: '',
    tags: ['Application', 'Organisation', 'Données'],
    order: 5
  },
  {
    id: 'm5stickc',
    name: 'M5STICKC PLUS 2',
    status: 'EN COURS',
    summary: 'Mini-écran connecté : météo, heure, statut du serveur, informations système, gyroscope.',
    description: '',
    tags: ['Arduino IDE', 'M5StickC Plus 2', 'Électronique'],
    order: 6
  }
];

export const DEFAULT_CONTENT = {
  hero: {
    kicker: 'PORTFOLIO PERSONNEL — 2026',
    title: 'Paul\nle Bourdon',
    sub: "Passionné de technologie. J'apprends, je crée et j'explore — de la programmation aux serveurs, en passant par l'intelligence artificielle.",
    ctaPrimary: 'Voir mes projets',
    ctaSecondary: 'Créer un compte',
    meta: 'Base | Rennes — France\nFocus | Informatique, IA, Serveurs\nSlogan | Apprendre. Créer. Explorer.',
    quote: '« Imaginer, apprendre, créer.\nChaque idée peut devenir un projet. »'
  },
  about: {
    num: '01 — QUI SUIS-JE ?',
    title: 'Derrière les projets, il y a une curiosité.',
    paragraphs: "Je suis Paul, passionné par la technologie et la création numérique. J'aime comprendre comment fonctionnent les outils que j'utilise, découvrir de nouvelles technologies et imaginer mes propres solutions.\nEntre programmation, intelligence artificielle, serveurs et expérimentations électroniques, je transforme ma curiosité en projets concrets.\nMon objectif : apprendre continuellement, développer mes compétences et donner vie à mes idées.",
    quote: '« Imaginer, apprendre, créer. Chaque idée peut devenir un projet. »',
    keywords: 'Curieux, Créatif, Passionné, Ambitieux, Technophile',
    method: 'Apprendre en expérimentant',
    status: 'Portfolio personnel'
  },
  passions: {
    num: '02 — MES PASSIONS',
    title: "Ce qui m'inspire.",
    items: 'Informatique | Comprendre le fonctionnement des machines et des systèmes.\nProgrammation | Écrire du code pour donner vie à mes idées.\nIntelligence artificielle | Explorer les modèles et les agents locaux.\nRéseaux & Cloud | Administrer mon propre serveur et mes services.\nJeux vidéo | S\'inspirer des univers interactifs et de leur design.\nCartes Pokémon | Collectionner, organiser et analyser.\nCartographie | Explorer le monde à travers les cartes et les données.\nVoyages | Découvrir de nouveaux lieux et de nouvelles cultures.\nCréation graphique | Composer des visuels et des interfaces.'
  },
  skills: {
    num: '03 — MES COMPÉTENCES',
    title: "Les technologies que j'explore.",
    sub: "Un parcours d'apprentissage continu, sans prétendre tout maîtriser.",
    groups: "Développement | HTML, CSS, JavaScript, Python, Visual Studio Code\nServeurs & réseaux | Ubuntu, Docker, Docker Compose, Nextcloud, MariaDB, Redis\nIntelligence artificielle | LM Studio, Mistral Studio, Modèles IA locaux, Agents IA\nÉlectronique | Arduino IDE, M5StickC Plus 2\nCréation | Canva, Design d'interfaces, Création graphique"
  },
  projects: {
    num: '04 — MES PROJETS',
    title: 'Des idées qui prennent forme.',
    sub: 'Des réalisations personnelles et des projets en développement, présentés selon leur état réel.'
  },
  hardware: {
    num: '05 — MON MATÉRIEL',
    title: 'Mon environnement de création.',
    items: 'Ordinateur principal | Dell 14 Plus 2-in-1 — Intel Core Ultra 5 226V, 8 cœurs / 8 threads, 16 Go de RAM, Intel Wi-Fi 7\nServeur personnel | Raspberry Pi 4 — Ubuntu, Docker + Docker Compose, Nextcloud, MariaDB, Redis (24 h/24)\nÉlectronique | M5StickC Plus 2 — Arduino IDE, gyroscope intégré\nAutres appareils | iPhone SE (1re génération), clavier Logitech K380, souris Attack Shark X6'
  },
  tools: {
    num: '06 — MES OUTILS ET MON ÉCOSYSTÈME',
    title: 'Un environnement pour imaginer et construire.',
    groups: 'Coder & construire | Visual Studio Code · GitHub · Arduino IDE · VirtualBox\nIA & système | LM Studio · Mistral Studio · Ubuntu · Docker · Nextcloud\nOrganiser & créer | Notion · Canva'
  },
  ambitions: {
    num: '07 — MES AMBITIONS',
    title: 'Toujours aller plus loin.',
    items: 'Développer mes propres logiciels\nAméliorer Bourdon Cloud\nConstruire des assistants IA\nDévelopper des applications utiles\nApprofondir mes connaissances en programmation\nExplorer les nouvelles technologies\nAméliorer mes projets existants\nDévelopper mon univers créatif'
  },
  conclusion: {
    num: '08 — CONCLUSION',
    title: "Ce n'est que le début.",
    quote: "Chaque projet est une occasion d'apprendre.\nChaque difficulté est une occasion de progresser.\nChaque idée peut devenir quelque chose de concret.",
    text: "Je suis Paul le Bourdon. J'apprends, je crée et j'explore.",
    finalLine: 'IMAGINER. APPRENDRE. CRÉER.'
  },
  footer: {
    line1: 'PAUL LE BOURDON — PORTFOLIO',
    line2: 'Apprendre. Créer. Explorer.'
  }
};

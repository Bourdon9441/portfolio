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

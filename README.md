# zyphro-outils

Un panneau Claude Code, à côté de la conversation, qui liste tous les skills, commandes, agents et outils MCP disponibles dans la session, avec une ligne de description pour chacun. Un clic insère l'appel au curseur de la saisie (`/skill `, « Utilise l'agent X pour : », « Utilise l'outil mcp__… pour : ») sans l'envoyer : vous complétez, puis vous validez.

- Fonctionne dans le terminal, l'extension VS Code (locale ou Remote) et l'appli de bureau.
- Lecture seule : la liste vient de Claude Code lui-même. Aucun fichier lu ou écrit, aucun MCP appelé, rien envoyé sur le réseau.
- `/outils` rouvre le panneau. Le champ du haut filtre la liste.

## Installation

Dans une session Claude Code (terminal ou conversation VS Code) :

```
/plugin install zyphro-outils --marketplace Zyphro3D/zyphro-outils
```

Depuis un shell :

```
claude plugin install zyphro-outils --marketplace Zyphro3D/zyphro-outils
```

Répondre `y` pour ajouter la marketplace, puis choisir la portée utilisateur. Le panneau s'ouvre au démarrage d'une session ; `/outils` le rouvre.

Licence : PolyForm Noncommercial 1.0.0.

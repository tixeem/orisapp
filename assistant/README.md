# Oris Assistant

Ton assistant personnel sur iPhone et iPad : tu lui parles, il répond à voix haute, il retient et il agit.

## L'ouvrir sur l'iPhone, sans PC (gratuit)

À chaque changement sur la branche `claude/oris-assistant`, GitHub vérifie l'app et la publie dans Expo Go.

À faire une seule fois :

1. Sur [expo.dev](https://expo.dev/settings/access-tokens), crée un « access token » et copie-le.
2. Dans ce dépôt GitHub : Settings > Secrets and variables > Actions > New repository secret. Nom : `EXPO_TOKEN`. Valeur : le token.
3. Onglet Actions > la dernière ligne « Oris Assistant » > Re-run all jobs.

Ouvre ensuite **Expo Go**, connecté au même compte Expo : Oris Assistant est dans tes projets.
Au premier lancement, donne ton prénom et colle ta clé Gemini.

Avec un ordinateur : `cd assistant`, `npm install`, puis `npx expo start --tunnel`.

## Ce qu'il sait faire

- **Discuter**, au micro ou à l'écrit. Il détecte tout seul la fin de ta phrase et commence à parler dès sa première phrase. Le mode mains libres réécoute après chaque réponse.
- **Parler avec une voix naturelle** (huit voix Gemini au choix). Quand la limite gratuite est atteinte, il prend une voix de l'appareil.
- **Réfléchir** en mode Rapide ou Réfléchi, au choix dans les réglages.
- **Retenir** : « Retiens que… ». Tout se relit et s'efface dans l'écran Mémoire.
- **Météo** : « Il fait quel temps demain à Lyon ? »
- **Chercher sur le web** : « Quoi de neuf sur… ? », avec les sources sous la réponse. Si la recherche Google est épuisée, il consulte Wikipédia.
- **Rappels et minuteurs** : « Rappelle-moi dans vingt minutes de… »
- **Ouvrir une appli** : YouTube, Spotify, TikTok, Plans ou Google, avec une recherche.

## Vie privée

- La clé Gemini est chiffrée sur le téléphone (`expo-secure-store`). Elle n'est jamais dans le code.
- La conversation et la mémoire restent sur le téléphone. Elles sont envoyées à Gemini avec chaque question.
- L'enregistrement de ta voix est envoyé à Gemini, puis effacé du téléphone. Les réponses à dire lui sont aussi envoyées pour créer la voix.
- Avec l'offre gratuite, Google peut utiliser ces échanges pour améliorer ses produits.

## Structure du code

```
src/
  app/          écrans (bienvenue, oris, mémoire, réglages, clé)
  hooks/        useAssistant : écouter, comprendre, agir, répondre
  api/
    gemini.ts   échanges avec Gemini (écoute, réponse en direct, voix, recherche web)
    oris.ts     caractère d'Oris et liste de ses actions
    meteo.ts    prévisions Open-Meteo
    rappels.ts  notifications
  store/        réglages, mémoire et conversation
  components/   l'orbe et l'interface
  utils/        voix, découpage en phrases, détection de silence
```

Pour lui apprendre une nouvelle action, ajoute-la dans `buildTools` (`src/api/oris.ts`).

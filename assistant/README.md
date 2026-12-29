# Oris Assistant

Ton assistant personnel sur iPhone et iPad : tu lui parles, il répond à voix haute, il retient et il agit.

## L'installer pour l'essayer (gratuit)

Il faut un PC avec [Node.js](https://nodejs.org) (version 20 ou plus) et l'appli **Expo Go** sur l'iPhone.

```bash
git clone -b claude/oris-assistant https://github.com/tixeem/orisapp
cd orisapp/assistant
npm install
npx expo install --fix
npx expo start --tunnel
```

Scanne le QR code avec l'appareil photo de l'iPhone. Au premier lancement, donne ton prénom et colle ta clé Gemini
(gratuite sur [Google AI Studio](https://aistudio.google.com/apikey)). Le PC doit rester allumé.

Pour l'installer sans PC, avec son icône, il faut un compte Apple Developer (99 €/an) :

```bash
npx eas-cli@latest init
npx eas-cli@latest build --platform ios
npx eas-cli@latest submit --platform ios
```

## Ce qu'il sait faire

- **Discuter**, au micro ou à l'écrit. Il détecte tout seul la fin de ta phrase. Le mode mains libres réécoute après chaque réponse.
- **Retenir** : « Retiens que… ». Tout se relit et s'efface dans l'écran Mémoire.
- **Météo** : « Il fait quel temps demain à Lyon ? »
- **Chercher sur le web** : « Quoi de neuf sur… ? », avec les sources sous la réponse.
- **Rappels et minuteurs** : « Rappelle-moi dans vingt minutes de… »
- **Ouvrir une appli** : YouTube, Spotify, TikTok, Plans ou Google, avec une recherche.

## Vie privée

- La clé Gemini est chiffrée sur le téléphone (`expo-secure-store`). Elle n'est jamais dans le code.
- La conversation et la mémoire restent sur le téléphone. Elles sont envoyées à Gemini avec chaque question.
- L'enregistrement de ta voix est envoyé à Gemini pour être transcrit, puis effacé du téléphone.
- Avec l'offre gratuite, Google peut utiliser ces échanges pour améliorer ses produits.

## Structure du code

```
src/
  app/          écrans (bienvenue, oris, mémoire, réglages, clé)
  hooks/        useAssistant : écouter, comprendre, agir, répondre
  api/
    gemini.ts   échanges avec Gemini (transcription, réponse, recherche web)
    oris.ts     caractère d'Oris et liste de ses actions
    meteo.ts    prévisions Open-Meteo
    rappels.ts  notifications
  store/        réglages, mémoire et conversation
  components/   l'orbe et l'interface
  utils/        voix, détection de silence, texte
```

Pour lui apprendre une nouvelle action, ajoute-la dans `buildTools` (`src/api/oris.ts`).

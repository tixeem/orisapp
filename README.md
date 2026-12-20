# Oris

Une appli mobile simple pour suivre sa scolarité avec son compte **École Directe** :
notes et moyennes, devoirs, emploi du temps et messages, avec un profil perso.

> Oris n'est pas une application officielle d'École Directe. Elle utilise l'API
> non documentée du site École Directe, qui peut changer à tout moment.

## Fonctionnalités

- **Connexion École Directe** avec identifiant et mot de passe, y compris la question de sécurité
  (double authentification). Comptes élève et parent (choix de l'enfant dans le profil).
- **Profil** : nom affiché, photo, objectif de moyenne et couleur de l'appli.
- **Accueil** : moyenne générale, progression vers l'objectif, prochains cours, devoirs à faire, dernières notes.
- **Notes** : moyennes par période et par matière, comparaison avec la classe, courbe d'évolution.
  Pour chaque matière, un **simulateur** permet d'ajouter des notes fictives et d'afficher la note à viser.
- **Devoirs** : semaine par semaine, filtres « À faire » et « Contrôles ». Cocher un devoir le marque
  comme fait sur École Directe.
- **Planning** : emploi du temps jour par jour (cours annulés, salles, profs).
- **Messages** : boîte de réception, recherche, filtre « Non lus », lecture des messages.

## Installer l'appli sur iPhone

Oris est une vraie appli iOS (React Native avec Expo). Deux façons de l'installer :

### 1. Tester tout de suite avec Expo Go (gratuit)

1. Installe [Node.js](https://nodejs.org) (version 20 ou plus) sur un ordinateur (Mac ou PC).
2. Installe **Expo Go** depuis l'App Store sur ton iPhone.
3. Dans le dossier du projet :

   ```bash
   npm install
   npx expo start --tunnel
   ```

4. Scanne le QR code avec l'appareil photo de l'iPhone : l'appli s'ouvre dans Expo Go.

L'ordinateur doit rester allumé pendant que tu l'utilises comme ça.

### 2. Installer Oris comme une vraie appli, avec son icône (TestFlight)

Il faut un compte **Apple Developer** (99 €/an). Pas besoin de Mac : la compilation se fait sur les serveurs d'Expo.

```bash
npm install -g eas-cli
eas login                       # compte Expo gratuit
eas build --platform ios        # compile l'appli (≈ 15 min), demande ton compte Apple
eas submit --platform ios       # envoie l'appli sur App Store Connect
```

Ensuite, dans App Store Connect, ajoute-toi comme testeur TestFlight. Installe **TestFlight** sur l'iPhone et ouvre Oris :
elle s'installe comme n'importe quelle appli. Depuis App Store Connect, tu peux aussi la publier sur l'App Store.

> Sur le web (`npx expo start --web`), la connexion ne fonctionne pas : le navigateur bloque les
> appels directs vers École Directe (CORS). Utilise l'iPhone.

## Sécurité et confidentialité

- Les identifiants sont envoyés **uniquement** aux serveurs d'École Directe : aucun autre serveur n'est utilisé.
- Ils sont gardés **chiffrés** sur le téléphone (`expo-secure-store`) pour la reconnexion automatique.
- « Se déconnecter » efface les identifiants enregistrés.

## Structure du code

```
src/
  app/                 écrans (Expo Router)
    login.tsx          connexion + double authentification
    profil.tsx         création et modification du profil
    (tabs)/            Accueil, Notes, Devoirs, Planning, Messages
    matiere/[code].tsx détail d'une matière + simulateur
    message/[id].tsx   lecture d'un message
  api/
    ecoledirecte.ts    client de l'API École Directe
    types.ts           types communs
  store/session.tsx    session, profil et reconnexion automatique
  utils/               moyennes, dates, décodage du texte
  components/          interface (cartes, graphiques, icônes…)
```

## Commandes utiles

```bash
npm run typecheck   # vérification TypeScript
npx expo start      # lancer en développement
```

Pour publier sur l'App Store ou le Play Store, voir [EAS Build](https://docs.expo.dev/build/introduction/).

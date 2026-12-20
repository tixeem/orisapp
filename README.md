# Oris 🪐

Une appli mobile simple pour suivre sa scolarité avec son compte **École Directe** :
notes et moyennes, devoirs, emploi du temps et messages, avec un profil perso.

> Oris n'est pas une application officielle d'École Directe. Elle utilise l'API
> non documentée du site École Directe, qui peut changer à tout moment.

## Fonctionnalités

- **Connexion École Directe** avec identifiant et mot de passe, y compris la question de sécurité
  (double authentification). Comptes élève et parent (choix de l'enfant dans le profil).
- **Profil** : pseudo, photo ou emoji, objectif de moyenne et couleur de l'appli.
- **Accueil** : moyenne générale, progression vers l'objectif, prochains cours, devoirs à faire, dernières notes.
- **Notes** : moyennes par période et par matière, comparaison avec la classe, courbe d'évolution.
  Pour chaque matière, un **simulateur** permet d'ajouter des notes fictives et d'afficher la note à viser.
- **Devoirs** : semaine par semaine, filtres « À faire » et « Contrôles ». Cocher un devoir le marque
  comme fait sur École Directe.
- **Planning** : emploi du temps jour par jour (cours annulés, salles, profs).
- **Messages** : boîte de réception, recherche, filtre « Non lus », lecture des messages.
- **Mode démo** pour essayer l'appli sans compte.

## Lancer l'appli sur ton téléphone

1. Installe [Node.js](https://nodejs.org) (version 20 ou plus).
2. Installe l'appli **Expo Go** sur ton iPhone ou ton Android.
3. Dans ce dossier :

   ```bash
   npm install
   npx expo start
   ```

4. Scanne le QR code affiché avec l'appareil photo (iPhone) ou avec Expo Go (Android).

Le téléphone et l'ordinateur doivent être sur le même Wi-Fi (sinon, utilise `npx expo start --tunnel`).

> Sur le web (`npx expo start --web`), seul le **mode démo** fonctionne : le navigateur bloque les
> appels directs vers École Directe (CORS).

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
    demo.ts            données du mode démo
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

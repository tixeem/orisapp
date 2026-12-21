import { Platform, registerCallableModule } from 'react-native';

// Avec la nouvelle architecture (bridgeless), aucun module JS ne s'enregistre
// sous le nom « RCTEventEmitter ». Si un composant natif envoie encore un
// ancien événement (clavier, dictée, sélecteur…), l'app plantait avec
// « Module has not been registered as callable ». On enregistre donc un
// récepteur vide : ces événements obsolètes sont simplement ignorés.
const g = globalThis as { RN$Bridgeless?: boolean };

if (Platform.OS !== 'web' && g.RN$Bridgeless === true) {
  try {
    registerCallableModule('RCTEventEmitter', {
      receiveEvent() {},
      receiveTouches() {},
    });
  } catch {
    // déjà enregistré : rien à faire
  }
}

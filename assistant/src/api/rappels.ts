import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { hour, longDate } from '../utils/text';

let handlerSet = false;

/** Affiche les rappels même quand Oris est ouvert. */
export function ensureHandler() {
  if (handlerSet || Platform.OS === 'web') return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function allowed(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const perm = await Notifications.getPermissionsAsync();
  if (perm.granted) return true;
  if (!perm.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function addReminder(text: string, date: Date): Promise<string> {
  if (date.getTime() <= Date.now()) return 'Échec : cette heure est déjà passée.';
  if (!(await allowed())) return "Échec : les notifications sont refusées. Il faut les autoriser dans les réglages de l'iPhone.";
  const id = await Notifications.scheduleNotificationAsync({
    content: { title: 'Oris', body: text, sound: true, data: { at: date.getTime() } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
  });
  return `Rappel créé pour ${longDate(date)} à ${hour(date)} (id ${id}).`;
}

export async function listReminders(): Promise<string> {
  if (Platform.OS === 'web') return 'Aucun rappel.';
  const all = await Notifications.getAllScheduledNotificationsAsync();
  if (!all.length) return 'Aucun rappel prévu.';
  return all
    .map((n) => ({ id: n.identifier, text: n.content.body ?? '', at: Number(n.content.data?.at) || 0 }))
    .sort((a, b) => a.at - b.at)
    .map((n) => `id ${n.id} : ${n.text}${n.at ? `, ${longDate(new Date(n.at))} à ${hour(new Date(n.at))}` : ''}`)
    .join('\n');
}

export async function cancelReminder(id: string): Promise<string> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  if (!all.some((n) => n.identifier === id)) return 'Échec : aucun rappel avec cet identifiant. Regarde la liste des rappels.';
  await Notifications.cancelScheduledNotificationAsync(id);
  return 'Rappel annulé.';
}

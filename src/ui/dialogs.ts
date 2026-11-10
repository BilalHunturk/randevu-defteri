import { Alert, Platform } from 'react-native';

import { tr } from '@/strings/tr';

/** Onay sorar; yalnızca "evet" denirse onYes çalışır. */
export function confirmAction(message: string, yesLabel: string, onYes: () => void, destructive = false): void {
  if (Platform.OS === 'web') {
    if (globalThis.confirm(message)) onYes();
    return;
  }
  Alert.alert(message, undefined, [
    { text: tr.cancel, style: 'cancel' },
    { text: yesLabel, style: destructive ? 'destructive' : 'default', onPress: onYes },
  ]);
}

/** Tek düğmeli bilgi penceresi. */
export function notify(message: string): void {
  if (Platform.OS === 'web') {
    globalThis.alert(message);
    return;
  }
  Alert.alert(message);
}

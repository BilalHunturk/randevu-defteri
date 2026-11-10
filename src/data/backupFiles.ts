import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { toDateKey } from '@/domain/time';
import { tr } from '@/strings/tr';

/** Yedeği 'randevu-defteri-YYYY-MM-DD.json' adıyla yazar ve paylaşım menüsünü açar. */
export async function shareBackup(json: string, now: Date): Promise<void> {
  const file = new File(Paths.cache, `randevu-defteri-${toDateKey(now)}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(json);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: tr.backupExport });
}

/** Kullanıcıya dosya seçtirir ve içeriğini okur; vazgeçilirse null. */
export async function pickBackupText(): Promise<string | null> {
  // Tür kısıtlanmaz: bazı telefonlar .json dosyasını tanımaz; içerik zaten denetleniyor.
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (result.canceled) return null;
  return new File(result.assets[0].uri).text();
}

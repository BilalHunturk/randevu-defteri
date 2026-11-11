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

/**
 * Kullanıcıya dosya seçtirir ve içeriğini okur; vazgeçilirse null.
 *
 * Dosya kütüphanesinin kendi seçicisi kullanılır: seçilen dosyanın okuma iznini de o verir.
 * (expo-document-picker'ın kopyaladığı dosya Android'de "READ izni yok" hatasıyla okunamıyordu.)
 * Tür kısıtlanmaz: bazı telefonlar .json dosyasını tanımaz; içerik zaten denetleniyor.
 */
export async function pickBackupText(): Promise<string | null> {
  const picked = await File.pickFileAsync();
  if (picked.canceled) return null;
  return picked.result.text();
}

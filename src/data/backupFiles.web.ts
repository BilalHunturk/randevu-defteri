import { toDateKey } from '@/domain/time';

// Tarayıcı önizlemesi için: yedek dosya olarak indirilir, yükleme dosya seçiciyle yapılır.
// Telefonda backupFiles.ts kullanılır.

export async function shareBackup(json: string, now: Date): Promise<void> {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `randevu-defteri-${toDateKey(now)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export function pickBackupText(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) file.text().then(resolve, () => resolve(null));
      else resolve(null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

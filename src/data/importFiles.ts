import { File } from 'expo-file-system';

/**
 * Firma listesi dosyası seçtirir ve baytlarını okur; vazgeçilirse null.
 * Yedekteki gibi dosya kütüphanesinin kendi seçicisi kullanılır, tür kısıtlanmaz.
 */
export async function pickImportFile(): Promise<{ name: string; bytes: Uint8Array } | null> {
  const picked = await File.pickFileAsync();
  if (picked.canceled) return null;
  return { name: picked.result.name, bytes: await picked.result.bytes() };
}

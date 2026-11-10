import { digitsOnly } from './textFold';

const MIN_PHONE_DIGITS = 7;

/** Arama adresi; 7'den az rakam varsa null. */
export function telUrl(phone: string): string | null {
  const digits = digitsOnly(phone);
  if (digits.length < MIN_PHONE_DIGITS) return null;
  return `tel:${phone.trim().startsWith('+') ? '+' : ''}${digits}`;
}

/** WhatsApp sohbet adresi; numara uluslararası biçime çevrilir. */
export function whatsappUrl(phone: string): string | null {
  let digits = digitsOnly(phone);
  if (digits.length < MIN_PHONE_DIGITS) return null;
  if (!phone.trim().startsWith('+')) {
    if (digits.startsWith('00')) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith('0')) digits = `9${digits}`;
    else if (digits.length === 10 && digits.startsWith('5')) digits = `90${digits}`;
  }
  return `https://wa.me/${digits}`;
}

export function mapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

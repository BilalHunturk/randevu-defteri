import { tr } from './tr';

/** 15 -> '15 dk', 60 -> '1 sa', 90 -> '1,5 sa', 75 -> '1 sa 15 dk' */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} ${tr.minutesShort}`;
  if (rest === 0) return `${hours} ${tr.hoursShort}`;
  if (rest === 30) return `${hours},5 ${tr.hoursShort}`;
  return `${hours} ${tr.hoursShort} ${rest} ${tr.minutesShort}`;
}

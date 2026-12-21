import { useLocalSearchParams } from 'expo-router';

import { toDateKey } from '@/domain/time';
import { FirmScreen } from '@/screens/FirmScreen';

/** /firms/new yeni firma, /firms/<id> var olan firma. */
export default function FirmRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FirmScreen id={id ?? 'new'} today={toDateKey(new Date())} />;
}

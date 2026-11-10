import { useEffect, useMemo, useRef } from 'react';
import { PanResponder, type GestureResponderHandlers } from 'react-native';

/**
 * Yatay kaydırmayı yakalar: sola kaydırma +1 (sonraki), sağa kaydırma -1 (önceki).
 * Dikey kaydırmaya karışmaz.
 */
export function useHorizontalSwipe(onSwipe: (direction: -1 | 1) => void): GestureResponderHandlers {
  const latest = useRef(onSwipe);
  useEffect(() => {
    latest.current = onSwipe;
  }, [onSwipe]);

  return useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_e, g) => {
          if (Math.abs(g.dx) > 48) latest.current(g.dx < 0 ? 1 : -1);
        },
      }).panHandlers,
    [],
  );
}

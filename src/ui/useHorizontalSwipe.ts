import { useEffect, useMemo, useRef } from 'react';
import { PanResponder, type GestureResponderHandlers } from 'react-native';

/**
 * Yatay kaydırmayı yakalar: sola kaydırma +1 (sonraki), sağa kaydırma -1 (önceki).
 * Dikey kaydırmaya karışmaz. `enabled` false iken hiç devreye girmez.
 */
export function useHorizontalSwipe(onSwipe: (direction: -1 | 1) => void, enabled = true): GestureResponderHandlers {
  const latest = useRef(onSwipe);
  const active = useRef(enabled);
  useEffect(() => {
    latest.current = onSwipe;
    active.current = enabled;
  }, [onSwipe, enabled]);

  return useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          active.current && Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_e, g) => {
          if (active.current && Math.abs(g.dx) > 48) latest.current(g.dx < 0 ? 1 : -1);
        },
      }).panHandlers,
    [],
  );
}

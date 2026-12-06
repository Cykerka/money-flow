import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

/**
 * Adaptive breakpoints — spec section 3.1.
 * compact: <360dp · medium: 360–600dp (reference) · expanded: ≥600dp
 * (tablets, unfolded foldables).
 */
export type Breakpoint = 'compact' | 'medium' | 'expanded';

export interface ScreenInfo {
  width: number;
  height: number;
  breakpoint: Breakpoint;
  isTablet: boolean;
  isLandscape: boolean;
  columns: 1 | 2;
}

export function resolveBreakpoint(width: number): Breakpoint {
  if (width < 360) return 'compact';
  if (width < 600) return 'medium';
  return 'expanded';
}

export function useScreen(): ScreenInfo {
  const { width, height } = useWindowDimensions();
  return useMemo(() => {
    const breakpoint = resolveBreakpoint(width);
    return {
      width,
      height,
      breakpoint,
      isTablet: breakpoint === 'expanded',
      isLandscape: width > height,
      columns: breakpoint === 'expanded' ? 2 : 1,
    };
  }, [width, height]);
}

export function useColumns(): 1 | 2 {
  return useScreen().columns;
}

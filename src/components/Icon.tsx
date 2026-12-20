import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'home' | 'chart' | 'book' | 'calendar' | 'mail' | 'check' | 'chevronLeft' | 'chevronRight'
  | 'settings' | 'logout' | 'plus' | 'alert' | 'clip' | 'trend' | 'target' | 'user' | 'close';

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };

/** Petit jeu d'icônes dessinées à la main (trait arrondi). */
export function Icon({ name, size = 22, color = '#fff', strokeWidth = 2 }: Props) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'home' && <Path {...p} d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />}
      {name === 'chart' && (
        <>
          <Path {...p} d="M5 19V11M10 19V6M15 19v-5M20 19V9" />
        </>
      )}
      {name === 'book' && (
        <>
          <Path {...p} d="M5 5.5A1.5 1.5 0 0 1 6.5 4H19v14H6.5A1.5 1.5 0 0 0 5 19.5z" />
          <Path {...p} d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 8h6" />
        </>
      )}
      {name === 'calendar' && (
        <>
          <Rect {...p} x={4} y={5.5} width={16} height={14.5} rx={2.5} />
          <Path {...p} d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
        </>
      )}
      {name === 'mail' && (
        <>
          <Rect {...p} x={3.5} y={5.5} width={17} height={13} rx={2.5} />
          <Path {...p} d="m4.5 7 7.5 6 7.5-6" />
        </>
      )}
      {name === 'check' && <Path {...p} d="m5 12.5 4.5 4.5L19 7.5" />}
      {name === 'chevronLeft' && <Path {...p} d="m14.5 5.5-6.5 6.5 6.5 6.5" />}
      {name === 'chevronRight' && <Path {...p} d="m9.5 5.5 6.5 6.5-6.5 6.5" />}
      {name === 'settings' && (
        <>
          <Circle {...p} cx={12} cy={12} r={3} />
          <Path {...p} d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />
        </>
      )}
      {name === 'logout' && <Path {...p} d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h9" />}
      {name === 'plus' && <Path {...p} d="M12 5v14M5 12h14" />}
      {name === 'close' && <Path {...p} d="M6 6l12 12M18 6 6 18" />}
      {name === 'alert' && (
        <>
          <Path {...p} d="M12 4 3 19.5h18z" />
          <Path {...p} d="M12 10v4M12 17h.01" />
        </>
      )}
      {name === 'clip' && <Path {...p} d="m19 11.5-7 7a4.5 4.5 0 0 1-6.4-6.4l7.5-7.5a3 3 0 0 1 4.2 4.2l-7.4 7.4a1.5 1.5 0 0 1-2.1-2.1l6.7-6.7" />}
      {name === 'trend' && <Path {...p} d="m4 16 5-5 4 3.5L20 7.5M15 7.5h5v5" />}
      {name === 'target' && (
        <>
          <Circle {...p} cx={12} cy={12} r={8} />
          <Circle {...p} cx={12} cy={12} r={4} />
          <Circle cx={12} cy={12} r={1.2} fill={color} />
        </>
      )}
      {name === 'user' && (
        <>
          <Circle {...p} cx={12} cy={8.5} r={3.5} />
          <Path {...p} d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
        </>
      )}
    </Svg>
  );
}

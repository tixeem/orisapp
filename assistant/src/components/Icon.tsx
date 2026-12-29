import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'home' | 'chart' | 'book' | 'calendar' | 'mail' | 'check' | 'chevronLeft' | 'chevronRight'
  | 'settings' | 'logout' | 'plus' | 'alert' | 'clip' | 'trend' | 'target' | 'user' | 'close'
  | 'eye' | 'eyeOff' | 'camera' | 'search' | 'lock' | 'clock' | 'pin' | 'shield' | 'users'
  | 'cards' | 'sparkles' | 'edit' | 'trash' | 'bulb' | 'list' | 'refresh' | 'flip'
  | 'image' | 'file' | 'text' | 'key' | 'share' | 'send' | 'reply' | 'compose'
  | 'play' | 'pause' | 'stop' | 'flame' | 'bell' | 'repeat' | 'palette'
  | 'mic' | 'speaker' | 'memory' | 'arrowUp' | 'copy';

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };

/** Petit jeu d'icônes dessinées à la main (trait arrondi). */
export function Icon({ name, size = 22, color = '#fff', strokeWidth = 2 }: Props) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'mic' && (
        <>
          <Rect {...p} x={9} y={3} width={6} height={11} rx={3} />
          <Path {...p} d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
        </>
      )}
      {name === 'speaker' && <Path {...p} d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />}
      {name === 'memory' && <Path {...p} d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z" />}
      {name === 'arrowUp' && <Path {...p} d="M12 19V5m-6 6 6-6 6 6" />}
      {name === 'copy' && (
        <>
          <Rect {...p} x={8} y={8} width={12} height={12} rx={2.5} />
          <Path {...p} d="M16 5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16" />
        </>
      )}
      {name === 'bell' && (
        <>
          <Path {...p} d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" />
          <Path {...p} d="M10 20.5a2.2 2.2 0 0 0 4 0" />
        </>
      )}
      {name === 'repeat' && (
        <>
          <Path {...p} d="M5 11V9.5A3.5 3.5 0 0 1 8.5 6H19m-3-3 3 3-3 3" />
          <Path {...p} d="M19 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5m3 3-3-3 3-3" />
        </>
      )}
      {name === 'palette' && (
        <>
          <Path {...p} d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.1-1.6-1.1-2.6 0-.9.7-1.5 1.6-1.5h2.2a3.5 3.5 0 0 0 3.5-3.6c0-4.2-3.6-7.6-8-7.6z" />
          <Circle cx={8} cy={11} r={1.2} fill={color} />
          <Circle cx={11} cy={7.5} r={1.2} fill={color} />
          <Circle cx={15.5} cy={8.5} r={1.2} fill={color} />
        </>
      )}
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
      {name === 'eye' && (
        <>
          <Path {...p} d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
          <Circle {...p} cx={12} cy={12} r={3} />
        </>
      )}
      {name === 'eyeOff' && (
        <>
          <Path {...p} d="M10 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.3M6.3 7.3C3.9 9 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1.1" />
          <Path {...p} d="M3.5 3.5l17 17M9.9 10a3 3 0 0 0 4.1 4.1" />
        </>
      )}
      {name === 'camera' && (
        <>
          <Path {...p} d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.5-2h5.6l1.5 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
          <Circle {...p} cx={12} cy={12.5} r={3.5} />
        </>
      )}
      {name === 'search' && (
        <>
          <Circle {...p} cx={11} cy={11} r={6.5} />
          <Path {...p} d="m16 16 4 4" />
        </>
      )}
      {name === 'lock' && (
        <>
          <Rect {...p} x={5} y={10.5} width={14} height={10} rx={2.5} />
          <Path {...p} d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle {...p} cx={12} cy={12} r={8.5} />
          <Path {...p} d="M12 7.5V12l3 2" />
        </>
      )}
      {name === 'pin' && (
        <>
          <Path {...p} d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
          <Circle {...p} cx={12} cy={10} r={2.3} />
        </>
      )}
      {name === 'shield' && <Path {...p} d="M12 3.5 5 6v5.5c0 4.4 3 7.9 7 9 4-1.1 7-4.6 7-9V6z" />}
      {name === 'users' && (
        <>
          <Circle {...p} cx={9} cy={9} r={3.2} />
          <Path {...p} d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M15.5 6a3 3 0 0 1 0 6M17.5 14.6c1.6.5 2.7 2 3 4.4" />
        </>
      )}
      {name === 'cards' && (
        <>
          <Rect {...p} x={3.5} y={7} width={13} height={13} rx={2.5} />
          <Path {...p} d="M7.5 4h10a3 3 0 0 1 3 3v10" />
        </>
      )}
      {name === 'sparkles' && (
        <>
          <Path {...p} d="M11 3.5 12.6 8a2 2 0 0 0 1.3 1.3l4.6 1.6-4.6 1.6a2 2 0 0 0-1.3 1.3L11 18.5l-1.6-4.6a2 2 0 0 0-1.3-1.3L3.5 11l4.6-1.6A2 2 0 0 0 9.4 8z" />
          <Path {...p} d="M18.5 15.5v5M16 18h5" />
        </>
      )}
      {name === 'edit' && <Path {...p} d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4" />}
      {name === 'trash' && <Path {...p} d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />}
      {name === 'bulb' && (
        <>
          <Path {...p} d="M9 17.5h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />
        </>
      )}
      {name === 'list' && <Path {...p} d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />}
      {name === 'refresh' && <Path {...p} d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4" />}
      {name === 'image' && (
        <>
          <Rect {...p} x={3.5} y={4.5} width={17} height={15} rx={2.5} />
          <Circle {...p} cx={9} cy={9.5} r={1.6} />
          <Path {...p} d="m4 17 4.5-4.5 3.5 3.5 3-3 5 5" />
        </>
      )}
      {name === 'file' && (
        <>
          <Path {...p} d="M13.5 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8.5z" />
          <Path {...p} d="M13.5 3.5v5h5M9 13h6M9 16.5h4" />
        </>
      )}
      {name === 'text' && <Path {...p} d="M5 6.5h14M5 11h14M5 15.5h9M5 20h6" />}
      {name === 'key' && (
        <>
          <Circle {...p} cx={8} cy={15} r={4} />
          <Path {...p} d="m11 12 8.5-8.5M16 7l2.5 2.5M14 9l2 2" />
        </>
      )}
      {name === 'share' && <Path {...p} d="M12 15V3.5M7.5 8 12 3.5 16.5 8M6 12H5v8.5h14V12h-1" />}
      {name === 'send' && <Path {...p} d="M12 19.5V5M5.5 11.5 12 5l6.5 6.5" />}
      {name === 'reply' && <Path {...p} d="M9.5 6 4 11.5 9.5 17M4.5 11.5H14a6 6 0 0 1 6 6v1" />}
      {name === 'compose' && <Path {...p} d="M12 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V12M17.8 3.7a1.8 1.8 0 0 1 2.5 2.5L12.5 14 9 15l1-3.5z" />}
      {name === 'play' && <Path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z" fill={color} />}
      {name === 'pause' && (
        <>
          <Rect x={6} y={4.5} width={4.2} height={15} rx={1.3} fill={color} />
          <Rect x={13.8} y={4.5} width={4.2} height={15} rx={1.3} fill={color} />
        </>
      )}
      {name === 'stop' && <Rect x={6} y={6} width={12} height={12} rx={2.5} fill={color} />}
      {name === 'flame' && <Path {...p} d="M12 21a6.5 6.5 0 0 0 6.5-6.5c0-4-3.5-6-4-10.5-2.5 1.5-4 4-3.5 6.5-1-.5-2-1.5-2.3-3C7 9 5.5 11.5 5.5 14.5A6.5 6.5 0 0 0 12 21z" />}
      {name === 'flip' && <Path {...p} d="M7 7h11l-3-3M17 17H6l3 3" />}
    </Svg>
  );
}

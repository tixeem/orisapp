import { SymbolView, SymbolViewProps } from 'expo-symbols';
import React from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Les icônes d'Apple (SF Symbols). Le dessin en dessous prend le relais là où elles n'existent pas. */
const SYMBOLS = {
  memory: 'brain', settings: 'gearshape.fill', mic: 'mic.fill', speaker: 'speaker.wave.2.fill', key: 'key.fill', trash: 'trash',
  plus: 'plus', close: 'xmark', check: 'checkmark', chevronRight: 'chevron.right', alert: 'exclamationmark.triangle.fill',
  arrowUp: 'arrow.up', logout: 'rectangle.portrait.and.arrow.right', weather: 'cloud.sun.fill', bell: 'bell.fill', news: 'newspaper.fill',
  music: 'music.note', bolt: 'bolt.fill', compose: 'square.and.pencil', hands: 'hand.raised.fill', app: 'arrow.up.forward.app.fill', copy: 'doc.on.doc',
  globe: 'globe', bubble: 'bubble.left.and.bubble.right.fill',
} as const satisfies Record<string, SymbolViewProps['name']>;

export type IconName = keyof typeof SYMBOLS;

type Props = { name: IconName; size?: number; color?: string; weight?: 'regular' | 'medium' | 'semibold' | 'bold' };
const STROKE = { regular: 1.7, medium: 1.9, semibold: 2.2, bold: 2.7 };

export function Icon({ name, size = 22, color = '#FFFFFF', weight = 'medium' }: Props) {
  if (Platform.OS === 'ios') return <SymbolView name={SYMBOLS[name]} size={size} tintColor={color} weight={weight} />;
  return <Drawn name={name} size={size} color={color} stroke={STROKE[weight]} />;
}

function Drawn({ name, size, color, stroke }: { name: IconName; size: number; color: string; stroke: number }) {
  const p = { stroke: color, strokeWidth: stroke, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const full = { ...p, fill: color };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'memory' && <Path {...p} d="M12 5.2v13.6M12 6.6A2.8 2.8 0 0 0 6.6 7 3 3 0 0 0 4.6 11.4 3.2 3.2 0 0 0 6 16.6 3 3 0 0 0 12 17.4M12 6.6A2.8 2.8 0 0 1 17.4 7a3 3 0 0 1 2 4.4 3.2 3.2 0 0 1-1.4 5.2 3 3 0 0 1-6 .8M8.4 11.2h1.4M15.6 11.2h-1.4" />}
      {name === 'settings' && (
        <>
          <Path {...p} d="M4 7h9M18 7h2M4 17h2M11 17h9" />
          <Circle {...p} cx={15.5} cy={7} r={2.4} />
          <Circle {...p} cx={8.5} cy={17} r={2.4} />
        </>
      )}
      {name === 'mic' && (
        <>
          <Rect {...full} x={9.2} y={3.2} width={5.6} height={11} rx={2.8} />
          <Path {...p} d="M5.8 11.6a6.2 6.2 0 0 0 12.4 0M12 17.8v3" />
        </>
      )}
      {name === 'speaker' && (
        <>
          <Path {...full} d="M4 9.7v4.6h3.2l4.3 3.7V6L7.2 9.7z" />
          <Path {...p} d="M15 9.2a4 4 0 0 1 0 5.6M17.8 6.6a7.7 7.7 0 0 1 0 10.8" />
        </>
      )}
      {name === 'key' && <Path {...p} d="M14.5 9.5a4.5 4.5 0 1 0-3.2 4.3l1.4 1.4h2v2h2v2h3v-2.8l-5.6-5.6a4.5 4.5 0 0 0 .4-1.3zM9 8.6h.01" />}
      {name === 'trash' && <Path {...p} d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2h9.2L17.5 7M10.2 11v4.6M13.8 11v4.6" />}
      {name === 'plus' && <Path {...p} d="M12 5v14M5 12h14" />}
      {name === 'close' && <Path {...p} d="M6.5 6.5l11 11M17.5 6.5l-11 11" />}
      {name === 'check' && <Path {...p} d="M5 12.6l4.6 4.6L19 7.4" />}
      {name === 'chevronRight' && <Path {...p} d="M9.5 5.5L16 12l-6.5 6.5" />}
      {name === 'alert' && <Path {...p} d="M12 4.2L21 19.6H3zM12 10v4.4M12 16.9h.01" />}
      {name === 'arrowUp' && <Path {...p} d="M12 19V5.4M6 11.2l6-6 6 6" />}
      {name === 'logout' && <Path {...p} d="M10 4.5H6.5a1.5 1.5 0 0 0-1.5 1.5v12a1.5 1.5 0 0 0 1.5 1.5H10M15 8l4 4-4 4M19 12h-9" />}
      {name === 'weather' && (
        <>
          <Path {...p} d="M8.2 3.4v1.3M3.6 8h1.3M5 4.8l.9.9M11.5 4.8l-.9.9M5.7 9.8A3 3 0 1 1 11 7" />
          <Path {...full} d="M9 19.4a3.6 3.6 0 0 1-.4-7.2 5 5 0 0 1 9.5 1.2 3 3 0 0 1-.4 6z" />
        </>
      )}
      {name === 'bell' && (
        <>
          <Path {...full} d="M6.2 16.4V11a5.8 5.8 0 0 1 11.6 0v5.4l1.5 1.4H4.7z" />
          <Path {...p} d="M10 20.6a2.2 2.2 0 0 0 4 0" />
        </>
      )}
      {name === 'news' && <Path {...p} d="M4 5.5h12.5V18a1.5 1.5 0 0 0 1.5 1.5H5.5A1.5 1.5 0 0 1 4 18zM16.5 9.5H20V18a1.5 1.5 0 0 1-3 0M7 9h6.5M7 12.4h6.5M7 15.8h4" />}
      {name === 'music' && (
        <>
          <Path {...p} d="M9 17.4V5.6l10-2v11.6" />
          <Circle {...full} cx={6.7} cy={17.4} r={2.3} />
          <Circle {...full} cx={16.7} cy={15.2} r={2.3} />
        </>
      )}
      {name === 'bolt' && <Path {...full} d="M13.2 3L5.5 13.4h5.2L9.8 21l8.7-11h-5.6z" />}
      {name === 'compose' && <Path {...p} d="M12 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19h11a1.5 1.5 0 0 0 1.5-1.5V12M10 14l.6-2.8L18.2 3.6l2.2 2.2-7.6 7.6z" />}
      {name === 'hands' && <Path {...p} d="M8 12.5V6a1.4 1.4 0 0 1 2.8 0v5M10.8 10.6V4.4a1.4 1.4 0 0 1 2.8 0v6.2M13.6 10.8V6a1.4 1.4 0 0 1 2.8 0v8.4a6 6 0 0 1-6 6c-2.6 0-4-1.4-5-3.2l-2-3.7a1.4 1.4 0 0 1 2.4-1.4L8 14.6" />}
      {name === 'app' && <Path {...p} d="M13 5H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6M10.5 13.5L19 5M14.5 4.8h4.7v4.7" />}
      {name === 'copy' && <Path {...p} d="M9.5 8.5h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM15.5 5.5v-.1a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h.1" />}
      {name === 'globe' && <Path {...p} d="M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4zM4 12h16M12 3.8c2.4 2.4 3.4 5.2 3.4 8.2s-1 5.8-3.4 8.2c-2.4-2.4-3.4-5.2-3.4-8.2s1-5.8 3.4-8.2z" />}
      {name === 'bubble' && <Path {...p} d="M5 5h10a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 15 14H9l-3.5 3v-3H5a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 5 5zM19.5 9v8.5h-1V20l-3-2.5H11" />}
    </Svg>
  );
}

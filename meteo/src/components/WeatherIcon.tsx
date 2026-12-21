import React from 'react';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';
import { kindOf } from '../api/meteo';

const SUN = '#FFD60A';
const MOON = '#E9EEF7';
const CLOUD = '#F2F5FA';
const CLOUD_DARK = '#B9C2CF';
const DROP = '#5AC8FA';

const CLOUD_PATH = 'M7.2 19.5h10.6a4.2 4.2 0 0 0 .7-8.34A6.2 6.2 0 0 0 6.6 12.2a3.7 3.7 0 0 0 .6 7.3z';

function Sun({ cx = 12, cy = 12, r = 4.6, rays = true }: { cx?: number; cy?: number; r?: number; rays?: boolean }) {
  return (
    <G>
      {rays && Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return (
          <Line
            key={i}
            x1={cx + Math.cos(a) * (r + 2.2)} y1={cy + Math.sin(a) * (r + 2.2)}
            x2={cx + Math.cos(a) * (r + 4.2)} y2={cy + Math.sin(a) * (r + 4.2)}
            stroke={SUN} strokeWidth={1.8} strokeLinecap="round"
          />
        );
      })}
      <Circle cx={cx} cy={cy} r={r} fill={SUN} />
    </G>
  );
}

function Moon({ dx = 0, dy = 0, s = 1 }: { dx?: number; dy?: number; s?: number }) {
  return (
    <Path
      transform={`translate(${dx} ${dy}) scale(${s})`}
      d="M14.5 3.5a8.5 8.5 0 1 0 6 13.9A7 7 0 0 1 14.5 3.5z"
      fill={MOON}
    />
  );
}

/** Icône météo en couleurs, dessinée à la main. */
export function WeatherIcon({ code, isDay = true, size = 28 }: { code: number; isDay?: boolean; size?: number }) {
  const k = kindOf(code);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {k === 'clear' && (isDay ? <Sun /> : <Moon />)}
      {k === 'partly' && (
        <>
          {isDay ? <Sun cx={8.5} cy={8} r={3.6} /> : <Moon dx={-1} dy={-1.5} s={0.68} />}
          <Path d={CLOUD_PATH} fill={CLOUD} transform="translate(1.5 0.5) scale(0.92)" />
        </>
      )}
      {k === 'cloudy' && (
        <>
          <Path d={CLOUD_PATH} fill={CLOUD_DARK} transform="translate(-3 -4) scale(0.85)" />
          <Path d={CLOUD_PATH} fill={CLOUD} transform="translate(0.5 0)" />
        </>
      )}
      {k === 'fog' && (
        <>
          <Path d={CLOUD_PATH} fill={CLOUD_DARK} transform="translate(0 -5)" />
          {[15.5, 18.5, 21.5].map((y, i) => (
            <Line key={y} x1={4 + i} y1={y} x2={20 - i * 2} y2={y} stroke={CLOUD} strokeWidth={1.8} strokeLinecap="round" />
          ))}
        </>
      )}
      {(k === 'rain' || k === 'drizzle') && (
        <>
          <Path d={CLOUD_PATH} fill={CLOUD} transform="translate(0 -5)" />
          {(k === 'rain' ? [7.5, 11.5, 15.5] : [8.5, 14.5]).map((x) => (
            <Line key={x} x1={x} y1={17.5} x2={x - 1.4} y2={k === 'rain' ? 22 : 20.5} stroke={DROP} strokeWidth={1.9} strokeLinecap="round" />
          ))}
        </>
      )}
      {k === 'snow' && (
        <>
          <Path d={CLOUD_PATH} fill={CLOUD} transform="translate(0 -5)" />
          {[[7.5, 18.5], [12, 20.5], [16.5, 18.5]].map(([x, y]) => (
            <Circle key={x} cx={x} cy={y} r={1.4} fill="#FFFFFF" />
          ))}
        </>
      )}
      {k === 'storm' && (
        <>
          <Path d={CLOUD_PATH} fill={CLOUD_DARK} transform="translate(0 -5)" />
          <Path d="M12.8 13.5 9.6 18.4h2.6l-1.3 4.1 4-5.6h-2.7l1.4-3.4z" fill={SUN} />
        </>
      )}
    </Svg>
  );
}

/* ---------- Icônes d'interface ---------- */

export type UiIconName = 'list' | 'location' | 'search' | 'close' | 'plus' | 'trash' | 'drop' | 'wind' | 'sun' | 'thermo' | 'gauge' | 'eye' | 'sunrise' | 'umbrella' | 'calendar' | 'clock' | 'humidity';

export function UiIcon({ name, size = 18, color = '#FFFFFF' }: { name: UiIconName; size?: number; color?: string }) {
  const p = { stroke: color, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'list' && <Path {...p} d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.2 6.5h.1M4.2 12h.1M4.2 17.5h.1" strokeWidth={2.2} />}
      {name === 'location' && <Path d="M20.5 3.5 3.8 10.4c-.8.3-.7 1.4.1 1.6l6.6 1.5 1.5 6.6c.2.8 1.3.9 1.6.1z" fill={color} />}
      {name === 'search' && <Path {...p} d="M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l4.5 4.5" />}
      {name === 'close' && <Path {...p} d="M6 6l12 12M18 6 6 18" />}
      {name === 'plus' && <Path {...p} d="M12 5v14M5 12h14" />}
      {name === 'trash' && <Path {...p} d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" />}
      {name === 'drop' && <Path {...p} d="M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0c0-4.2 6-10.5 6-10.5z" />}
      {name === 'humidity' && <Path {...p} d="M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0c0-4.2 6-10.5 6-10.5zM9.5 15a2.5 2.5 0 0 0 2.5 2.5" />}
      {name === 'wind' && <Path {...p} d="M3.5 9h10a3 3 0 1 0-3-3M3.5 15h14a3 3 0 1 1-3 3M3.5 12h7" />}
      {name === 'sun' && <Path {...p} d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />}
      {name === 'thermo' && <Path {...p} d="M10 13.8V5a2 2 0 1 1 4 0v8.8a4 4 0 1 1-4 0z" />}
      {name === 'gauge' && <Path {...p} d="M4 17a8 8 0 1 1 16 0M12 17l3.5-5" />}
      {name === 'eye' && <Path {...p} d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />}
      {name === 'sunrise' && <Path {...p} d="M5 17a7 7 0 0 1 14 0M2.5 20.5h19M12 3.5v4M9.5 6 12 3.5 14.5 6" />}
      {name === 'umbrella' && <Path {...p} d="M3 12a9 9 0 0 1 18 0zM12 12v6.5a2 2 0 0 1-4 0M12 3v0" />}
      {name === 'calendar' && <Path {...p} d="M5 6h14v14H5zM5 10h14M9 3.5V7M15 3.5V7" />}
      {name === 'clock' && <Path {...p} d="M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2" />}
    </Svg>
  );
}

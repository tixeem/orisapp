import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Platform, RefreshControl, ScrollView, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import {
  cityNow, dayName, deg, Forecast, hhmm, labelOf, localMs, summary, tempColor, uvLevel, windDirName,
} from '../api/meteo';
import { router } from 'expo-router';
import { Section, SectionId, SECTIONS } from '../store/layout';
import { usePlaces } from '../store/places';
import { FadeIn, PressScale, useAnimatedNumber } from './motion';
import { UiIcon, UiIconName, WeatherIcon } from './WeatherIcon';

export const W = 'rgba(255,255,255,'; // préfixe pour les blancs transparents
const soft = `${W}0.62)`;

/* ---------- Briques ---------- */

export function T({ children, size = 16, weight = '400', color = '#FFFFFF', style, lines }: {
  children: React.ReactNode; size?: number; weight?: TextStyle['fontWeight']; color?: string; style?: TextStyle | TextStyle[]; lines?: number;
}) {
  return (
    <Text numberOfLines={lines} style={[{ fontSize: size, fontWeight: weight, color, fontVariant: ['tabular-nums'] }, s.shadow, style as TextStyle]}>
      {children}
    </Text>
  );
}

export function Glass({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return (
    <View style={[s.glass, style]}>
      <BlurView intensity={Platform.OS === 'ios' ? 28 : 18} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,20,40,0.12)' }]} />
      {children}
    </View>
  );
}

function CardTitle({ icon, children }: { icon: UiIconName; children: React.ReactNode }) {
  return (
    <View style={s.cardTitle}>
      <UiIcon name={icon} size={13} color={soft} />
      <T size={12} weight="600" color={soft} style={{ letterSpacing: 0.4 }}>{children}</T>
    </View>
  );
}

/* ---------- Vue d'une ville ---------- */

export function CityView({ name, gps, f, refreshing, onRefresh, error, topColor }: {
  name: string; gps?: boolean; f: Forecast; refreshing: boolean; onRefresh: () => unknown; error?: string | null; topColor: string;
}) {
  void refreshing;
  const insets = useSafeAreaInsets();
  const [y] = useState(() => new Animated.Value(0));
  const today = f.days[0];
  const temp = useAnimatedNumber(f.current.temp, 1100);
  const { layout } = usePlaces();

  // iOS laisse parfois la page décalée vers le bas après « tirer pour actualiser »
  // (chargement trop rapide, ou doigt encore posé). On garde l'indicateur au moins
  // 700 ms, puis on remet la page en place si besoin (même correctif que dans Oris).
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offsetY = useRef(0);
  const dragging = useRef(false);
  const [pulling, setPulling] = useState(false);
  const settle = useCallback(() => {
    setTimeout(() => {
      if (!dragging.current && offsetY.current < 0) scrollRef.current?.scrollTo({ y: 0, animated: true });
    }, 350);
  }, []);
  const handleRefresh = useCallback(async () => {
    setPulling(true);
    const started = Date.now();
    try {
      await onRefresh();
    } finally {
      const wait = Math.max(0, 700 - (Date.now() - started));
      setTimeout(() => {
        setPulling(false);
        settle();
      }, wait);
    }
  }, [onRefresh, settle]);
  const bigOpacity = y.interpolate({ inputRange: [0, 110], outputRange: [1, 0], extrapolate: 'clamp' });
  const smallOpacity = y.interpolate({ inputRange: [90, 140], outputRange: [0, 1], extrapolate: 'clamp' });

  return (
    <View style={{ flex: 1 }}>
      {/* Bandeau compact qui apparaît en défilant */}
      <Animated.View pointerEvents="none" style={[s.compact, { paddingTop: insets.top + 6, opacity: smallOpacity }]}>
        <LinearGradient colors={[topColor, topColor, `${topColor}00`]} locations={[0, 0.7, 1]} style={StyleSheet.absoluteFill} />
        <T size={20} weight="600">{name}</T>
        <T size={14} color={soft}>{deg(f.current.temp)} | {labelOf(f.current.code, f.current.isDay)}</T>
      </Animated.View>

      <Animated.ScrollView
        ref={scrollRef}
        // La zone qui défile commence sous la barre d'état : l'indicateur de
        // chargement n'est plus caché sous la Dynamic Island.
        style={{ flex: 1, marginTop: insets.top }}
        contentContainerStyle={{ paddingTop: 36, paddingBottom: insets.bottom + 90, paddingHorizontal: 16 }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], {
          useNativeDriver: true,
          listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => { offsetY.current = e.nativeEvent.contentOffset.y; },
        })}
        onScrollBeginDrag={() => { dragging.current = true; }}
        onScrollEndDrag={() => { dragging.current = false; if (!pulling) settle(); }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={handleRefresh} tintColor="#FFFFFF" />}
      >
        {/* En-tête */}
        <Animated.View style={{ marginBottom: 34, opacity: bigOpacity }}>
        <FadeIn style={{ alignItems: 'center' }}>
          {gps && name !== 'Ma position' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <UiIcon name="location" size={11} color={soft} />
              <T size={12} weight="700" color={soft} style={{ letterSpacing: 0.6 }}>MA POSITION</T>
            </View>
          ) : null}
          <T size={32} weight="500" lines={1} style={{ marginTop: 2 }}>{name}</T>
          <T size={98} weight="200" style={{ lineHeight: 108, marginLeft: 22, letterSpacing: -2 }}>{deg(temp ?? f.current.temp)}</T>
          <T size={19} weight="500" color={`${W}0.9)`}>{labelOf(f.current.code, f.current.isDay)}</T>
          {today ? <T size={19} weight="500" style={{ marginTop: 2 }}>Max. {deg(today.max)}  Min. {deg(today.min)}</T> : null}
        </FadeIn>
        </Animated.View>

        {error ? (
          <Glass style={{ padding: 12, marginBottom: 10 }}>
            <T size={13} color={soft}>Hors connexion : dernières données de {new Date(f.fetchedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.</T>
          </Glass>
        ) : null}

        {blocks(layout).map((b, i) => (
          <FadeIn key={b.key} delay={80 + i * 60}>
            {b.kind === 'tiles' ? <Tiles f={f} ids={b.ids} />
              : b.id === 'heures' ? <Hourly f={f} />
              : b.id === 'pluie' ? <RainSoon f={f} />
              : <Daily f={f} />}
          </FadeIn>
        ))}

        <PressScale onPress={() => router.push('/reglages')} style={s.editBtn}>
          <UiIcon name="list" size={14} />
          <T size={14} weight="600">Modifier l&apos;accueil</T>
        </PressScale>

        <T size={12} color={`${W}0.5)`} style={{ textAlign: 'center', marginTop: 18 }}>
          Données météo : Open-Meteo · mises à jour à {new Date(f.fetchedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
        </T>
      </Animated.ScrollView>
    </View>
  );
}

/** Regroupe les tuiles qui se suivent dans une même grille. */
type Block = { key: string; kind: 'card'; id: SectionId } | { key: string; kind: 'tiles'; ids: SectionId[] };
function blocks(layout: Section[]): Block[] {
  const out: Block[] = [];
  for (const sec of layout) {
    if (!sec.on) continue;
    const last = out[out.length - 1];
    if (SECTIONS[sec.id].tile) {
      if (last?.kind === 'tiles') last.ids.push(sec.id);
      else out.push({ key: `t-${sec.id}`, kind: 'tiles', ids: [sec.id] });
    } else {
      out.push({ key: sec.id, kind: 'card', id: sec.id });
    }
  }
  return out;
}

/* ---------- Heure par heure ---------- */

type HourItem = { key: string; label: string; code?: number; isDay?: boolean; temp?: string; prob?: number; event?: 'sunrise' | 'sunset' };

function useMinute() {
  const [m, setM] = useState(() => Math.floor(Date.now() / 60_000));
  React.useEffect(() => {
    const t = setInterval(() => setM(Math.floor(Date.now() / 60_000)), 20_000);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') setM(Math.floor(Date.now() / 60_000)); });
    return () => { clearInterval(t); sub.remove(); };
  }, []);
  return m;
}

function Hourly({ f }: { f: Forecast }) {
  const minute = useMinute();
  const items = useMemo<HourItem[]>(() => {
    void minute;
    const now = cityNow(f);
    let i0 = f.hours.findIndex((h) => localMs(h.time) > now) - 1;
    if (i0 < 0) i0 = 0;
    const slice = f.hours.slice(i0, i0 + 25);
    if (!slice.length) return [];
    const start = localMs(slice[0].time);
    const end = localMs(slice[slice.length - 1].time);
    const list: (HourItem & { t: number })[] = slice.map((h, i) => ({
      key: h.time, t: localMs(h.time),
      label: i === 0 ? 'Maint.' : `${parseInt(hhmm(h.time), 10)} h`,
      code: i === 0 ? f.current.code : h.code,
      isDay: i === 0 ? f.current.isDay : h.isDay,
      temp: deg(i === 0 ? f.current.temp : h.temp),
      prob: h.prob,
    }));
    for (const d of f.days) {
      for (const ev of ['sunrise', 'sunset'] as const) {
        const t = d[ev] ? localMs(d[ev]) : NaN;
        if (t > Math.max(start, now) && t < end) {
          list.push({ key: ev + d.date, t, label: hhmm(d[ev]), event: ev, temp: ev === 'sunrise' ? 'Lever' : 'Coucher' });
        }
      }
    }
    return list.sort((a, b) => a.t - b.t);
  }, [f, minute]);

  return (
    <Glass style={{ marginBottom: 10 }}>
      <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10 }}>
        <T size={15} weight="500" style={{ lineHeight: 20 }}>{summary(f)}</T>
      </View>
      <View style={s.sep} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 8, paddingVertical: 12 }}>
        {items.map((h, i) => (
          <View key={h.key} style={{ width: 56, alignItems: 'center' }}>
            <T size={14} weight={i === 0 ? '700' : '500'}>{h.label}</T>
            <View style={{ height: 44, alignItems: 'center', justifyContent: 'center' }}>
              {h.event ? <SunEvent up={h.event === 'sunrise'} /> : <WeatherIcon code={h.code!} isDay={h.isDay} size={28} />}
            </View>
            {h.prob != null && h.prob >= 20 && !h.event ? (
              <T size={11} weight="700" color="#7FD3FF" style={{ marginTop: -6, marginBottom: 2 }}>{Math.round(h.prob / 10) * 10} %</T>
            ) : <View style={{ height: 13 }} />}
            <T size={h.event ? 13 : 18} weight="500">{h.temp}</T>
          </View>
        ))}
      </ScrollView>
    </Glass>
  );
}

function SunEvent({ up }: { up: boolean }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24">
      <Path d="M6 17a6 6 0 0 1 12 0z" fill="#FFD60A" />
      <Line x1={3} y1={19} x2={21} y2={19} stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" />
      <Path d={up ? 'M12 3.5v5M9.6 6 12 3.5 14.4 6' : 'M12 3.5v5M9.6 6 12 8.5 14.4 6'} stroke="#FFFFFF" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/* ---------- Pluie dans les 2 h ---------- */

function RainSoon({ f }: { f: Forecast }) {
  const now = cityNow(f);
  const next = f.quarter.filter((q) => localMs(q.time) + 15 * 60_000 > now).slice(0, 8);
  const total = next.reduce((n, q) => n + q.mm, 0);
  if (next.length < 4 || total < 0.1) return null;
  const max = Math.max(1, ...next.map((q) => q.mm));
  const first = next.findIndex((q) => q.mm >= 0.1);
  const raining = first === 0;
  const stop = raining ? next.findIndex((q) => q.mm < 0.1) : -1;
  const text = raining
    ? stop > 0 ? `Pluie, arrêt prévu vers ${hhmm(next[stop].time)}.` : 'Pluie pendant les 2 prochaines heures.'
    : `Pluie attendue vers ${hhmm(next[first].time)}.`;
  return (
    <Glass style={{ marginBottom: 10, padding: 14 }}>
      <CardTitle icon="umbrella">PLUIE DANS LES 2 H</CardTitle>
      <T size={16} weight="500" style={{ marginTop: 8 }}>{text}</T>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 56, gap: 6, marginTop: 12 }}>
        {next.map((q) => (
          <View key={q.time} style={{ flex: 1, height: Math.max(3, (q.mm / max) * 56), borderRadius: 4, backgroundColor: q.mm >= 0.1 ? '#5AC8FA' : `${W}0.2)` }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        {['Maint.', '30 min', '1 h', '1 h 30'].map((l) => <T key={l} size={11} color={soft}>{l}</T>)}
      </View>
    </Glass>
  );
}

/* ---------- 10 jours ---------- */

function Daily({ f }: { f: Forecast }) {
  const lo = Math.min(...f.days.map((d) => d.min));
  const hi = Math.max(...f.days.map((d) => d.max));
  const span = Math.max(1, hi - lo);
  return (
    <Glass style={{ marginBottom: 10, paddingHorizontal: 14, paddingTop: 12 }}>
      <CardTitle icon="calendar">PRÉVISIONS SUR {f.days.length} JOURS</CardTitle>
      {f.days.map((d, i) => {
        const a = (d.min - lo) / span;
        const b = (d.max - lo) / span;
        const cur = i === 0 ? (f.current.temp - lo) / span : null;
        return (
          <View key={d.date}>
            <View style={s.sep} />
            <View style={s.dayRow}>
              <T size={17} weight="500" style={{ width: 98 }} lines={1}>{dayName(d.date, i)}</T>
              <View style={{ width: 40, alignItems: 'center' }}>
                <WeatherIcon code={d.code} size={26} />
                {d.prob >= 30 ? <T size={10} weight="700" color="#7FD3FF">{Math.round(d.prob / 10) * 10} %</T> : null}
              </View>
              <T size={17} weight="500" color={soft} style={{ width: 40, textAlign: 'right' }}>{deg(d.min)}</T>
              <View style={s.track}>
                <LinearGradient
                  colors={[tempColor(d.min), tempColor(d.max)]}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={{ position: 'absolute', top: 0, bottom: 0, left: `${a * 100}%`, width: `${Math.max(4, (b - a) * 100)}%`, borderRadius: 3 }}
                />
                {cur != null ? (
                  <View style={[s.curDot, { left: `${Math.min(1, Math.max(0, cur)) * 100}%` }]} />
                ) : null}
              </View>
              <T size={17} weight="500" style={{ width: 38, textAlign: 'right' }}>{deg(d.max)}</T>
            </View>
          </View>
        );
      })}
    </Glass>
  );
}

/* ---------- Tuiles de détails ---------- */

function Tile({ icon, title, children }: { icon: UiIconName; title: string; children: React.ReactNode }) {
  return (
    <Glass style={{ flexBasis: '48%', flexGrow: 1, minHeight: 168, padding: 14 }}>
      <CardTitle icon={icon}>{title}</CardTitle>
      <View style={{ flex: 1, marginTop: 8 }}>{children}</View>
    </Glass>
  );
}

function Tiles({ f, ids }: { f: Forecast; ids: SectionId[] }) {
  const c = f.current;
  const today = f.days[0];
  const tomorrow = f.days[1];
  const now = cityNow(f);
  const hourNow = f.hours.find((h) => localMs(h.time) + 3600_000 > now);
  const visKm = (hourNow?.visibility ?? 0) / 1000;
  const feelsText = Math.abs(c.feels - c.temp) < 2
    ? 'Semblable à la température réelle.'
    : c.feels < c.temp ? 'Le vent fait paraître plus froid.' : "L'humidité fait paraître plus chaud.";

  const all: Partial<Record<SectionId, React.ReactNode>> = {
    uv: (
      <Tile icon="sun" title="INDICE UV">
        <T size={34} weight="500">{Math.round(c.uv)}</T>
        <T size={18} weight="600">{uvLevel(c.uv)}</T>
        <View style={{ height: 6, borderRadius: 3, marginTop: 12, overflow: 'visible' }}>
          <LinearGradient colors={['#5BD68A', '#FFD60A', '#FF9F0A', '#FF453A', '#BF5AF2']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: 3 }} />
          <View style={[s.curDot, { left: `${Math.min(1, c.uv / 11) * 100}%`, top: -1 }]} />
        </View>
        <T size={13} color={soft} style={{ marginTop: 'auto' }}>Max. aujourd&apos;hui : {Math.round(today?.uv ?? 0)}</T>
      </Tile>
    ),

    soleil: <SunTile f={f} now={now} />,

    vent: (
      <Tile icon="wind" title="VENT">
        <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center' }}>
          <Compass dir={c.windDir} speed={c.wind} />
        </View>
        <T size={13} color={soft}>Rafales {Math.round(c.gusts)} km/h · {windDirName(c.windDir)}</T>
      </Tile>
    ),

    precip: (
      <Tile icon="drop" title="PRÉCIPITATIONS">
        <T size={34} weight="500">{(today?.rain ?? 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} mm</T>
        <T size={18} weight="600">aujourd&apos;hui</T>
        <T size={13} color={soft} style={{ marginTop: 'auto' }}>
          {tomorrow ? (tomorrow.rain >= 0.1 ? `${tomorrow.rain.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} mm prévus demain.` : 'Pas de pluie prévue demain.') : ''}
        </T>
      </Tile>
    ),

    ressenti: (
      <Tile icon="thermo" title="RESSENTI">
        <T size={34} weight="500">{deg(c.feels)}</T>
        <T size={13} color={soft} style={{ marginTop: 'auto' }}>{feelsText}</T>
      </Tile>
    ),

    humidite: (
      <Tile icon="humidity" title="HUMIDITÉ">
        <T size={34} weight="500">{Math.round(c.humidity)} %</T>
        <T size={13} color={soft} style={{ marginTop: 'auto' }}>Point de rosée de {deg(c.dew)} actuellement.</T>
      </Tile>
    ),

    visibilite: (
      <Tile icon="eye" title="VISIBILITÉ">
        <T size={34} weight="500">{visKm >= 10 ? Math.round(visKm) : visKm.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km</T>
        <T size={13} color={soft} style={{ marginTop: 'auto' }}>
          {visKm >= 20 ? 'Parfaitement dégagé.' : visKm >= 8 ? 'Bonne visibilité.' : visKm >= 2 ? 'Visibilité réduite.' : 'Très faible visibilité.'}
        </T>
      </Tile>
    ),

    pression: (
      <Tile icon="gauge" title="PRESSION">
        <Pressure hpa={c.pressure} />
      </Tile>
    ),
  };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
      {ids.map((id) => <React.Fragment key={id}>{all[id]}</React.Fragment>)}
    </View>
  );
}

function SunTile({ f, now }: { f: Forecast; now: number }) {
  const today = f.days[0];
  const tomorrow = f.days[1];
  if (!today?.sunrise) return null;
  const rise = localMs(today.sunrise);
  const set = localMs(today.sunset);
  const beforeSet = now < set;
  const title = now < rise ? 'LEVER' : beforeSet ? 'COUCHER' : 'LEVER';
  const big = now < rise ? hhmm(today.sunrise) : beforeSet ? hhmm(today.sunset) : hhmm(tomorrow?.sunrise ?? today.sunrise);
  const small = now < rise || !beforeSet ? `Coucher : ${hhmm(today.sunset)}` : `Lever : ${hhmm(today.sunrise)}`;
  const p = Math.min(1, Math.max(0, (now - rise) / (set - rise)));
  const w = 130;
  const h = 46;
  // Arc de la course du soleil (demi-ellipse)
  const sx = 4 + p * (w - 8);
  const sy = h - 4 - Math.sin(p * Math.PI) * (h - 10);
  const day = now >= rise && now <= set;
  return (
    <Tile icon="sunrise" title={title}>
      <T size={30} weight="500">{big}</T>
      <Svg width="100%" height={h + 6} viewBox={`0 0 ${w} ${h + 6}`} style={{ marginTop: 6 }}>
        <Path d={`M4 ${h - 4} Q ${w / 2} ${-h + 16} ${w - 4} ${h - 4}`} stroke={`${W}0.35)`} strokeWidth={1.6} fill="none" />
        <Line x1={0} y1={h - 4} x2={w} y2={h - 4} stroke={`${W}0.3)`} strokeWidth={1} />
        {day ? <Circle cx={sx} cy={sy} r={5} fill="#FFD60A" stroke="#FFFFFF" strokeWidth={1.5} /> : null}
      </Svg>
      <T size={13} color={soft} style={{ marginTop: 'auto' }}>{small}</T>
    </Tile>
  );
}

function Compass({ dir, speed }: { dir: number; speed: number }) {
  const size = 96;
  const c = size / 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle cx={c} cy={c} r={c - 4} stroke={`${W}0.25)`} strokeWidth={1} fill="none" />
      {Array.from({ length: 36 }, (_, i) => {
        const a = (i * 10 * Math.PI) / 180;
        const major = i % 9 === 0;
        return (
          <Line key={i} x1={c + Math.sin(a) * (c - 4)} y1={c - Math.cos(a) * (c - 4)} x2={c + Math.sin(a) * (c - (major ? 10 : 7))} y2={c - Math.cos(a) * (c - (major ? 10 : 7))} stroke={`${W}${major ? 0.8 : 0.3})`} strokeWidth={1} />
        );
      })}
      {[['N', 0], ['E', 90], ['S', 180], ['O', 270]].map(([l, a]) => {
        const r = ((a as number) * Math.PI) / 180;
        return (
          <SvgText fontFamily="Helvetica" key={l as string} x={c + Math.sin(r) * (c - 17)} y={c - Math.cos(r) * (c - 17) + 4} fontSize={10} fontWeight="700" fill={`${W}0.75)`} textAnchor="middle">{l}</SvgText>
        );
      })}
      {/* Flèche : le vent souffle VERS dir + 180° */}
      <G rotation={dir + 180} origin={`${c}, ${c}`}>
        <Line x1={c} y1={c + 26} x2={c} y2={c - 22} stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" />
        <Path d={`M${c - 5} ${c - 18} L${c} ${c - 28} L${c + 5} ${c - 18}z`} fill="#FFFFFF" />
        <Circle cx={c} cy={c + 26} r={2.6} fill="#FFFFFF" />
      </G>
      <Circle cx={c} cy={c} r={15} fill="rgba(20,30,50,0.85)" />
      <SvgText fontFamily="Helvetica" x={c} y={c + 2} fontSize={13} fontWeight="700" fill="#FFFFFF" textAnchor="middle">{Math.round(speed)}</SvgText>
      <SvgText fontFamily="Helvetica" x={c} y={c + 11} fontSize={7} fill={`${W}0.7)`} textAnchor="middle">km/h</SvgText>
    </Svg>
  );
}

function Pressure({ hpa }: { hpa: number }) {
  const size = 100;
  const c = size / 2;
  const min = 960;
  const max = 1060;
  const p = Math.min(1, Math.max(0, (hpa - min) / (max - min)));
  const a0 = -135;
  const ang = ((a0 + p * 270) * Math.PI) / 180;
  return (
    <View style={{ alignItems: 'center', flex: 1, justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        {Array.from({ length: 41 }, (_, i) => {
          const a = ((a0 + (i / 40) * 270) * Math.PI) / 180;
          return (
            <Line key={i} x1={c + Math.sin(a) * (c - 4)} y1={c - Math.cos(a) * (c - 4)} x2={c + Math.sin(a) * (c - 11)} y2={c - Math.cos(a) * (c - 11)} stroke={`${W}0.3)`} strokeWidth={1.2} />
          );
        })}
        <Line x1={c + Math.sin(ang) * (c - 2)} y1={c - Math.cos(ang) * (c - 2)} x2={c + Math.sin(ang) * (c - 14)} y2={c - Math.cos(ang) * (c - 14)} stroke="#FFFFFF" strokeWidth={3.5} strokeLinecap="round" />
        <SvgText fontFamily="Helvetica" x={c} y={c + 4} fontSize={20} fontWeight="600" fill="#FFFFFF" textAnchor="middle">{Math.round(hpa)}</SvgText>
        <SvgText fontFamily="Helvetica" x={c} y={c + 18} fontSize={10} fill={`${W}0.7)`} textAnchor="middle">hPa</SvgText>
        <SvgText fontFamily="Helvetica" x={c - 28} y={size - 4} fontSize={9} fill={`${W}0.6)`} textAnchor="middle">Basse</SvgText>
        <SvgText fontFamily="Helvetica" x={c + 28} y={size - 4} fontSize={9} fill={`${W}0.6)`} textAnchor="middle">Haute</SvgText>
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  shadow: { textShadowColor: 'rgba(0,0,0,0.18)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  glass: { borderRadius: 18, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.18)' },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.2)' },
  compact: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2, alignItems: 'center', paddingBottom: 22 },
  editBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, alignSelf: 'center',
    marginTop: 8, paddingHorizontal: 16, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.16)',
  },
  dayRow: { flexDirection: 'row', alignItems: 'center', height: 52, gap: 6 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.22)', marginHorizontal: 6 },
  curDot: { position: 'absolute', top: -2, width: 10, height: 10, borderRadius: 5, marginLeft: -5, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: 'rgba(0,0,0,0.25)' },
});

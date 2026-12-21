import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { AppState } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { forecast, Forecast, Place } from '../api/meteo';
import { normalizeLayout, Section } from './layout';

const KEY = 'azur.places';
const FC = (id: string) => `azur.fc.${id}`;

type Ctx = {
  ready: boolean;
  places: Place[];
  add: (p: Place) => Promise<number>;
  remove: (id: string) => Promise<void>;
  /** Page à afficher en revenant sur l'écran principal (0 = position actuelle). */
  focus: number | null;
  setFocus: (i: number | null) => void;
  /** Position actuelle (null tant qu'elle n'est pas connue). */
  gps: Place | null;
  gpsStatus: 'loading' | 'ok' | 'denied' | 'error';
  locate: () => Promise<void>;
  /** Blocs affichés sur l'écran météo, dans l'ordre. */
  layout: Section[];
  setLayout: (l: Section[]) => void;
};

const PlacesCtx = createContext<Ctx | null>(null);

export function PlacesProvider({ children }: { children: React.ReactNode }) {
  const [places, setPlaces] = useState<Place[]>([]);
  const [ready, setReady] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [gps, setGps] = useState<Place | null>(null);
  const [gpsStatus, setGpsStatus] = useState<Ctx['gpsStatus']>('loading');
  const [layout, setLayoutState] = useState<Section[]>(() => normalizeLayout());

  useEffect(() => {
    AsyncStorage.getItem('azur.layout').then((raw) => {
      if (raw) setLayoutState(normalizeLayout(JSON.parse(raw)));
    }).catch(() => {});
  }, []);

  const setLayout = useCallback((l: Section[]) => {
    const n = normalizeLayout(l);
    setLayoutState(n);
    AsyncStorage.setItem('azur.layout', JSON.stringify(n)).catch(() => {});
  }, []);

  const locate = useCallback(async () => {
    try {
      setGpsStatus((s) => (s === 'ok' ? s : 'loading'));
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setGpsStatus('denied');
        return;
      }
      const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      const { latitude: lat, longitude: lon } = pos.coords;
      let name = 'Ma position';
      try {
        const [a] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
        name = a?.city || a?.district || a?.subregion || a?.region || name;
      } catch {}
      setGps({ id: 'gps', name, lat, lon });
      setGpsStatus('ok');
      AsyncStorage.setItem('azur.gps', JSON.stringify({ name, lat, lon })).catch(() => {});
    } catch {
      setGpsStatus((s) => (s === 'ok' ? s : 'error'));
    }
  }, []);

  useEffect(() => {
    // Dernière position connue tout de suite, puis la vraie.
    AsyncStorage.getItem('azur.gps').then((raw) => {
      if (raw) {
        const g = JSON.parse(raw);
        setGps((cur) => cur ?? { id: 'gps', ...g });
      }
    }).catch(() => {});
    locate();
  }, [locate]);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => setPlaces(raw ? JSON.parse(raw) : []))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const save = useCallback(async (list: Place[]) => {
    setPlaces(list);
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
  }, []);

  const add = useCallback(async (p: Place) => {
    const i = places.findIndex((x) => x.id === p.id);
    if (i >= 0) return i + 1;
    await save([...places, p]);
    return places.length + 1;
  }, [places, save]);

  const remove = useCallback(async (id: string) => {
    await save(places.filter((p) => p.id !== id));
    AsyncStorage.removeItem(FC(id)).catch(() => {});
  }, [places, save]);

  const value = useMemo(
    () => ({ ready, places, add, remove, focus, setFocus, gps, gpsStatus, locate, layout, setLayout }),
    [ready, places, add, remove, focus, gps, gpsStatus, locate, layout, setLayout],
  );
  return <PlacesCtx.Provider value={value}>{children}</PlacesCtx.Provider>;
}

export function usePlaces() {
  const c = useContext(PlacesCtx);
  if (!c) throw new Error('PlacesProvider manquant');
  return c;
}

/** Prévisions d'un lieu : affiche tout de suite le cache, puis rafraîchit. */
export function useForecast(id: string | null, lat?: number, lon?: number) {
  const [data, setData] = useState<Forecast | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (manual = false) => {
    if (!id || lat == null || lon == null) return;
    if (manual) setRefreshing(true);
    try {
      const f = await forecast(lat, lon);
      setData(f);
      setError(null);
      AsyncStorage.setItem(FC(id), JSON.stringify(f)).catch(() => {});
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible');
    } finally {
      setRefreshing(false);
    }
  }, [id, lat, lon]);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    AsyncStorage.getItem(FC(id)).then((raw) => {
      if (alive && raw) setData((d) => d ?? JSON.parse(raw));
    }).catch(() => {});
    load();
    return () => { alive = false; };
  }, [id, load]);

  // Données fraîches : on recharge en revenant dans l'app (si plus de 10 min) et toutes les 15 min.
  useEffect(() => {
    if (!id) return;
    const stale = () => !data || Date.now() - data.fetchedAt > 10 * 60_000;
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active' && stale()) load(); });
    const t = setInterval(() => { if (AppState.currentState === 'active') load(); }, 15 * 60_000);
    return () => { sub.remove(); clearInterval(t); };
  }, [id, data, load]);

  return { data, error, refreshing, refresh: () => load(true) };
}

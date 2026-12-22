import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deg, labelOf, Place, searchPlaces } from '../api/meteo';
import { T } from '../components/CityView';
import { animateLayout, FadeIn, PressScale } from '../components/motion';
import { defaultSky, skyColors, skyOf } from '../components/Sky';
import { UiIcon, WeatherIcon } from '../components/WeatherIcon';
import { useForecast, usePlaces } from '../store/places';

export default function Villes() {
  const insets = useSafeAreaInsets();
  const { places, gps, add, remove, setFocus, locate, gpsStatus } = usePlaces();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [editing, setEditing] = useState(false);
  const all: Place[] = gps ? [gps, ...places] : places;

  // Recherche avec un petit délai pendant la frappe.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    let alive = true;
    const t = setTimeout(() => {
      setSearching(true);
      searchPlaces(q)
        .then((r) => alive && setResults(r))
        .catch(() => alive && setResults([]))
        .finally(() => alive && setSearching(false));
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [query]);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function open(i: number) {
    setFocus(i);
    close();
  }

  async function pick(p: Place) {
    if (Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Keyboard.dismiss();
    const existing = places.findIndex((x) => x.id === p.id);
    await add(p);
    const i = (gps ? 1 : 0) + (existing >= 0 ? existing : places.length);
    open(i);
  }

  const showResults = query.trim().length >= 2;

  return (
    <View style={{ flex: 1, backgroundColor: '#080D18', paddingTop: insets.top + 8 }}>
      <View style={s.head}>
        <T size={34} weight="700" style={{ flex: 1 }}>Météo</T>
        <PressScale onPress={() => router.push('/reglages')} style={s.close} hitSlop={8}>
          <UiIcon name="list" size={15} />
        </PressScale>
        {places.length ? (
          <Pressable onPress={() => { animateLayout(); setEditing((e) => !e); }} hitSlop={8} style={s.headBtn}>
            <T size={16} weight="600" color="#8FC2FF">{editing ? 'OK' : 'Modifier'}</T>
          </Pressable>
        ) : null}
        {all.length ? (
          <PressScale onPress={close} style={s.close} hitSlop={8}>
            <UiIcon name="close" size={16} />
          </PressScale>
        ) : null}
      </View>

      <View style={s.search}>
        <UiIcon name="search" size={17} color="rgba(255,255,255,0.5)" />
        <TextInput
          value={query}
          onChangeText={(t) => { setQuery(t); if (t.trim().length < 2) setResults([]); }}
          placeholder="Chercher une ville"
          placeholderTextColor="rgba(255,255,255,0.45)"
          style={s.input}
          autoCorrect={false}
          returnKeyType="search"
          keyboardAppearance="dark"
          clearButtonMode="while-editing"
        />
        {searching ? <ActivityIndicator color="#FFFFFF" size="small" /> : null}
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 30 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {showResults ? (
          <View>
            {!searching && !results.length ? (
              <T size={15} color="rgba(255,255,255,0.6)" style={{ textAlign: 'center', marginTop: 30 }}>Aucune ville trouvée.</T>
            ) : null}
            {results.map((r, i) => (
              <FadeIn key={r.id} delay={i * 30}>
                <Pressable onPress={() => pick(r)} style={({ pressed }) => [s.result, pressed && { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                  <View style={{ flex: 1 }}>
                    <T size={17} weight="500">{r.name}</T>
                    <T size={13} color="rgba(255,255,255,0.55)" lines={1}>{[r.region, r.country].filter(Boolean).join(', ')}</T>
                  </View>
                  <UiIcon name="plus" size={18} color="rgba(255,255,255,0.5)" />
                </Pressable>
              </FadeIn>
            ))}
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {gpsStatus === 'denied' && !gps ? (
              <FadeIn>
                <Pressable onPress={locate} style={s.hint}>
                  <UiIcon name="location" size={14} color="#8FC2FF" />
                  <T size={14} color="rgba(255,255,255,0.75)" style={{ flex: 1 }}>
                    Localisation refusée. Autorise-la dans Réglages pour voir la météo là où tu es.
                  </T>
                </Pressable>
              </FadeIn>
            ) : null}
            {all.map((p, i) => (
              <FadeIn key={p.id} delay={i * 50}>
                <PlaceCard
                  place={p}
                  gps={p.id === 'gps'}
                  editing={editing && p.id !== 'gps'}
                  onPress={() => open(i)}
                  onRemove={() => {
                    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    animateLayout(260);
                    remove(p.id);
                  }}
                />
              </FadeIn>
            ))}
            {!all.length ? (
              <T size={15} color="rgba(255,255,255,0.6)" style={{ textAlign: 'center', marginTop: 30 }}>
                Cherche une ville pour l&apos;ajouter.
              </T>
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function PlaceCard({ place, gps, editing, onPress, onRemove }: {
  place: Place; gps: boolean; editing: boolean; onPress: () => void; onRemove: () => void;
}) {
  const { data } = useForecast(place.id, place.lat, place.lon);
  const day = data ? data.current.isDay : true;
  const time = data ? new Date(Date.now() + data.offset * 1000).toISOString().slice(11, 16) : '';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {editing ? (
        <PressScale onPress={onRemove} style={s.remove}>
          <UiIcon name="trash" size={16} />
        </PressScale>
      ) : null}
      <PressScale onPress={onPress} style={{ flex: 1 }} scaleTo={0.97} disabled={editing}>
        <View style={s.card}>
          <LinearGradient colors={skyColors(defaultSky())} style={StyleSheet.absoluteFill} />
          {data ? (
            <FadeIn distance={0} style={StyleSheet.absoluteFill}>
              <LinearGradient colors={skyColors(skyOf(data))} style={{ flex: 1 }} />
            </FadeIn>
          ) : null}
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T size={21} weight="700" lines={1} style={{ flexShrink: 1 }}>{gps ? 'Ma position' : place.name}</T>
              {gps ? <UiIcon name="location" size={11} /> : null}
            </View>
            <T size={13} weight="500" color="rgba(255,255,255,0.85)">{gps ? place.name : time}</T>
            <T size={14} weight="500" style={{ marginTop: 'auto' }} lines={1}>{data ? labelOf(data.current.code, data.current.isDay) : '—'}</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {data ? <WeatherIcon code={data.current.code} isDay={day} size={24} /> : null}
              <T size={44} weight="300" style={{ lineHeight: 50 }}>{data ? deg(data.current.temp) : '--'}</T>
            </View>
            {data?.days[0] ? (
              <T size={14} weight="500" style={{ marginTop: 'auto' }}>Max. {deg(data.days[0].max)}  Min. {deg(data.days[0].min)}</T>
            ) : null}
          </View>
        </View>
      </PressScale>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 12, marginBottom: 10 },
  headBtn: { paddingVertical: 4 },
  close: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 14,
    paddingHorizontal: 12, height: 40, borderRadius: 12, backgroundColor: 'rgba(118,118,128,0.24)',
  },
  input: { flex: 1, color: '#FFFFFF', fontSize: 17, height: 40 },
  result: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6, borderRadius: 10, gap: 10 },
  card: { height: 112, borderRadius: 18, overflow: 'hidden', padding: 14, flexDirection: 'row' },
  remove: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#FF6161', alignItems: 'center', justifyContent: 'center' },
  hint: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' },
});

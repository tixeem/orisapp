import { BlurView } from 'expo-blur';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { Animated, FlatList, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { kindOf, Place } from '../api/meteo';
import { CityView, T } from '../components/CityView';
import { Logo, SunSpinner } from '../components/Logo';
import { FadeIn, Pop, PressScale } from '../components/motion';
import { Sky, skyColors } from '../components/Sky';
import { UiIcon } from '../components/WeatherIcon';
import { useForecast, usePlaces } from '../store/places';

export default function Home() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { ready, places, gps, gpsStatus, locate, focus, setFocus } = usePlaces();
  const list = useRef<FlatList<Place>>(null);
  const [page, setPage] = useState(0);
  const pages: Place[] = gps ? [gps, ...places] : places;

  // Retour de la liste des villes : on saute à la ville choisie.
  useFocusEffect(
    useCallback(() => {
      if (focus == null) return;
      const i = Math.min(focus, Math.max(0, pages.length - 1));
      setTimeout(() => list.current?.scrollToOffset({ offset: i * width, animated: false }), 0);
      setPage(i);
      setFocus(null);
    }, [focus, pages.length, width, setFocus]),
  );

  if (!ready || (gpsStatus === 'loading' && !pages.length)) {
    return (
      <View style={s.center}>
        <Sky kind="clear" isDay />
        <Pop><SunSpinner size={72} /></Pop>
      </View>
    );
  }

  if (!pages.length) {
    return (
      <View style={s.center}>
        <Sky kind="partly" isDay />
        <FadeIn style={{ alignItems: 'center', paddingHorizontal: 32 }}>
          <Logo size={92} />
          <T size={30} weight="700" style={{ marginTop: 22 }}>Azur</T>
          <T size={16} color="rgba(255,255,255,0.8)" style={{ textAlign: 'center', marginTop: 8, lineHeight: 22 }}>
            {gpsStatus === 'denied'
              ? "Autorise la localisation dans Réglages, ou cherche une ville pour voir sa météo."
              : 'Cherche une ville ou utilise ta position pour voir la météo.'}
          </T>
        </FadeIn>
        <FadeIn delay={120} style={{ alignSelf: 'stretch', paddingHorizontal: 32, marginTop: 30, gap: 10 }}>
          <PressScale onPress={() => router.push('/villes')} style={[s.btn, { backgroundColor: '#FFFFFF' }]}>
            <UiIcon name="search" size={18} color="#0B1530" />
            <T size={17} weight="600" color="#0B1530" style={{ textShadowRadius: 0 }}>Chercher une ville</T>
          </PressScale>
          <PressScale onPress={locate} style={[s.btn, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
            <UiIcon name="location" size={16} />
            <T size={17} weight="600">Utiliser ma position</T>
          </PressScale>
        </FadeIn>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <FlatList
        ref={list}
        data={pages}
        keyExtractor={(p) => p.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <View style={{ width, height }}>
            <CityPage place={item} gps={item.id === 'gps'} />
          </View>
        )}
      />

      {/* Barre du bas : points de pages + liste des villes */}
      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <BlurView intensity={Platform.OS === 'ios' ? 30 : 20} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={s.barTop} />
        <View style={{ width: 44 }} />
        <View style={s.dots}>
          {pages.map((p, i) => (
            <Dot key={p.id} on={i === page} gps={p.id === 'gps'} />
          ))}
        </View>
        <PressScale onPress={() => router.push('/villes')} style={s.listBtn} hitSlop={8}>
          <UiIcon name="list" size={22} />
        </PressScale>
      </View>
    </View>
  );
}

function Dot({ on, gps }: { on: boolean; gps: boolean }) {
  const [v] = useState(() => new Animated.Value(on ? 1 : 0));
  React.useEffect(() => {
    Animated.spring(v, { toValue: on ? 1 : 0, useNativeDriver: true, speed: 20, bounciness: 8 }).start();
  }, [on, v]);
  const style = {
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.15] }) }],
  };
  return gps ? (
    <Animated.View style={style}><UiIcon name="location" size={9} /></Animated.View>
  ) : (
    <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF' }, style]} />
  );
}

function CityPage({ place, gps }: { place: Place; gps: boolean }) {
  const { data, error, refreshing, refresh } = useForecast(place.id, place.lat, place.lon);
  if (!data) {
    return (
      <View style={s.center}>
        <Sky kind="partly" isDay />
        {error ? (
          <FadeIn style={{ alignItems: 'center', paddingHorizontal: 32 }}>
            <T size={22} weight="600">{place.name}</T>
            <T size={15} color="rgba(255,255,255,0.8)" style={{ textAlign: 'center', marginTop: 8 }}>
              Impossible de charger la météo. Vérifie ta connexion.
            </T>
            <PressScale onPress={refresh} style={[s.btn, { backgroundColor: 'rgba(255,255,255,0.18)', marginTop: 20, paddingHorizontal: 22 }]}>
              <T size={16} weight="600">Réessayer</T>
            </PressScale>
          </FadeIn>
        ) : (
          <Pop><SunSpinner size={64} /></Pop>
        )}
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <Sky kind={kindOf(data.current.code)} isDay={data.current.isDay} />
      <CityView name={place.name} gps={gps} f={data} refreshing={refreshing} onRefresh={refresh} error={error} topColor={skyColors(kindOf(data.current.code), data.current.isDay)[0]} />
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000' },
  btn: { height: 52, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center',
    paddingTop: 10, paddingHorizontal: 12, overflow: 'hidden',
  },
  barTop: { position: 'absolute', top: 0, left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.2)' },
  dots: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  listBtn: { width: 44, height: 36, alignItems: 'center', justifyContent: 'center' },
});

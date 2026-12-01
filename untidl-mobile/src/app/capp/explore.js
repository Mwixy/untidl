// Clips' Explore, native: a search box (people and clips, server clips:search), and without a search what's popular
// lately and creators to follow (clips:explore). Tapping a clip plays that list full screen from it.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Dimensions, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useRefresh } from '../../lib/refresh';
import { Text } from '../../components/Txt';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, IOS, url } from '../../lib/config';
import { req, useS } from '../../lib/data';
import { uname } from '../../lib/format';
import { Avatar, Icon, SearchBox, haptic } from '../../components/ui';
import { short } from '../../components/ClipItem';
import { playClips } from '../../lib/nav';
import { t } from '../../lib/i18n';

// (three tiles that always fit: the grid's own width, rounded down, so phones' pixel rounding never pushes the third
// one to the next line)
function Grid({ clips }) {
  const [w, setW] = useState(Dimensions.get('window').width);
  const tile = Math.floor((w - 4) / 3);
  return (
    <View style={st.grid} onLayout={(e) => { const x = e.nativeEvent.layout.width; if (x && Math.abs(x - w) > 0.5) setW(x); }}>
      {clips.map((c, i) => (
        <Pressable key={c.id} onPress={() => { haptic.light(); playClips(clips, i); }} style={({ pressed }) => [{ width: tile, height: tile * 1.4 }, pressed && { opacity: 0.7 }]}>
          <Image source={{ uri: url(c.thumb) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} />
          <View style={st.likes}><Icon name="favorite-border" size={13} color="#fff" /><Text style={st.likesN}>{short(c.likes)}</Text></View>
        </Pressable>
      ))}
    </View>
  );
}

function Person({ u }) {
  const [following, setFollowing] = useState(!!u.iFollow);
  return (
    <Pressable onPress={() => router.push(`/user/${u.id}`)} style={st.person}>
      <Avatar u={u} size={64} />
      <Text style={st.personName} numberOfLines={1}>{uname(u)}</Text>
      <Text style={st.personSub} numberOfLines={1}>{t('{n} followers', { n: short(u.followers || 0) })}</Text>
      <Pressable onPress={() => { haptic.success(); setFollowing(!following); req('follow:set', { userId: u.id, on: !following }); }} style={[st.follow, following && { backgroundColor: C.bg1 }]}>
        <Text style={[st.followText, following && { color: C.strong }]}>{following ? t('Following') : t('Follow')}</Text>
      </Pressable>
    </Pressable>
  );
}

export default function Explore() { return <ExploreView />; }

/** page: opened from a search button (app/search.js), with a back arrow, not as Sosyal's tab */
export function ExploreView({ page }) {
  const s = useS();
  const insets = useSafeAreaInsets();
  // (a clip's #tag opens here with it typed: /capp/explore?q=%23tag)
  const params = useLocalSearchParams();
  const [q, setQ] = useState(params.q ? String(params.q) : '');
  useEffect(() => { if (params.q) setQ(String(params.q)); }, [params.q]); // eslint-disable-line react-hooks/set-state-in-effect -- (a new #tag tapped while Explore is open)
  const [home, setHome] = useState(null);
  const [found, setFound] = useState(null);
  const timer = useRef(null);
  const loadHome = () => req('clips:explore').then((r) => !r.error && setHome(r));
  useEffect(() => { if (s.ready && s.online) loadHome(); }, [s.ready, s.online]); // eslint-disable-line react-hooks/exhaustive-deps
  const [refreshing, onRefresh] = useRefresh(loadHome);
  useEffect(() => {
    clearTimeout(timer.current);
    if (q.trim().length < 2) { setFound(null); return; } // eslint-disable-line react-hooks/set-state-in-effect -- (a cleared search shows Explore again)
    timer.current = setTimeout(() => req('clips:search', { q: q.trim() }).then((r) => !r.error && setFound(r)), 300);
  }, [q]);
  const bottom = page ? insets.bottom + 20 : IOS ? insets.bottom + 60 : 16;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 8 }}>
      {page ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 8 }}>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={t('Back')}><Icon name="arrow-back-ios-new" size={22} color={C.strong} /></Pressable>
          <View style={{ flex: 1 }}><SearchBox value={q} onChangeText={setQ} placeholder={t('Search clips')} autoFocus /></View>
        </View>
      ) : <SearchBox value={q} onChangeText={setQ} placeholder={t('Search clips')} />}
      <ScrollView keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: bottom }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={'#fff'} />}>
        {found ? (
          <>
            {found.tag ? (
              <View style={st.tagHead}>
                <View style={st.tagHash}><Text style={{ color: C.brand, fontSize: 28, fontWeight: '800' }}>#</Text></View>
                <View><Text style={{ color: C.strong, fontSize: 22, fontWeight: '800' }}>#{found.tag.name}</Text><Text style={{ color: C.muted }}>{t(found.tag.count === 1 ? '1 clip' : '{n} clips', { n: found.tag.count })}</Text></View>
              </View>
            ) : null}
            {found.users.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.people}>{found.users.map((u) => <Person key={u.id} u={u} />)}</ScrollView>
            ) : null}
            <Grid clips={found.clips} />
            {!found.users.length && !found.clips.length ? <Text style={st.none}>{t('No results')}</Text> : null}
          </>
        ) : !home ? <ActivityIndicator color={C.muted} style={{ marginTop: 40 }} /> : (
          <>
            {home.tags?.length ? (
              <>
                <Text style={st.h}>{t('Trending hashtags')}</Text>
                <View style={st.tags}>{home.tags.map((x) => (
                  <Pressable key={x.tag} onPress={() => { haptic.light(); setQ('#' + x.tag); }} style={st.tag}>
                    <Text style={{ color: C.strong, fontWeight: '700' }}>#{x.tag}</Text><Text style={{ color: C.muted, fontSize: 12.5 }}>{x.count}</Text>
                  </Pressable>
                ))}</View>
              </>
            ) : null}
            {home.creators.length ? (
              <>
                <Text style={st.h}>{t('Creators to follow')}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.people}>{home.creators.map((u) => <Person key={u.id} u={u} />)}</ScrollView>
              </>
            ) : null}
            <Text style={st.h}>{t('Trending')}</Text>
            <Grid clips={home.trending} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  h: { color: C.strong, fontSize: 19, fontWeight: '800', marginHorizontal: 16, marginTop: 12, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  likes: { position: 'absolute', left: 6, bottom: 5, flexDirection: 'row', alignItems: 'center', gap: 3 },
  likesN: { color: '#fff', fontSize: 12.5, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3 },
  people: { gap: 10, paddingHorizontal: 16, paddingBottom: 10 },
  person: { width: 132, alignItems: 'center', gap: 4, padding: 12, borderRadius: 16, backgroundColor: C.bg2 },
  personName: { color: C.strong, fontSize: 14.5, fontWeight: '700', marginTop: 4 },
  personSub: { color: C.muted, fontSize: 12 },
  follow: { marginTop: 6, alignSelf: 'stretch', height: 32, borderRadius: 9, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' },
  followText: { color: C.onBrand, fontWeight: '700', fontSize: 13.5 },
  none: { color: C.muted, textAlign: 'center', marginTop: 30 },
  tagHead: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12 },
  tagHash: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 6 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, backgroundColor: C.bg2 },
});

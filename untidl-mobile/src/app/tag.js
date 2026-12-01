// A hashtag's page (a #tag tapped in a clip's caption or comments): its clips, the most liked first (server
// clips:search with "#tag"). Its own screen over everything, so it opens the same from anywhere (the feed, a profile,
// a clip opened from a chat). Tapping a clip plays the list from it.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Txt';
import { Icon, haptic } from '../components/ui';
import { short } from '../components/ClipItem';
import { C, url } from '../lib/config';
import { req } from '../lib/data';
import { playClips } from '../lib/nav';
import { t } from '../lib/i18n';

export default function Tag() {
  const insets = useSafeAreaInsets();
  const p = useLocalSearchParams();
  const tag = String(p.tag || '').replace(/^#/, '');
  const [r, setR] = useState(null);
  useEffect(() => { if (tag) req('clips:search', { q: '#' + tag }).then((x) => setR(x.error ? { clips: [] } : x)); }, [tag]);
  const w = Dimensions.get('window').width;
  const tile = Math.floor((w - 4) / 3);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[st.head, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={st.back}><Icon name="arrow-back" size={24} color={C.strong} /></Pressable>
        <View style={st.hash}><Text style={{ color: C.brand, fontSize: 26, fontWeight: '900' }}>#</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={st.name} numberOfLines={1}>#{tag}</Text>
          {r ? <Text style={{ color: C.muted }}>{t(r.tag?.count === 1 ? '1 clip' : '{n} clips', { n: r.tag?.count ?? r.clips.length })}</Text> : null}
        </View>
      </View>
      {!r ? <ActivityIndicator color={C.muted} style={{ marginTop: 40 }} /> : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}>
          <View style={st.grid}>
            {r.clips.map((c, i) => (
              <Pressable key={c.id} onPress={() => { haptic.light(); playClips(r.clips, i); }} style={({ pressed }) => [{ width: tile, height: tile * 1.4 }, pressed && { opacity: 0.7 }]}>
                <Image source={{ uri: url(c.thumb) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} />
                <View style={st.likes}><Icon name="favorite-border" size={13} color="#fff" /><Text style={st.likesN}>{short(c.likes)}</Text></View>
              </Pressable>
            ))}
          </View>
          {!r.clips.length ? <Text style={st.none}>{t('No clips yet.')}</Text> : null}
        </ScrollView>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingBottom: 12 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  hash: { width: 52, height: 52, borderRadius: 14, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' },
  name: { color: C.strong, fontSize: 22, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  likes: { position: 'absolute', left: 6, bottom: 5, flexDirection: 'row', alignItems: 'center', gap: 3 },
  likesN: { color: '#fff', fontSize: 12.5, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3 },
  none: { color: C.muted, textAlign: 'center', marginTop: 30 },
});

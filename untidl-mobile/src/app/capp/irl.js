// Sosyal's IRL tab (server/irl.js): photo dumps of people's real lives, from everyone in your age group, newest first.
// + (top right) to post your own (app/irlpost.js). Full screen like clips (components/IrlFull.js): swipe up for the
// next, ↻ to refresh, more as you scroll.
import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../components/Txt';
import { Icon, haptic } from '../../components/ui';
import { IrlPager } from '../../components/IrlFull';
import { C } from '../../lib/config';
import { onEvent, req } from '../../lib/data';
import { t } from '../../lib/i18n';

const IOS = Platform.OS === 'ios';

export default function IrlTab() {
  const insets = useSafeAreaInsets();
  const [r, setR] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  // (a server that doesn't know IRL yet never answers: an error after 10 s instead of loading forever)
  const load = useCallback(async () => {
    const x = await Promise.race([req('irl:feed', {}), new Promise((ok) => setTimeout(() => ok({ error: "Couldn't load this. Try again in a moment." }), 10000))]);
    setR(x.error || !Array.isArray(x.posts) ? { error: x.error || "Couldn't load this. Try again in a moment.", posts: [] } : x);
  }, []);
  useFocusEffect(useCallback(() => { if (!r) load(); }, [r, load]));
  // (a post just made: on top)
  useFocusEffect(useCallback(() => onEvent('irl:posted', (p) => setR((x) => (x ? { ...x, posts: [p, ...x.posts.filter((y) => y.id !== p.id)] } : x))), []));
  const more = async () => {
    if (!r?.more || loadingMore || !r.posts.length) return;
    setLoadingMore(true);
    const x = await req('irl:feed', { before: r.posts[r.posts.length - 1].at });
    setLoadingMore(false);
    if (!x.error) setR((y) => ({ ...y, posts: [...y.posts, ...x.posts.filter((p) => !y.posts.some((q) => q.id === p.id))], more: x.more }));
  };
  const gone = (id) => setR((x) => ({ ...x, posts: x.posts.filter((p) => p.id !== id) }));
  const head = (
    <View style={[st.head, { paddingTop: insets.top + 6 }]}>
      <Text style={st.logo}>IRL</Text>
      {r && !r.needBirth && !r.tooYoung ? <Pressable onPress={() => { haptic.light(); router.push('/irlpost'); }} hitSlop={8} style={st.add}><Icon name="add-a-photo" size={22} color={C.onBrand} /><Text style={st.addText}>{t('Post')}</Text></Pressable> : null}
    </View>
  );
  if (!r) return <View style={st.page}>{head}<ActivityIndicator style={{ marginTop: 100 }} color={C.muted} /></View>;
  if (r.error) {
    return (
      <View style={st.page}>{head}
        <View style={st.center}>
          <Text style={st.lead}>{t(r.error)}</Text>
          <Pressable onPress={() => { setR(null); load(); }} style={st.cta}><Text style={st.ctaText}>{t('Try again')}</Text></Pressable>
        </View>
      </View>
    );
  }
  if (r.needBirth || r.tooYoung) {
    return (
      <View style={st.page}>{head}
        <View style={st.center}>
          <Icon name="photo-camera" size={56} color={C.faint} />
          <Text style={st.big}>{r.tooYoung ? t('IRL is for 13 and over') : t('Add your date of birth first')}</Text>
          {r.needBirth ? <><Text style={st.lead}>{t('IRL shows you people your own age. Add your real date of birth in FriendTidl, then come back.')}</Text>
            <Pressable onPress={() => router.navigate('/capp/friends')} style={st.cta}><Text style={st.ctaText}>{t('Add it in FriendTidl')}</Text></Pressable></> : null}
        </View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <IrlPager
        posts={r.posts}
        onMore={more}
        onGone={gone}
        bottom={IOS ? insets.bottom + 60 : 8}
        empty={(
          <View style={[st.center, { marginTop: insets.top + 120 }]}>
            <Icon name="photo-library" size={56} color="rgba(255,255,255,0.4)" />
            <Text style={[st.big, { color: '#fff' }]}>{t('Nothing here yet')}</Text>
            <Text style={st.lead}>{t('Be the first: post a photo dump of your real life. Everyone your age sees it.')}</Text>
            <Pressable onPress={() => router.push('/irlpost')} style={st.cta}><Text style={st.ctaText}>{t('Post your first dump')}</Text></Pressable>
          </View>
        )}
        header={(
          <View style={[st.head, st.over, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
            <Text style={[st.logo, { color: '#fff' }]}>IRL</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Pressable onPress={async () => { haptic.light(); setRefreshing(true); await load(); setRefreshing(false); }} hitSlop={8}>{refreshing ? <ActivityIndicator color="#fff" /> : <Icon name="refresh" size={24} color="#fff" />}</Pressable>
              <Pressable onPress={() => { haptic.light(); router.push('/irlpost'); }} hitSlop={8} style={st.add}><Icon name="add-a-photo" size={20} color={C.onBrand} /><Text style={st.addText}>{t('Post')}</Text></Pressable>
            </View>
          </View>
        )}
      />
      {loadingMore ? <ActivityIndicator color="#fff" style={{ position: 'absolute', bottom: insets.bottom + 90, alignSelf: 'center' }} /> : null}
    </View>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  rules: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 12, marginBottom: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: 'rgba(255,84,112,0.1)' },
  rulesText: { flex: 1, color: C.strong, fontSize: 12.5, fontWeight: '600' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingBottom: 8 },
  over: { position: 'absolute', left: 0, right: 0, top: 0 },
  logo: { color: C.strong, fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: 18, backgroundColor: C.brand },
  addText: { color: C.onBrand, fontWeight: '900' },
  center: { alignItems: 'center', gap: 12, padding: 30, marginTop: 60 },
  big: { color: C.strong, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  lead: { color: C.muted, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  cta: { marginTop: 6, paddingHorizontal: 22, height: 48, borderRadius: 24, backgroundColor: '#ffd23f', justifyContent: 'center' },
  ctaText: { color: '#1b1530', fontWeight: '900', fontSize: 16 },
});

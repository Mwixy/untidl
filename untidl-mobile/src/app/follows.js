// Who follows someone and who they follow (tapping "followers" / "following" on a profile): two tabs, a search, and
// each person with Follow / Following (follow:list, follow:set). Opened with ?uid= and ?which=followers|following.
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../components/Txt';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import Reanimated, { FadeInDown } from 'react-native-reanimated';
import { C } from '../lib/config';
import { req, useS, user } from '../lib/data';
import { uname } from '../lib/format';
import { Avatar, SearchBox, haptic } from '../components/ui';
import { t } from '../lib/i18n';

export default function Follows() {
  const { uid, which: first } = useLocalSearchParams();
  const s = useS();
  const [which, setWhich] = useState(first === 'following' ? 'following' : 'followers');
  const [lists, setLists] = useState({});
  const [q, setQ] = useState('');
  useEffect(() => {
    if (lists[which]) return;
    req('follow:list', { userId: uid, which }).then((r) => setLists((l) => ({ ...l, [which]: r.private ? 'private' : r.users || [] })));
  }, [which, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = lists[which];
  const low = (v) => String(v || '').toLocaleLowerCase('tr');
  const shown = Array.isArray(list) ? list.filter((u) => !q || low(uname(u)).includes(low(q)) || low(u.username).includes(low(q))) : [];
  const follow = async (u) => {
    haptic.light();
    const on = !u.iFollow;
    setLists((l) => ({ ...l, [which]: l[which].map((x) => (x.id === u.id ? { ...x, iFollow: on } : x)) }));
    const r = await req('follow:set', { userId: u.id, on });
    if (r.error) setLists((l) => ({ ...l, [which]: l[which].map((x) => (x.id === u.id ? { ...x, iFollow: !on } : x)) }));
  };
  const who = user(uid);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: true, title: uname(who), headerBackButtonDisplayMode: 'minimal', headerStyle: { backgroundColor: C.bg }, headerTintColor: C.strong, headerShadowVisible: false }} />
      <View style={st.tabs}>
        {[['followers', 'Followers'], ['following', 'Following']].map(([k, label]) => (
          <Pressable key={k} onPress={() => { haptic.select(); setWhich(k); }} style={[st.tab, which === k && st.tabOn]}>
            <Text style={[st.tabText, which === k && st.tabTextOn]}>{t(label)}{Array.isArray(lists[k]) ? ` · ${lists[k].length}` : ''}</Text>
          </Pressable>
        ))}
      </View>
      <SearchBox value={q} onChangeText={setQ} placeholder={t('Search')} />
      {!list ? <ActivityIndicator color={C.muted} style={{ marginTop: 40 }} /> : (
        <FlatList
          data={shown}
          keyExtractor={(u) => u.id}
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: 40 }}
          renderItem={({ item: u, index }) => (
            <Reanimated.View entering={FadeInDown.delay(Math.min(index, 10) * 30).duration(260)}>
              <Pressable onPress={() => router.push(`/user/${u.id}`)} style={({ pressed }) => [st.row, pressed && { backgroundColor: 'rgba(255,255,255,0.05)' }]}>
                <Avatar u={u} size={46} />
                <View style={{ flex: 1 }}>
                  <Text style={st.name} numberOfLines={1}>{uname(u)}</Text>
                  <Text style={st.user} numberOfLines={1}>@{u.username}</Text>
                </View>
                {u.id !== s.me?.id ? (
                  <Pressable onPress={() => follow(u)} hitSlop={6} style={({ pressed }) => [st.btn, u.iFollow ? st.btnOff : st.btnOn, pressed && { opacity: 0.75 }]}>
                    <Text style={[st.btnText, !u.iFollow && { color: C.onBrand }]}>{t(u.iFollow ? 'Following' : 'Follow')}</Text>
                  </Pressable>
                ) : null}
              </Pressable>
            </Reanimated.View>
          )}
          ListEmptyComponent={<Text style={st.empty}>{list === 'private' ? t('This profile is private.') : q ? t('Nobody matches that.') : t(which === 'followers' ? 'No followers yet.' : 'Not following anyone yet.')}</Text>}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  tabs: { flexDirection: 'row', marginHorizontal: 16, marginTop: 6, marginBottom: 4, padding: 4, borderRadius: 12, backgroundColor: C.bg2 },
  tab: { flex: 1, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: C.bg1 },
  tabText: { color: C.muted, fontWeight: '700', fontSize: 14.5 },
  tabTextOn: { color: C.strong },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 9 },
  name: { color: C.strong, fontSize: 16, fontWeight: '700' },
  user: { color: C.muted, fontSize: 13 },
  btn: { paddingHorizontal: 16, height: 34, borderRadius: 10, justifyContent: 'center' },
  btnOn: { backgroundColor: C.brand },
  btnOff: { backgroundColor: C.bg1 },
  btnText: { color: C.strong, fontWeight: '800', fontSize: 14 },
  empty: { color: C.muted, textAlign: 'center', marginTop: 40 },
});

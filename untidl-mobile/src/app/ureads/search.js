// UnReads' Search tab: people, topics and reads; with nothing typed, people to follow.
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Text, TextInput } from '../../components/Txt';
import { Avatar, Icon } from '../../components/ui';
import ReadItem from '../../components/ReadItem';
import { req } from '../../lib/data';
import { keep, num, useUR } from '../../lib/ureads';
import { t } from '../../lib/i18n';

export default function Search() {
  const c = useUR();
  const ins = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const [q, setQ] = useState(params.q ? String(params.q) : '');
  const [r, setR] = useState(null);
  useEffect(() => { if (params.q) setQ(String(params.q)); }, [params.q]); // eslint-disable-line react-hooks/set-state-in-effect -- (loads from the server and shows what came back)
  useEffect(() => {
    let live = true;
    const tm = setTimeout(async () => {
      const x = await req('reads:search', { q });
      if (!live || x.error) return;
      x.posts?.forEach(keep);
      setR(x);
    }, 250);
    return () => { live = false; clearTimeout(tm); };
  }, [q]);
  const follow = async (u) => {
    const x = await req('reads:follow', { id: u.user.id, on: !u.iFollow });
    if (!x.error) setR((was) => ({ ...was, users: was.users.map((y) => (y.user.id === u.user.id ? x : y)) }));
  };
  const rows = r ? [...(r.users || []).map((u) => ({ key: 'u' + u.user.id, u })), ...(r.posts?.length ? [{ key: 'h', h: true }] : []), ...(r.posts || []).map((p) => ({ key: 'p' + p.id, p }))] : [];
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: ins.top }}>
      <Text style={[st.title, { color: c.text }]}>{t('Search')}</Text>
      <View style={[st.box, { backgroundColor: c.bg2 }]}>
        <Icon name="search" size={20} color={c.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder={t('Search people, topics and reads')} placeholderTextColor={c.muted} style={{ flex: 1, color: c.text, fontSize: 16 }} autoCapitalize="none" autoCorrect={false} returnKeyType="search" />
      </View>
      {!r ? <ActivityIndicator color={c.muted} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={rows}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(x) => x.key}
          ListHeaderComponent={r.tag ? (
            // a hashtag's page: its name and how many reads have it
            <View style={st.tagHead}>
              <View style={[st.tagHash, { backgroundColor: c.bg2 }]}><Text style={{ color: c.text, fontSize: 28, fontWeight: '800' }}>#</Text></View>
              <View><Text style={{ color: c.text, fontSize: 22, fontWeight: '800' }}>#{r.tag.name}</Text><Text style={{ color: c.muted }}>{t(r.tag.count === 1 ? '1 read' : '{n} reads', { n: num(r.tag.count) })}</Text></View>
            </View>
          ) : !q ? (
            <>
              {r.trends?.length ? (
                <>
                  <Text style={[st.sub, { color: c.muted }]}>{t('Trending')}</Text>
                  <View style={st.trends}>{r.trends.map((x) => (
                    <Pressable key={x.tag} onPress={() => setQ('#' + x.tag)} style={[st.trend, { borderColor: c.line }]}>
                      <Text style={{ color: c.text, fontWeight: '700' }}>#{x.tag}</Text>
                      <Text style={{ color: c.muted, fontSize: 12.5 }}>{t(x.count === 1 ? '1 read' : '{n} reads', { n: num(x.count) })}</Text>
                    </Pressable>
                  ))}</View>
                </>
              ) : null}
              {r.users?.length ? <Text style={[st.sub, { color: c.muted }]}>{t('Follow suggestions')}</Text> : null}
            </>
          ) : null}
          ListEmptyComponent={<Text style={{ color: c.muted, textAlign: 'center', marginTop: 40 }}>{q ? t('No results for "{q}"', { q }) : t('Search people, topics and reads')}</Text>}
          renderItem={({ item }) => item.h ? <Text style={[st.sub, { color: c.muted }]}>{t('Reads')}</Text> : item.p ? <ReadItem id={item.p.id} /> : (
            <Pressable onPress={() => router.push({ pathname: '/uruser', params: { id: item.u.user.id } })} style={st.person}>
              <Avatar u={item.u.user} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>{item.u.user.username}</Text>
                <Text style={{ color: c.muted, fontSize: 14 }} numberOfLines={1}>{item.u.user.displayName || ''}{item.u.followers ? ` · ${t(item.u.followers === 1 ? '1 follower' : '{n} followers', { n: num(item.u.followers) })}` : ''}</Text>
              </View>
              <Pressable onPress={() => follow(item.u)} style={[st.fb, item.u.iFollow ? { borderColor: c.line } : { backgroundColor: c.dark, borderColor: c.dark }]}>
                <Text style={{ color: item.u.iFollow ? c.muted : c.darkText, fontWeight: '700' }}>{t(item.u.iFollow ? 'Following' : 'Follow')}</Text>
              </Pressable>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '800', paddingHorizontal: 16, paddingVertical: 10 },
  box: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 42, borderRadius: 12, marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 12 },
  sub: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4, fontWeight: '700' },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  tagHead: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12 },
  tagHash: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  trends: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 6 },
  trend: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 },
  fb: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 7, minWidth: 96, alignItems: 'center' },
});

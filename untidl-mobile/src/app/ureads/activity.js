// UnReads' Activity tab: who liked, answered, reposted, quoted, followed or mentioned you, newest first.
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { Text } from '../../components/Txt';
import { Avatar, Icon } from '../../components/ui';
import { url } from '../../lib/config';
import { req } from '../../lib/data';
import { ago, useUR } from '../../lib/ureads';
import { t } from '../../lib/i18n';

const KIND = {
  like: ['favorite', '#ff3040', 'liked your read'], reply: ['chat-bubble', '#24c3ff', 'replied to you'], repost: ['repeat', '#c329bf', 'reposted your read'],
  quote: ['format-quote', '#c329bf', 'quoted your read'], follow: ['person', '#6e3def', 'followed you'], mention: ['alternate-email', '#24c3ff', 'mentioned you'],
};

export default function Activity() {
  const c = useUR();
  const ins = useSafeAreaInsets();
  const [items, setItems] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    const r = await req('reads:activity');
    setRefreshing(false);
    if (!r.error) setItems(r.items);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const follow = async (id) => { await req('reads:follow', { id, on: true }); load(); };
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: ins.top }}>
      <Text style={[st.title, { color: c.text }]}>{t('Activity')}</Text>
      {!items ? <ActivityIndicator color={c.muted} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={items}
          keyExtractor={(x) => x.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.muted} />}
          ListEmptyComponent={<Text style={{ color: c.muted, textAlign: 'center', marginTop: 40, paddingHorizontal: 30 }}>{t("When people like, reply to or follow you, you'll see it here.")}</Text>}
          renderItem={({ item: a }) => {
            const k = KIND[a.kind] || ['notifications', c.blue, ''];
            return (
              <Pressable onPress={() => router.push(a.post ? { pathname: '/urthread', params: { id: a.post.id } } : { pathname: '/uruser', params: { id: a.from.id } })} style={[st.row, a.isNew && { backgroundColor: c.bg2 }]}>
                <View>
                  <Avatar u={a.from} size={40} />
                  <View style={[st.badge, { backgroundColor: k[1], borderColor: c.bg }]}><Icon name={k[0]} size={10} color="#fff" /></View>
                </View>
                <View style={[st.txt, { borderBottomColor: c.line }]}>
                  <Text style={{ color: c.text, fontSize: 15 }}><Text style={{ fontWeight: '700' }}>{a.from.username}</Text>  <Text style={{ color: c.muted }}>{ago(a.at)}</Text></Text>
                  <Text style={{ color: c.muted, fontSize: 14 }}>{t(k[2])}</Text>
                  {a.post?.text ? <Text style={{ color: c.text, fontSize: 14, marginTop: 2 }} numberOfLines={2}>{a.post.text}</Text> : null}
                </View>
                {a.kind === 'follow' && !a.iFollow ? (
                  <Pressable onPress={() => follow(a.from.id)} style={[st.fb, { borderColor: c.line }]}><Text style={{ color: c.text, fontWeight: '700' }}>{t('Follow back')}</Text></Pressable>
                ) : a.post?.image ? <Image source={{ uri: url(a.post.image) }} style={st.pic} contentFit="cover" /> : null}
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '800', paddingHorizontal: 16, paddingVertical: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingTop: 12 },
  badge: { position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  txt: { flex: 1, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  fb: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  pic: { width: 44, height: 44, borderRadius: 8 },
});

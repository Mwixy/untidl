// An UnReads profile's followers or who they follow (native).
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Text } from '../components/Txt';
import { Avatar } from '../components/ui';
import { req, useS } from '../lib/data';
import { useUR } from '../lib/ureads';
import { t } from '../lib/i18n';

export default function People() {
  const { id, which: w0 } = useLocalSearchParams();
  const s = useS();
  const c = useUR();
  const [which, setWhich] = useState(w0 === 'following' ? 'following' : 'followers');
  const [list, setList] = useState(null);
  useEffect(() => { setList(null); req('reads:people', { id: String(id), which }).then((r) => setList(r.users || [])); }, [id, which]); // eslint-disable-line react-hooks/set-state-in-effect -- (loads from the server and shows what came back)
  const follow = async (u) => {
    const r = await req('reads:follow', { id: u.id, on: !u.iFollow });
    if (!r.error) setList((was) => was.map((x) => (x.id === u.id ? { ...x, iFollow: r.iFollow } : x)));
  };
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[st.tabs, { borderBottomColor: c.line }]}>
        {[['followers', 'Followers'], ['following', 'Following']].map(([k, l]) => (
          <Pressable key={k} onPress={() => setWhich(k)} style={st.tab}>
            <Text style={{ color: which === k ? c.text : c.muted, fontWeight: '700' }}>{t(l)}</Text>
            {which === k ? <View style={[st.under, { backgroundColor: c.text }]} /> : null}
          </Pressable>
        ))}
      </View>
      {!list ? <ActivityIndicator color={c.muted} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={list}
          keyExtractor={(x) => x.id}
          ListEmptyComponent={<Text style={{ color: c.muted, textAlign: 'center', marginTop: 40 }}>{t(which === 'following' ? 'Not following anyone yet.' : 'No followers yet.')}</Text>}
          renderItem={({ item: u }) => (
            <Pressable onPress={() => router.push({ pathname: '/uruser', params: { id: u.id } })} style={st.row}>
              <Avatar u={u} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>{u.username}</Text>
                <Text style={{ color: c.muted, fontSize: 14 }} numberOfLines={1}>{u.displayName || ''}</Text>
              </View>
              {u.id !== s.me?.id ? (
                <Pressable onPress={() => follow(u)} style={[st.fb, u.iFollow ? { borderColor: c.line } : { backgroundColor: c.dark, borderColor: c.dark }]}>
                  <Text style={{ color: u.iFollow ? c.muted : c.darkText, fontWeight: '700' }}>{t(u.iFollow ? 'Following' : 'Follow')}</Text>
                </Pressable>
              ) : null}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, marginTop: 8 },
  tab: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  under: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  fb: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 7, minWidth: 96, alignItems: 'center' },
});

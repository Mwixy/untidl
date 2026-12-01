// An UnReads thread (native): the reads it answers above, the read, then its comments (replies to replies under the
// one they answer), and a "Reply to…" bar at the bottom. New replies come in live (reads:reply).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Text } from '../components/Txt';
import { Avatar, Icon } from '../components/ui';
import ReadItem from '../components/ReadItem';
import { onEvent, req, useS } from '../lib/data';
import { keep, useUR } from '../lib/ureads';
import { t } from '../lib/i18n';

export default function Thread() {
  const { id, focus } = useLocalSearchParams();
  const s = useS();
  const c = useUR();
  const ins = useSafeAreaInsets();
  const [r, setR] = useState(null);
  const [err, setErr] = useState('');
  const list = useRef(null);
  const load = useCallback(async () => {
    const x = await req('reads:thread', { id: String(id) });
    if (x.error) return setErr(t(x.error));
    keep(x.post);
    x.up.forEach(keep);
    x.replies.forEach(keep);
    setR(x);
  }, [id]);
  useEffect(() => { load(); return () => { req('reads:unwatch'); }; }, [load]); // eslint-disable-line react-hooks/set-state-in-effect -- (loads from the server and shows what came back)
  // (someone answered while it is open; or you did, from the writing screen)
  useEffect(() => onEvent('reads:reply', (d) => { if (d.parent === String(id)) load(); }), [id, load]);
  useEffect(() => onEvent('ur:posted', () => load()), [load]);
  const rows = r ? [...r.up.map((p) => ({ key: 'u' + p.id, id: p.id, kind: 'up' })), { key: 'm' + r.post.id, id: r.post.id, kind: 'main' }, { key: 'title', kind: 'title' }, ...r.replies.map((p, i) => ({ key: 'r' + p.id, id: p.id, kind: 'reply', depth: p.depth || 0, line: (r.replies[i + 1]?.depth || 0) > (p.depth || 0) }))] : [];
  useEffect(() => {
    if (!r || !focus) return;
    const i = rows.findIndex((x) => x.id === String(focus));
    if (i > 0) setTimeout(() => list.current?.scrollToIndex({ index: i, viewPosition: 0.5, animated: true }), 300);
  }, [r]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[st.bar, { paddingTop: ins.top + 4, borderBottomColor: c.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={st.corner}><Icon name="arrow-back-ios-new" size={22} color={c.text} /></Pressable>
        <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>{t('Thread')}</Text>
        <View style={st.corner} />
      </View>
      {err ? <Text style={{ color: c.muted, textAlign: 'center', marginTop: 40 }}>{err}</Text> : !r ? <ActivityIndicator color={c.muted} style={{ marginTop: 40 }} /> : (
        <FlatList
          ref={list}
          data={rows}
          keyExtractor={(x) => x.key}
          onScrollToIndexFailed={() => {}}
          renderItem={({ item }) => item.kind === 'title'
            ? <Text style={[st.title, { color: c.text, borderBottomColor: c.line }]}>{t('Replies')}{r.replies.length ? '' : `  ·  ${t('No replies yet.')}`}</Text>
            : <View style={{ paddingLeft: Math.min(item.depth || 0, 4) * 18 }}><ReadItem id={item.id} big={item.kind === 'main'} line={item.kind === 'up' || item.line} inThread={item.kind !== 'up'} /></View>}
          ListFooterComponent={<View style={{ height: 30 }} />}
        />
      )}
      {r ? (
        <Pressable onPress={() => router.push({ pathname: '/urcompose', params: { parent: r.post.id } })} style={[st.reply, { borderTopColor: c.line, backgroundColor: c.bg, paddingBottom: ins.bottom + 10 }]}>
          {s.me ? <Avatar u={s.me} size={30} /> : null}
          <Text style={{ color: c.muted, fontSize: 15 }}>{t('Reply to {name}…', { name: r.post.user?.username || '' })}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  corner: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { paddingHorizontal: 16, paddingVertical: 12, fontWeight: '700', fontSize: 15, borderBottomWidth: StyleSheet.hairlineWidth },
  reply: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
});

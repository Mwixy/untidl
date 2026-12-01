// A read of UnReads sent in a chat (a link to untidl.com/reads/<id>): its card; a tap opens it in UnReads.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Text } from './Txt';
import { Avatar, Icon } from './ui';
import { C, url } from '../lib/config';
import { req } from '../lib/data';
import { ago, keep, num } from '../lib/ureads';
import { t } from '../lib/i18n';

export const READ_RE = /(?:untidl\.com|localhost:\d+)\/(?:reads\/|#unreads\/)(\d{6,})/;
const cache = new Map();

export default function ReadCard({ id }) {
  const [r, setR] = useState(() => cache.get(id) || null);
  useEffect(() => {
    if (cache.has(id)) return;
    let live = true;
    req('reads:card', { id }).then((x) => { cache.set(id, x); if (live) setR(x); });
    return () => { live = false; };
  }, [id]);
  if (!r || r.error || r.gone || !r.post) return null;
  const p = r.post;
  const par = r.parent;
  const pics = (p.images || []).slice(0, 4);
  return (
    <Pressable onPress={() => { keep(p); router.push({ pathname: '/urthread', params: { id: p.id } }); }} style={({ pressed }) => [st.card, pressed && { opacity: 0.8 }]}>
      <View style={st.topRow}>
        <Text style={st.brand}>UNREADS</Text>
        {par && !par.gone ? <View style={st.replying}><Icon name="reply" size={12} color={C.muted} /><Text style={[st.muted, { fontSize: 11.5 }]} numberOfLines={1}>{t('Replying to @{name}', { name: par.user.username })}</Text></View> : null}
      </View>
      {/* (a reply: what it answers, small, above it, with the line of the conversation) */}
      {par && !par.gone ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 34, alignItems: 'center' }}><Avatar u={par.user} size={24} /><View style={st.line} /></View>
          <View style={{ flex: 1, paddingBottom: 6 }}>
            <Text style={[st.name, { fontSize: 13 }]} numberOfLines={1}>{par.user.displayName || par.user.username} <Text style={st.muted}>@{par.user.username} · {ago(par.at)}</Text></Text>
            {par.text ? <Text style={[st.muted, { fontSize: 13 }]} numberOfLines={2}>{par.text}</Text> : null}
          </View>
        </View>
      ) : par?.gone ? <Text style={[st.muted, { fontStyle: 'italic' }]}>{t('Replying to a read that is no longer here')}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Avatar u={p.user} size={34} />
        <View style={{ flex: 1 }}>
          <Text style={st.name} numberOfLines={1}>{p.user.displayName || p.user.username} <Text style={st.muted}>@{p.user.username} · {ago(p.at)}</Text></Text>
          {p.tag ? <Text style={st.muted}>› {p.tag}</Text> : null}
          {p.text ? <Text style={st.text} numberOfLines={6}>{p.text}</Text> : null}
          {pics.length ? (
            <View style={st.pics}>
              {pics.map((src, i) => <Image key={i} source={{ uri: url(src) }} style={[st.pic, pics.length > 1 && { width: '49%', height: 110 }]} contentFit="cover" />)}
            </View>
          ) : null}
          {p.quote && !p.quote.gone && !p.quote.more ? (
            <View style={st.quote}>
              <Text style={[st.name, { fontSize: 13 }]} numberOfLines={1}>{p.quote.user.username}</Text>
              {p.quote.text ? <Text style={[st.muted, { fontSize: 13 }]} numberOfLines={3}>{p.quote.text}</Text> : null}
            </View>
          ) : null}
          <View style={st.counts}>
            <Icon name="favorite-border" size={14} color={C.muted} /><Text style={st.muted}>{num(p.likes)}</Text>
            <Icon name="chat-bubble-outline" size={14} color={C.muted} /><Text style={st.muted}>{num(p.replies)}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  card: { width: 280, marginTop: 6, padding: 12, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.06)', gap: 6 },
  brand: { color: C.muted, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  replying: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  line: { flex: 1, width: 2, borderRadius: 1, marginTop: 4, marginBottom: -6, backgroundColor: 'rgba(255,255,255,0.18)', minHeight: 8 },
  pics: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 8, borderRadius: 10, overflow: 'hidden' },
  quote: { marginTop: 8, padding: 8, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.2)' },
  name: { color: C.strong, fontWeight: '700', fontSize: 14.5 },
  text: { color: C.text, fontSize: 14, lineHeight: 19, marginTop: 2 },
  pic: { width: '100%', height: 170, borderRadius: 8 },
  muted: { color: C.muted, fontSize: 13 },
  counts: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
});

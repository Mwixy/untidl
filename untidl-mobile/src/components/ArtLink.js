// Art sent to a chat (its link, untidl.com/art/ID, from a piece's share button): a card with the art, who made it, its
// caption and likes; tapping it opens their art page with it big (app/art.js). Gone: says so (art:piece:get).
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Text } from './Txt';
import { Avatar, Icon } from './ui';
import { url } from '../lib/config';
import { req } from '../lib/data';
import { uname } from '../lib/format';
import { t } from '../lib/i18n';

export const ART_RE = /untidl\.com\/art\/([a-z0-9]{6,24})\b/;

export default function ArtLink({ id }) {
  const [p, setP] = useState(null);
  useEffect(() => { req('art:piece:get', { id }).then((r) => setP(r.piece || { error: true })); }, [id]);
  if (!p) return <View style={[st.card, { backgroundColor: '#222' }]} />;
  if (p.error) return <View style={[st.card, st.gone]}><Icon name="palette" size={20} color="#fff" /><Text style={st.goneText}>{t('That art is gone.')}</Text></View>;
  return (
    <Pressable onPress={() => router.push({ pathname: '/art', params: { userId: p.user.id, piece: p.id } })} style={({ pressed }) => [st.card, pressed && { opacity: 0.85 }]}>
      <Image source={{ uri: url(p.photo) }} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={st.shade} />
      <View style={st.who}><Avatar u={p.user} size={22} frame={false} ring="#fff" /><Text style={st.name} numberOfLines={1}>{uname(p.user)}</Text></View>
      <View style={st.badge}><Icon name="palette" size={13} color="#fff" /><Text style={st.badgeText}>{t('Art')}</Text></View>
      {p.caption ? <Text style={st.caption} numberOfLines={2}>{p.caption}</Text> : null}
      <View style={st.likes}><Icon name="favorite" size={13} color="#fff" /><Text style={st.likesN}>{p.likes || 0}</Text></View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  card: { width: 200, height: 250, borderRadius: 16, overflow: 'hidden', backgroundColor: '#111', marginTop: 4 },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.18)' },
  who: { position: 'absolute', top: 8, left: 8, right: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: '#fff', fontWeight: '700', fontSize: 13, flexShrink: 1, textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 4 },
  badge: { position: 'absolute', right: 8, bottom: 7, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.45)' },
  badgeText: { color: '#fff', fontSize: 11.5, fontWeight: '800' },
  caption: { position: 'absolute', left: 8, right: 8, bottom: 26, color: '#fff', fontSize: 12.5, fontWeight: '600', textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4 },
  likes: { position: 'absolute', left: 8, bottom: 7, flexDirection: 'row', alignItems: 'center', gap: 3 },
  likesN: { color: '#fff', fontSize: 12, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 3 },
  gone: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  goneText: { color: 'rgba(255,255,255,0.8)', fontSize: 13 },
});

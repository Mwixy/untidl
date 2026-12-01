// A clip sent to a chat (its link, untidl.com/clip/ID): a card with its picture, who posted it, its caption and a
// play button; tapping it plays the clip full screen (app/clipview.js). Gone or private: says so (clips:get).
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Txt';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { url } from '../lib/config';
import { req } from '../lib/data';
import { uname } from '../lib/format';
import { Avatar, Icon } from './ui';
import { playClips } from '../lib/nav';
import { t } from '../lib/i18n';

export const CLIP_RE = /\/clip\/(\d{6,24})\b/;

export default function ClipLink({ id }) {
  const [c, setC] = useState(null);
  useEffect(() => { req('clips:get', { id }).then((r) => setC(r.clip || { error: r.error || 'gone' })); }, [id]);
  if (!c) return <View style={[st.card, { backgroundColor: '#222' }]} />;
  if (c.error) return <View style={[st.card, st.gone]}><Icon name="smart-display" size={20} color="#fff" /><Text style={st.goneText}>{t('This clip is not available.')}</Text></View>;
  return (
    <Pressable onPress={() => playClips([c], 0)} onLongPress={() => router.push(`/user/${c.user.id}`)} style={({ pressed }) => [st.card, pressed && { opacity: 0.85 }]}>
      {c.thumb ? <Image source={{ uri: url(c.thumb) }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <View style={st.shade} />
      <View style={st.who}><Avatar u={c.user} size={24} frame={false} ring="#fff" /><Text style={st.name} numberOfLines={1}>{uname(c.user)}</Text></View>
      <View style={st.play}><Icon name="play-arrow" size={30} color="#fff" /></View>
      {c.caption ? <Text style={st.caption} numberOfLines={2}>{c.caption}</Text> : null}
      <View style={st.likes}><Icon name="favorite" size={13} color="#fff" /><Text style={st.likesN}>{c.likes || 0}</Text></View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  card: { width: 160, height: 270, borderRadius: 16, overflow: 'hidden', backgroundColor: '#111', marginTop: 4 },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.22)' },
  who: { position: 'absolute', top: 8, left: 8, right: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: '#fff', fontWeight: '700', fontSize: 13, flexShrink: 1, textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 4 },
  play: { position: 'absolute', alignSelf: 'center', top: 107, width: 54, height: 54, borderRadius: 27, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  caption: { position: 'absolute', left: 8, right: 8, bottom: 26, color: '#fff', fontSize: 12.5, fontWeight: '600', textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4 },
  likes: { position: 'absolute', left: 8, bottom: 7, flexDirection: 'row', alignItems: 'center', gap: 3 },
  likesN: { color: '#fff', fontSize: 12, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 3 },
  gone: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  goneText: { color: 'rgba(255,255,255,0.8)', fontSize: 13 },
});

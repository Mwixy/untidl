// A story sent to a chat (its link, untidl.com/story/ID): a small card with its picture and whose it is; tapping
// it opens their stories (app/story.js). Gone or not allowed: says so (story:peek).
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Txt';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { url } from '../lib/config';
import { req } from '../lib/data';
import { uname } from '../lib/format';
import { Avatar, Icon } from './ui';
import { t } from '../lib/i18n';

export const STORY_RE = /\/story\/(\d{6,24})\b/;

export default function StoryLink({ id }) {
  const [p, setP] = useState(null);
  useEffect(() => { req('story:peek', { id }).then(setP); }, [id]);
  if (!p) return null;
  if (p.error) return <View style={[st.card, st.gone]}><Icon name="auto-stories" size={20} color="#fff" /><Text style={st.goneText}>{t('This story is gone.')}</Text></View>;
  return (
    <Pressable onPress={() => router.push({ pathname: '/story', params: { uid: p.user.id } })} style={({ pressed }) => [st.card, pressed && { opacity: 0.85 }]}>
      {p.thumb ? <Image source={{ uri: url(p.thumb) }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <View style={st.shade} />
      <View style={st.who}><Avatar u={p.user} size={26} frame={false} ring="#fff" /><Text style={st.name} numberOfLines={1}>{uname(p.user)}</Text></View>
      <View style={st.play}><Icon name="play-arrow" size={22} color="#fff" /></View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  card: { width: 150, height: 240, borderRadius: 16, overflow: 'hidden', backgroundColor: '#222', marginTop: 4 },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.2)' },
  who: { position: 'absolute', top: 8, left: 8, right: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: '#fff', fontWeight: '700', fontSize: 13, flexShrink: 1, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  play: { position: 'absolute', alignSelf: 'center', top: 98, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  gone: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  goneText: { color: 'rgba(255,255,255,0.8)', fontSize: 13 },
});

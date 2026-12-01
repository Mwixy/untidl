// A new notification while the app is open (a like, a comment, a follow… not a DM: those have their own): a card that
// slides down from the top for a few seconds, so it isn't missed. Tap: the notifications; swipe up or wait: gone.
// The web app's is public/js/notifs.js (from the bottom right on a PC).
import { useEffect, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Text } from './Txt';
import { Avatar, Icon, haptic } from './ui';
import { C, url } from '../lib/config';
import { onEvent } from '../lib/data';
import { uname } from '../lib/format';
import { t } from '../lib/i18n';

const KIND = {
  clip_like: ['favorite', '#ff3b5c', 'liked your clip'], clip_repost: ['repeat', C.green, 'reposted your clip'], clip_comment: ['mode-comment', '#5aa2ff', 'commented on your clip'],
  comment_reply: ['reply', '#5aa2ff', 'replied to your comment'], comment_like: ['favorite', '#ff3b5c', 'liked your comment'],
  creator_prize: ['emoji-events', '#ffc83d', 'You won a Clip of the Week prize!'], creator_milestone: ['star', '#58c7ff', 'Your clip reached a milestone!'],
  clip_approved: ['check-circle', C.green, 'Your clip is now public'], clip_rejected: ['error', C.red, 'Your clip was not approved'],
  friend_request: ['person-add', C.brand, 'sent you a friend request'], friend_accept: ['people', C.brand, 'accepted your friend request'],
  profile_like: ['thumb-up', '#ff3b5c', 'liked your profile'], story_like: ['favorite', '#ff3b5c', 'liked your story'],
  story_mention: ['alternate-email', '#5aa2ff', 'mentioned you'], clip_mention: ['alternate-email', '#5aa2ff', 'mentioned you'], bio_mention: ['alternate-email', '#5aa2ff', 'mentioned you'],
  follow: ['person-add', C.green, 'started following you'],
  unreads_activity: ['forum', '#6e3def', 'New UnReads notifications'],
  live: ['videocam', '#ff2d55', 'is LIVE now'], lives_open: ['videocam', '#ff2d55', 'LIVE is here!'],
};
const SHOW_MS = 5000;
let timer = null; // (there is one banner)

export default function NotifBanner() {
  const ins = useSafeAreaInsets();
  const [n, setN] = useState(null);
  const [y] = useState(() => new Animated.Value(-160));
  const hide = () => {
    clearTimeout(timer);
    Animated.timing(y, { toValue: -160, duration: 220, useNativeDriver: true }).start(() => setN(null));
  };
  useEffect(() => onEvent('notif', (item) => {
    if (!item) return;
    setN(item);
    haptic.light();
    y.setValue(-160);
    Animated.spring(y, { toValue: 0, useNativeDriver: true, friction: 8, tension: 70 }).start();
    clearTimeout(timer);
    timer = setTimeout(hide, SHOW_MS);
  }), [y]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pan] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy < -6,
    onPanResponderMove: (_, g) => y.setValue(Math.min(0, g.dy)),
    onPanResponderRelease: (_, g) => (g.dy < -30 ? hide() : Animated.spring(y, { toValue: 0, useNativeDriver: true }).start()),
  }));
  if (!n) return null;
  const k = KIND[n.kind] || ['notifications', C.brand, ''];
  const who = n.user ? uname(n.user) : '';
  return (
    <Animated.View {...pan.panHandlers} style={[st.wrap, { top: ins.top + 6, transform: [{ translateY: y }] }]} pointerEvents="box-none">
      <Pressable onPress={() => { hide(); if (n.kind === 'live' && n.live) router.push({ pathname: '/live', params: { id: n.live } }); else if (n.kind === 'lives_open') router.push('/lives'); else router.push('/notifs'); }} style={({ pressed }) => [st.card, pressed && { opacity: 0.9 }]}>
        <View>
          {n.user ? <Avatar u={n.user} size={40} frame={false} /> : <View style={[st.sys, { backgroundColor: k[1] }]}><Icon name={k[0]} size={20} color="#fff" /></View>}
          {n.user ? <View style={[st.badge, { backgroundColor: k[1] }]}><Icon name={k[0]} size={11} color="#fff" /></View> : null}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={st.title} numberOfLines={2}>{who ? <Text style={st.who}>{who} </Text> : null}{t(k[2])}</Text>
          {n.text ? <Text style={st.sub} numberOfLines={1}>{n.text}</Text> : null}
        </View>
        {n.clip?.thumb ? <Image source={{ uri: url(n.clip.thumb) }} style={st.thumb} contentFit="cover" /> : null}
      </Pressable>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 10, right: 10, zIndex: 1000, elevation: 20 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: 'rgba(32,33,36,0.97)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.12)', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
  sys: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', right: -3, bottom: -3, width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#202124' },
  title: { color: '#fff', fontSize: 14.5, lineHeight: 19 },
  who: { fontWeight: '700' },
  sub: { color: C.muted, fontSize: 13, marginTop: 2 },
  thumb: { width: 40, height: 52, borderRadius: 6 },
});

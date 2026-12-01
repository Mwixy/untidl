// A video in a chat message (server/chatvideo.js): m.video is
//   { processing: true }                    being converted on the server ("Preparing video…")
//   { failed: 'reason' }                    it could not be converted
//   { url, poster, duration, w, h }         ready: its picture with a play button; tapped, it plays full screen
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Txt';
import { Icon, haptic } from './ui';
import { C, url } from '../lib/config';
import { solo, unsolo } from '../lib/playing';
import { t } from '../lib/i18n';

const late = (m) => Date.now() - (m.ts || 0) > 30 * 60e3; // (still "processing" after this long: the server restarted while converting it)
const time = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export default function ChatVideo({ m, onHold, width = 230 }) {
  const v = m.video;
  const [open, setOpen] = useState(false);
  if (!v) return null;
  const stale = v.processing && late(m);
  if (v.failed || stale) {
    return (
      <Pressable onLongPress={onHold} delayLongPress={260} style={[st.box, st.failed, { width }]}>
        <Icon name="videocam-off" size={20} color={C.muted} />
        <Text style={st.failedText}>{t(v.failed || "We couldn't convert that video.")}</Text>
      </Pressable>
    );
  }
  const h = v.w && v.h ? Math.max(120, Math.min(320, width * (v.h / v.w))) : width * 1.2;
  if (v.processing) {
    return (
      <Pressable onLongPress={onHold} delayLongPress={260} style={[st.box, { width, height: Math.min(h, 220) }]}>
        <ActivityIndicator color="#fff" />
        <Text style={st.wait}>{t('Preparing video…')}</Text>
      </Pressable>
    );
  }
  return (
    <>
      <Pressable onPress={() => { haptic.light(); setOpen(true); }} onLongPress={onHold} delayLongPress={260} style={[st.box, { width, height: h }]}>
        {v.poster ? <Image source={{ uri: url(v.poster) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
        <View style={st.play}><Icon name="play-arrow" size={34} color="#fff" /></View>
        {v.duration ? <View style={st.dur}><Text style={st.durText}>{time(v.duration)}</Text></View> : null}
      </Pressable>
      {open ? <Player src={url(v.url)} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** full screen, playing at once, with the phone's own controls */
function Player({ src, onClose }) {
  const insets = useSafeAreaInsets();
  const player = useVideoPlayer(src, (p) => { solo(p); p.play(); });
  const close = () => { unsolo(player); onClose(); };
  return (
    <Modal visible animationType="fade" onRequestClose={close} supportedOrientations={['portrait', 'landscape']} statusBarTranslucent>
      <View style={st.full}>
        <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls allowsFullscreen allowsPictureInPicture={false} />
        <Pressable hitSlop={12} onPress={close} style={[st.close, { top: insets.top + 10 }]}><Icon name="close" size={24} color="#fff" /></Pressable>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  box: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', gap: 8 },
  play: { width: 58, height: 58, borderRadius: 29, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  dur: { position: 'absolute', right: 8, bottom: 8, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.6)' },
  durText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  wait: { color: '#fff', fontSize: 13, fontWeight: '600' },
  failed: { flexDirection: 'row', backgroundColor: C.bg1, paddingHorizontal: 14, paddingVertical: 12, justifyContent: 'flex-start' },
  failedText: { flex: 1, color: C.muted, fontSize: 14 },
  full: { flex: 1, backgroundColor: '#000' },
  close: { position: 'absolute', left: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
});

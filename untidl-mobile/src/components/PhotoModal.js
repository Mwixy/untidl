// Photos full screen, over everything (a system modal: it opens on top of UnReads and its tab bar too, where the app's
// own photo screen (app/media.js) could open behind it on iPhone). Swipe sideways between them, the count on top,
// tap to hide or show the buttons, close, share. Used by UnReads' reads (components/ReadItem.js).
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Txt';
import { Icon, haptic } from './ui';
import { url } from '../lib/config';

export default function PhotoModal({ list, start = 0, onClose }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState(start);
  const [chrome, setChrome] = useState(true);
  if (!list?.length) return null;
  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={onClose} statusBarTranslucent supportedOrientations={['portrait']}>
      <View style={st.wrap}>
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentOffset={{ x: start * width, y: 0 }}
          onMomentumScrollEnd={(e) => setAt(Math.round(e.nativeEvent.contentOffset.x / width))}>
          {list.map((src, i) => (
            <Pressable key={src + i} onPress={() => setChrome((v) => !v)} style={{ width, height }}>
              <Image source={{ uri: url(src) }} style={{ width, height }} contentFit="contain" transition={120} />
            </Pressable>
          ))}
        </ScrollView>
        {chrome ? (
          <View style={[st.top, { top: insets.top + 8 }]} pointerEvents="box-none">
            <Pressable hitSlop={10} onPress={() => { haptic.light(); onClose(); }} style={st.round}><Icon name="close" size={24} color="#fff" /></Pressable>
            {list.length > 1 ? <Text style={st.count}>{at + 1} / {list.length}</Text> : <View />}
            <Pressable hitSlop={10} onPress={() => Share.share({ url: url(list[at]), message: url(list[at]) }).catch(() => {})} style={st.round}><Icon name="ios-share" size={22} color="#fff" /></Pressable>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#000' },
  top: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  count: { color: '#fff', fontSize: 15, fontWeight: '700' },
});

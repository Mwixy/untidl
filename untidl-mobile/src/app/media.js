// A photo from a chat, full screen, as the phone's Photos app shows one: it grows out of where it was in the chat
// (and shrinks back there when closed), pinch to zoom, drag it around when zoomed, double tap to zoom in there (or
// back out), drag it down to close (the black behind fades as it goes), tap to hide or show the buttons, share. Opened
// from a group of photos (`list`, as JSON, and `index`), a swipe left or right goes to the next or the one before.
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, haptic } from '../components/ui';
import { Text } from '../components/Txt';

const SPRING = { damping: 22, stiffness: 220, mass: 0.9 };

export default function Media() {
  const params = useLocalSearchParams();
  const { x, y, rw, rh } = params;
  const [all] = useState(() => { try { return params.list ? JSON.parse(params.list) : null; } catch { return null; } });
  const first = Math.max(0, +params.index || 0);
  const [at, setAt] = useState(first);
  const { uri, w, h } = all?.[at] || params;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [chrome, setChrome] = useState(true);
  const ratio = +w && +h ? +h / +w : 1;
  // the photo's size on screen at rest: as big as fits
  const fw = Math.min(width, height / ratio);
  const fh = fw * ratio;
  // where it came from in the chat (its middle, and how much smaller it was)
  const from = +rw && at === first ? { dx: +x + +rw / 2 - width / 2, dy: +y + +rh / 2 - height / 2, s: Math.max(+rw / fw, +rh / fh) } : { dx: 0, dy: height * 0.25, s: 0.6 };

  const open = useSharedValue(0);
  const zoom = useSharedValue(1), zoomAt = useSharedValue(1);
  const tx = useSharedValue(0), ty = useSharedValue(0), txAt = useSharedValue(0), tyAt = useSharedValue(0);
  const drag = useSharedValue(0);
  const side = useSharedValue(0); // (a swipe to the next photo, while it goes)
  const axis = useSharedValue(0); // (0: not decided yet, 1: sideways, 2: down)

  useEffect(() => { open.value = withSpring(1, SPRING); }, []);
  const goBack = () => router.back();
  /* eslint-disable react-hooks/immutability -- (Reanimated's shared values are changed by setting .value) */
  const close = () => {
    haptic.light();
    zoom.value = withTiming(1, { duration: 180 });
    tx.value = withTiming(0, { duration: 180 });
    ty.value = withTiming(0, { duration: 180 });
    open.value = withTiming(0, { duration: 240 }, (done) => { if (done) runOnJS(goBack)(); });
  };
  // the next photo of the group (dir 1), or the one before (-1): it slides in from that side
  const go = (dir) => {
    const n = at + dir;
    if (!all || n < 0 || n >= all.length) { side.value = withSpring(0, SPRING); return; }
    haptic.select();
    setAt(n);
    side.value = dir * width * 0.35;
    side.value = withSpring(0, SPRING);
  };
  /* eslint-enable react-hooks/immutability */
  const many = !!all && all.length > 1;
  // (zoomed in: it can't be dragged further than its edges)
  const clampX = (v, z) => { 'worklet'; const m = Math.max(0, (fw * z - width) / 2); return Math.min(m, Math.max(-m, v)); };
  const clampY = (v, z) => { 'worklet'; const m = Math.max(0, (fh * z - height) / 2); return Math.min(m, Math.max(-m, v)); };

  const pinch = Gesture.Pinch()
    .onStart(() => { zoomAt.value = zoom.value; })
    .onUpdate((e) => { zoom.value = Math.max(0.8, Math.min(6, zoomAt.value * e.scale)); })
    .onEnd(() => {
      if (zoom.value < 1) { zoom.value = withSpring(1, SPRING); tx.value = withSpring(0, SPRING); ty.value = withSpring(0, SPRING); }
      else { tx.value = withSpring(clampX(tx.value, zoom.value), SPRING); ty.value = withSpring(clampY(ty.value, zoom.value), SPRING); }
    });
  const pan = Gesture.Pan()
    .averageTouches(true)
    .onStart(() => { txAt.value = tx.value; tyAt.value = ty.value; axis.value = 0; })
    .onUpdate((e) => {
      if (zoom.value > 1.01) { tx.value = txAt.value + e.translationX; ty.value = tyAt.value + e.translationY; return; }
      if (!axis.value && Math.abs(e.translationX) + Math.abs(e.translationY) > 10) axis.value = many && Math.abs(e.translationX) > Math.abs(e.translationY) ? 1 : 2;
      if (axis.value === 1) side.value = e.translationX;
      else if (axis.value === 2) drag.value = e.translationY;
    })
    .onEnd((e) => {
      if (zoom.value > 1.01) {
        tx.value = withSpring(clampX(tx.value + e.velocityX * 0.1, zoom.value), SPRING);
        ty.value = withSpring(clampY(ty.value + e.velocityY * 0.1, zoom.value), SPRING);
      } else if (axis.value === 1) {
        if (Math.abs(e.translationX) > 70 || Math.abs(e.velocityX) > 600) runOnJS(go)(e.translationX < 0 ? 1 : -1);
        else side.value = withSpring(0, SPRING);
      } else if (Math.abs(drag.value) > 110 || Math.abs(e.velocityY) > 900) {
        runOnJS(close)();
        drag.value = withTiming(0, { duration: 240 });
      } else drag.value = withSpring(0, SPRING);
    });
  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((e) => {
      if (zoom.value > 1.01) { zoom.value = withSpring(1, SPRING); tx.value = withSpring(0, SPRING); ty.value = withSpring(0, SPRING); return; }
      const z = 2.6;
      zoom.value = withSpring(z, SPRING);
      tx.value = withSpring(clampX((width / 2 - e.x) * (z - 1), z), SPRING);
      ty.value = withSpring(clampY((height / 2 - e.y) * (z - 1), z), SPRING);
    });
  const toggle = () => setChrome((v) => !v);
  const tap = Gesture.Tap().onEnd(() => { runOnJS(toggle)(); });
  const gestures = Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(doubleTap, tap));

  const photo = useAnimatedStyle(() => {
    const away = Math.min(1, Math.abs(drag.value) / (height * 0.6));
    return {
      transform: [
        { translateX: interpolate(open.value, [0, 1], [from.dx, 0]) + tx.value + side.value },
        { translateY: interpolate(open.value, [0, 1], [from.dy, 0]) + ty.value + drag.value },
        { scale: interpolate(open.value, [0, 1], [from.s, 1]) * zoom.value * (1 - away * 0.35) },
      ],
      borderRadius: interpolate(open.value, [0, 1], [14, 0]),
    };
  });
  const back = useAnimatedStyle(() => ({ opacity: open.value * (1 - Math.min(1, Math.abs(drag.value) / 350)) }));
  const bar = useAnimatedStyle(() => ({ opacity: open.value * (1 - Math.min(1, Math.abs(drag.value) / 120)) }));

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="light" hidden={!chrome} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, back]} />
      <GestureDetector gesture={gestures}>
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Animated.View style={[{ width: fw, height: fh, overflow: 'hidden' }, photo]}>
            <Image source={{ uri }} style={{ width: fw, height: fh }} contentFit="contain" />
          </Animated.View>
        </View>
      </GestureDetector>
      {chrome ? (
        <Animated.View style={[st.bar, { top: insets.top + 6 }, bar]}>
          <Pressable onPress={close} hitSlop={10} style={st.btn}><Icon name="close" size={22} color="#fff" /></Pressable>
          {many ? <Text style={st.count}>{at + 1} / {all.length}</Text> : null}
          <Pressable onPress={() => { haptic.light(); Share.share({ url: uri, message: uri }).catch(() => {}); }} hitSlop={10} style={st.btn}><Icon name="ios-share" size={20} color="#fff" /></Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { color: '#fff', fontSize: 15, fontWeight: '700' },
  btn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(40,40,40,0.7)', alignItems: 'center', justifyContent: 'center' },
});

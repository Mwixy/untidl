// Small shared pieces: pictures, icons, a pressable row, a bottom sheet, haptics.
import { onKeyboard } from '../lib/keyboard';
import { Children, Fragment, useEffect, useRef, useState } from 'react';
import Reanimated, { FadeInDown } from 'react-native-reanimated';
import { Animated, BackHandler, Dimensions, Keyboard, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from './Txt';
import { Portal } from './Portal';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import { C, IOS, url } from '../lib/config';
import { avatarUrl, statusColor } from '../lib/format';
import { S } from '../lib/data';
import { t } from '../lib/i18n';

export const haptic = {
  light: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  medium: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  select: () => Haptics.selectionAsync().catch(() => {}),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
};

// The icons: Apple's SF Symbols on iPhone (what iOS apps use), Google's Material icons on Android. The app names
// them by their Material name; SF says which symbol each one is on iPhone.
const SF = {
  waves: 'water.waves', 'arrow-downward': 'arrow.down', 'qr-code-scanner': 'qrcode.viewfinder', devices: 'laptopcomputer.and.iphone', computer: 'desktopcomputer', smartphone: 'iphone', language: 'globe', 'link-off': 'xmark.circle',
  'close-fullscreen': 'arrow.down.right.and.arrow.up.left', add: 'plus','add-circle-outline': 'plus.circle', 'add-box': 'plus.square', 'arrow-back': 'chevron.left', 'arrow-back-ios-new': 'chevron.left',
  'arrow-upward': 'arrow.up', block: 'nosign', call: 'phone.fill', cancel: 'xmark.circle.fill', 'card-giftcard': 'gift', chat: 'bubble.left.and.bubble.right',
  'chat-bubble': 'bubble.right.fill', textsms: 'ellipsis.message.fill', 'chat-bubble-outline': 'bubble.right', check: 'checkmark', 'check-box': 'checkmark.square.fill',
  'check-box-outline-blank': 'square', 'check-circle': 'checkmark.circle.fill', 'chevron-right': 'chevron.right', close: 'xmark',
  'content-copy': 'doc.on.doc', delete: 'trash', download: 'arrow.down.circle', edit: 'pencil', 'edit-square': 'square.and.pencil',
  'emoji-emotions': 'face.smiling', error: 'exclamationmark.circle.fill', 'error-outline': 'exclamationmark.triangle', explore: 'safari',
  favorite: 'heart.fill', 'favorite-border': 'heart', 'gif-box': 'photo.on.rectangle.angled', 'grid-on': 'square.grid.3x3', help: 'questionmark.circle',
  'keyboard-arrow-down': 'chevron.down', keyboard: 'keyboard', diamond: 'diamond.fill', headset: 'headphones', 'headset-off': 'headphones.slash', 'add-comment': 'text.bubble', 'smart-toy': 'cpu', bedtime: 'moon.fill', 'bedtime-off': 'moon', 'screen-share': 'rectangle.on.rectangle', bookmark: 'bookmark.fill', 'bookmark-border': 'bookmark', security: 'shield.lefthalf.filled', logout: 'rectangle.portrait.and.arrow.right', 'open-in-new': 'arrow.up.right.square', layers: 'square.stack.3d.up', link: 'link', lock: 'lock.fill', 'more-horiz': 'ellipsis',
  'music-note': 'music.note', notifications: 'bell', 'notifications-none': 'bell', people: 'person.2', person: 'person',
  'person-add': 'person.badge.plus', 'person-add-alt': 'person.badge.plus', 'person-add-alt-1': 'person.badge.plus', 'group-add': 'person.2.badge.plus',
  'how-to-reg': 'person.crop.circle.badge.checkmark', 'photo-camera': 'camera', 'photo-library': 'photo.on.rectangle', 'play-arrow': 'play.fill', pause: 'pause.fill', 'flash-on': 'bolt.fill', 'flash-off': 'bolt.slash.fill', 'phone-missed': 'phone.down.fill', 'call-made': 'phone.arrow.up.right.fill', 'call-received': 'phone.arrow.down.left.fill', autorenew: 'arrow.2.squarepath',
  poll: 'chart.bar', 'remove-circle-outline': 'minus.circle', repeat: 'arrow.2.squarepath', reply: 'arrowshape.turn.up.left.fill', search: 'magnifyingglass',
  send: 'paperplane.fill', 'ios-share': 'square.and.arrow.up', palette: 'paintpalette', 'video-library': 'play.square.stack', dashboard: 'chart.bar.xaxis', home: 'house.fill', settings: 'gearshape', tag: 'number', verified: 'checkmark.seal.fill', 'volume-up': 'speaker.wave.2.fill',
  'volume-off': 'speaker.slash.fill', forum: 'text.bubble', 'mode-comment': 'bubble.right.fill', 'thumb-up': 'hand.thumbsup.fill', 'format-quote': 'quote.opening', 'lock-outline': 'lock', 'arrow-forward-ios': 'chevron.right', image: 'photo', shield: 'shield', 'system-update': 'arrow.down.app', shop: 'bag', 'thumb-down': 'hand.thumbsdown.fill',
  'alternate-email': 'at', 'emoji-events': 'trophy', campaign: 'megaphone', shuffle: 'shuffle', 'menu-book': 'book', schedule: 'clock',
  visibility: 'eye', 'call-end': 'phone.down.fill', mic: 'mic.fill', 'mic-off': 'mic.slash.fill', apps: 'square.grid.2x2', 'military-tech': 'rosette', public: 'globe', videocam: 'video.fill', 'push-pin': 'pin.fill', 'more-vert': 'ellipsis',
  forward: 'arrowshape.turn.up.right.fill', 'info-outline': 'info.circle', 'fast-forward': 'forward.fill', flag: 'flag', 'not-interested': 'hand.thumbsdown',
  'emoji-emotions-outline': 'face.smiling', 'location-on': 'mappin.circle.fill', 'auto-stories': 'plus.circle.dashed', 'visibility-off': 'eye.slash',
  'radio-button-checked': 'largecircle.fill.circle', 'radio-button-unchecked': 'circle', 'smart-display': 'play.rectangle', 'account-circle': 'person.crop.circle',
};
export const Icon = ({ name, size = 24, color = C.text, style }) => (IOS && SF[name]
  ? <SymbolView name={SF[name]} size={size * 0.92} tintColor={color} weight="medium" style={[{ width: size, height: size }, style]} />
  : <MaterialIcons name={name} size={size} color={color} style={style} />);

// the web app's sticker icon (public/js/icons.js 'sticker'): a sticker with a peeled corner and a smile
const STICKER_SVG = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI+PHBhdGggZmlsbD0iI2ZmZiIgZD0iTTE5IDNINWEyIDIgMCAwIDAtMiAydjE0YTIgMiAwIDAgMCAyIDJoOWw3LTdWNWEyIDIgMCAwIDAtMi0yek04LjUgOGExLjUgMS41IDAgMSAxIDAgMyAxLjUgMS41IDAgMCAxIDAtM3ptNyAwYTEuNSAxLjUgMCAxIDEgMCAzIDEuNSAxLjUgMCAwIDEgMC0zek0xNCAxOS41VjE1YTEgMSAwIDAgMSAxLTFoNC41TDE0IDE5LjV6TTcuMiAxMy41aDkuNmE1IDUgMCAwIDEtOS42IDB6Ii8+PC9zdmc+';
/** a sticker's icon (not a smiley: that is emoji), in any colour */
export const StickerIcon = ({ size = 22, color = C.muted }) => <Image source={{ uri: STICKER_SVG }} style={{ width: size, height: size }} tintColor={color} contentFit="contain" />;

/**
 * The profile picture frame over an avatar, as on the web (app.css .av-frame). The drawn frames are pictures made
 * from the web's CSS (public/frames/app/<name>.png: twice the avatar's size, the avatar in the middle); Pastel is
 * its own animated picture; a custom one (Tide Pro, or a frame staff shared) is placed by its fit, as on the web.
 */
const LEGENDARY = new Set(['eclipse', 'nebula', 'phoenix', 'prism', 'frostfire', 'sapphire', 'amethyst', 'ruby', 'topaz', 'jade', 'obsidian', 'celestial', 'solstice', 'tidal', 'thunder', 'venom', 'bloodmoon', 'starlight', 'quasar', 'supernova', 'borealis', 'sakuranight', 'goldleaf', 'platinum', 'opal', 'abyss', 'inferno', 'glacier', 'cyber', 'synthwave', 'vaporwave', 'holo', 'plasma', 'ember', 'twilight', 'midnight', 'spectrum', 'mythic', 'divine', 'dragon', 'koi', 'lotus', 'orchid', 'candy', 'bubblegum', 'mint', 'lagoon', 'sandstorm', 'meteor', 'cosmos']);
function Frame({ u, size }) {
  const [ratio, setRatio] = useState(1);
  if (!u?.frame || size < 28) return null;
  if (u.frame === 'custom' || u.frame.startsWith('x:')) {
    if (!/^\/media\/[a-f0-9]{40}\.(png|gif|webp|jpg)$/.test(u.frameImg || '')) return null;
    const f = u.frameFit || {};
    const box = size * 1.4;
    const w = size * (+f.s || 1.4);
    const h = w * ratio;
    return (
      <View pointerEvents="none" style={{ position: 'absolute', left: -size * 0.2, top: -size * 0.2, width: box, height: box, overflow: 'hidden' }}>
        <Image source={{ uri: url(u.frameImg) }} onLoad={(e) => e.source?.width && setRatio(e.source.height / e.source.width)}
          style={{ position: 'absolute', width: w, height: h, left: (box - w) / 2 + size * (+f.x || 0), top: (box - h) / 2 + size * (+f.y || 0) }} />
      </View>
    );
  }
  if (u.frame === 'pastel') {
    return <Image pointerEvents="none" source={{ uri: url(size <= 48 ? '/frames/pastel-sm.webp' : '/frames/pastel.webp') }} style={{ position: 'absolute', left: -size * 0.2425, top: -size * 0.291, width: size * 1.5, height: size * 1.5 }} />;
  }
  if (!/^[a-z]+$/.test(u.frame)) return null;
  // (a Legendary frame moves where the avatar is big (a profile, a call): an animated picture there; a still one in lists)
  const moving = size > 56 && LEGENDARY.has(u.frame);
  return <Image pointerEvents="none" source={{ uri: url(`/frames/app/${u.frame}.${moving ? 'webp' : 'png'}`) }} style={{ position: 'absolute', left: -size / 2, top: -size / 2, width: size * 2, height: size * 2 }} cachePolicy="memory-disk" />;
}

export function Avatar({ u, size = 40, status = false, src, ring, frame = true, preview = false }) {
  if (S.me?.hideFrames && !preview) frame = false; // (Hide Frames, Tide Pro: the store's pictures still show them)
  const st = u?.status === 'invisible' ? 'offline' : u?.status;
  const dot = Math.max(10, Math.round(size * 0.3));
  return (
    <View style={{ width: size, height: size }}>
      <Image source={{ uri: src ? url(src) : avatarUrl(u) }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.bg1, ...(ring ? { borderWidth: 2, borderColor: ring } : {}) }} transition={120} cachePolicy="memory-disk" />
      {frame && !src && !ring ? <Frame u={u} size={size} /> : null}
      {status && st && st !== 'offline' ? (
        <View style={{ position: 'absolute', right: -1, bottom: -1, width: dot + 4, height: dot + 4, borderRadius: (dot + 4) / 2, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: statusColor(st) }} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * A screen's parts sliding up into place one after another when it opens (Tide, Boost, Menü…): each child of
 * Stagger rises in a little after the one before (the first eight; the rest with them).
 */
export function Stagger({ children, gap = 0 }) {
  let i = 0;
  return Children.map(children, (child) => (child ? (
    <Reanimated.View entering={FadeInDown.delay(Math.min(i++, 8) * 55).duration(320)} style={gap ? { marginBottom: gap } : null}>{child}</Reanimated.View>
  ) : null));
}

/** a row that dims under the finger, like iOS lists */
export function Row({ onPress, onLongPress, style, children }) {
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={350} style={({ pressed }) => [style, pressed && { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
      {children}
    </Pressable>
  );
}

export const Badge = ({ n, color = C.brand, text = C.onBrand }) => (n ? (
  <View style={{ minWidth: 22, height: 22, paddingHorizontal: 7, borderRadius: 11, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ color: text, fontSize: 12.5, fontWeight: '800' }}>{n > 99 ? '99+' : n}</Text>
  </View>
) : null);

/**
 * A sheet from the bottom over a dimmed screen: tapping the dim part, swiping the sheet down, or the back button
 * closes it. `actions`: [{ label, icon, danger, onPress }] (or pass children), with an optional `title` over them.
 * A list of actions is a floating card (the actions with their icons in round bubbles) and Cancel under it, the
 * same on both phones; with children it is a sheet from the edge. It is drawn in the PortalHost (not a system
 * window; `inline` draws it right there, for screens shown over everything), and an action runs once the sheet has
 * gone, so it may open another sheet or the photo library.
 */
export const Sheet = (props) => <DrawnSheet {...props} />;
function DrawnSheet({ visible, onClose, actions, header, title, children, tall, inline, height }) {
  const insets = useSafeAreaInsets();
  const H = Dimensions.get('window').height;
  const y = useState(() => new Animated.Value(H))[0];
  const fade = useState(() => new Animated.Value(0))[0];
  const [shown, setShown] = useState(visible);
  const close = useRef(onClose);
  const after = useRef(null); // (the action to run once it has slid away)
  const [kb, setKb] = useState(0); // (a box in the sheet is typed in: the sheet sits on the keyboard)
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!shown) return;
    return onKeyboard(setKb);
  }, [shown]);
  useEffect(() => {
    if (visible) {
      setShown(true); // eslint-disable-line react-hooks/set-state-in-effect -- (it has to be there before it can slide in)
      y.setValue(H);
      Animated.parallel([
        Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 26, stiffness: 260, mass: 0.9 }),
        Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else if (shown) {
      Animated.parallel([
        Animated.timing(y, { toValue: H, duration: 200, useNativeDriver: true }),
        Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start(() => {
        setShown(false);
        const run = after.current;
        after.current = null;
        if (run) setTimeout(run, 30);
      });
    }
  }, [visible]);  
  useEffect(() => {
    if (!shown) return;
    const b = BackHandler.addEventListener('hardwareBackPress', () => { close.current(); return true; });
    return () => b.remove();
  }, [shown]);
  // eslint-disable-next-line react-hooks/refs -- (the handlers read the ref when dragged, not while drawing)
  const [pan] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 90 || g.vy > 0.8) close.current();
      else Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 24, stiffness: 300 }).start();
    },
  }));
  // (inline: drawn right where it is, for screens shown over everything, which the PortalHost would sit behind)
  const Wrap = inline ? Fragment : Portal;
  return (
    <Wrap>
      {shown ? (
        <View style={[StyleSheet.absoluteFill, inline && { zIndex: 50 }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.55)', opacity: fade }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          </Animated.View>
          {/* (a sheet with a scrolling list inside is dragged by its top only, so the list scrolls) */}
          {actions && !children && !header ? (
            // a list of actions: a floating card, and Cancel on its own under it
            <Animated.View {...pan.panHandlers} style={[sh.float, { bottom: insets.bottom + 8, transform: [{ translateY: y }] }]}>
              <View style={sh.card}>
                {title ? <Text style={sh.title} numberOfLines={2}>{title}</Text> : null}
                <ScrollView bounces={false} style={{ maxHeight: H * 0.6 }}>
                  {actions.map((a, i) => (
                    <Pressable key={i} onPress={() => { haptic.light(); after.current = a.onPress; onClose(); }} style={({ pressed }) => [sh.row, (i > 0 || title) && sh.rowLine, pressed && { backgroundColor: 'rgba(255,255,255,0.07)' }]}>
                      {a.icon ? <View style={[sh.bubble, a.danger && { backgroundColor: 'rgba(237,66,69,0.16)' }]}><Icon name={a.icon} size={19} color={a.danger ? C.red : C.strong} /></View> : null}
                      <Text style={[sh.rowText, a.danger && { color: C.red }]} numberOfLines={1}>{a.label}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
              <Pressable onPress={onClose} style={({ pressed }) => [sh.card, sh.cancel, pressed && { opacity: 0.8 }]}><Text style={sh.cancelText}>{t('Cancel')}</Text></Pressable>
            </Animated.View>
          ) : (
          <Animated.View {...(children ? {} : pan.panHandlers)} style={[sh.sheet, { paddingBottom: kb ? 10 : insets.bottom + 10, bottom: kb, transform: [{ translateY: y }] }, tall && { height: kb ? Math.min(H * (height || 0.72), H - kb - insets.top - 12) : H * (height || 0.72) }]}>
            <View {...(children ? pan.panHandlers : {})} style={{ paddingBottom: 2 }}><View style={sh.grab} />{title ? <Text style={[sh.title, { borderBottomWidth: 0 }]}>{title}</Text> : null}{header}</View>
            {actions?.map((a, i) => (
              <Pressable key={i} onPress={() => { after.current = a.onPress; onClose(); }} style={({ pressed }) => [sh.action, pressed && { backgroundColor: 'rgba(255,255,255,0.07)' }]}>
                {a.icon ? <View style={[sh.actionIc, a.danger && { backgroundColor: 'rgba(237,66,69,0.14)' }]}><Icon name={a.icon} size={21} color={a.danger ? C.red : C.strong} /></View> : null}
                <Text style={[sh.actionText, a.danger && { color: C.red }]}>{a.label}</Text>
              </Pressable>
            ))}
            {tall ? <View style={{ flex: 1 }}>{children}</View> : children}
          </Animated.View>
          )}
        </View>
      ) : null}
    </Wrap>
  );
}
const sh = StyleSheet.create({
  float: { position: 'absolute', left: 8, right: 8, gap: 8 },
  card: { borderRadius: 24, backgroundColor: C.bg2, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.08)' },
  title: { color: C.muted, fontSize: 13, fontWeight: '700', textAlign: 'center', paddingHorizontal: 18, paddingVertical: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 56, paddingHorizontal: 14 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.08)' },
  bubble: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, color: C.strong, fontSize: 16.5, fontWeight: '600' },
  cancel: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: C.strong, fontSize: 17, fontWeight: '800' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.bg2, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 8, paddingHorizontal: 10 },
  grab: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)', marginBottom: 10 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 54, paddingHorizontal: 10, borderRadius: 12 },
  actionIc: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.07)', alignItems: 'center', justifyContent: 'center' },
  actionText: { color: C.strong, fontSize: 16.5, fontWeight: '500' },
});


/** a button in the system navigation bar: the icon alone, as iOS bar buttons are */
export function HeaderBtn({ icon, onPress, dot, color = C.strong }) {
  return (
    <Pressable onPress={() => { haptic.light(); onPress(); }} hitSlop={10} style={({ pressed }) => [{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.5 }]}>
      <Icon name={icon} size={23} color={color} />
      {dot ? <View style={{ position: 'absolute', top: 2, right: 0, width: 9, height: 9, borderRadius: 5, backgroundColor: C.red }} /> : null}
    </Pressable>
  );
}

/** a page's header like the web app's (.ap-head): a big bold title, round buttons on the right */
export function ApHead({ title, children, style }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[{ paddingTop: insets.top + 8, paddingLeft: 18, paddingRight: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.bg }, style]}>
      <Text style={{ flex: 1, color: C.strong, fontSize: 30, fontWeight: '800', letterSpacing: -0.6 }} numberOfLines={1}>{title}</Text>
      {children}
    </View>
  );
}
export function RoundBtn({ icon, onPress, dot, size = 40 }) {
  return (
    <Pressable onPress={() => { haptic.light(); onPress(); }} hitSlop={6} style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.bg1, alignItems: 'center', justifyContent: 'center' }, pressed && { transform: [{ scale: 0.92 }], backgroundColor: C.bg2 }]}>
      <Icon name={icon} size={22} color={C.strong} />
      {dot ? <View style={{ position: 'absolute', top: 1, right: 1, width: 11, height: 11, borderRadius: 6, backgroundColor: C.red, borderWidth: 2, borderColor: C.bg }} /> : null}
    </Pressable>
  );
}
/** a search box like the web app's (.ap-search) */
export function SearchBox({ value, onChangeText, placeholder, style, autoFocus }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, borderRadius: 12, backgroundColor: C.bg1, paddingHorizontal: 12, marginHorizontal: 16, marginBottom: 10 }, style]}>
      <Icon name="search" size={20} color={C.muted} />
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={C.muted} style={{ flex: 1, color: C.strong, fontSize: 16, paddingVertical: 0 }} keyboardAppearance={C.scheme} selectionColor={C.brand} autoCorrect={false} returnKeyType="search" autoFocus={autoFocus} />
      {value ? <Pressable hitSlop={8} onPress={() => onChangeText('')}><Icon name="cancel" size={18} color={C.faint} /></Pressable> : null}
    </View>
  );
}

/** the web app's custom emoji token <:name:hash.ext> as a picture inside text */
export const emojiUrl = (hashExt) => url(`/media/${hashExt}`);

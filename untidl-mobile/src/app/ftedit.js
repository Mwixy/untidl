// FriendTidl: your card. Two parts: the avatar (a big picture at the top; under it a row of parts: Face, Eyes, Mouth,
// Hair, Glasses, Hats, Clothes, Background, each with its colours and a grid of choices drawn on your own face) and
// About you (a 200-character bio, and lines like "Currently Playing: …" that can be changed, removed or added to).
// Saved with ft:save (the server checks the words: no phone numbers, other apps' usernames or dating).
import { useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View, useWindowDimensions } from 'react-native';
import { Stack, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert } from '../lib/alert';
import { Text, TextInput } from '../components/Txt';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, haptic } from '../components/ui';
import FtAvatar from '../components/FtAvatar';
import { C } from '../lib/config';
import { S, changed, req } from '../lib/data';
import { ACC_C, BG, BROWS, CHEEKS, CLOTH_C, DEFAULT, EYES, EYE_C, GLASSES, HAIRS, HAIR_C, HATS, HEADS, MOUTHS, SHIRTS, SKIN, randomAvatar } from '../lib/ftavatar';
import { FIELD_ICONS, FIELD_NAMES, GENDERS } from '../lib/ftfields';
import { t } from '../lib/i18n';

const BIO_MAX = 200;
const STARTER = [{ k: 'playing', v: '' }, { k: 'song', v: '' }, { k: 'movie', v: '' }];

// the avatar's parts: [name, colour rows [[key, colours, title]], choice grids [[key, names, title, crop]]]
const TABS = [
  ['Face', [['skin', SKIN, 'Skin']], [['head', HEADS, 'Face shape', 'head'], ['cheeks', CHEEKS, 'Cheeks', 'head']], 'face-man-outline'],
  ['Eyes', [['eyeC', EYE_C, 'Eye colour']], [['eyes', EYES, 'Eyes', 'head'], ['brows', BROWS, 'Eyebrows', 'head']], 'eye-outline'],
  ['Mouth', [], [['mouth', MOUTHS, 'Expression', 'head']], 'emoticon-happy-outline'],
  ['Hair', [['hairC', HAIR_C, 'Hair colour']], [['hair', HAIRS, 'Hairstyle', null]], 'hair-dryer-outline'],
  ['Glasses', [['glassC', ACC_C, 'Glasses colour']], [['glasses', GLASSES, 'Glasses', 'head']], 'glasses'],
  ['Hats', [['hatC', ACC_C, 'Colour']], [['hat', HATS, 'Hats and more', null]], 'hat-fedora'],
  ['Clothes', [['shirtC', CLOTH_C, 'Colour']], [['shirt', SHIRTS, 'Top', null]], 'tshirt-crew-outline'],
  ['Background', [['bg', BG, 'Background']], [], 'palette-outline'],
];

export default function FtEdit() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const mine = S.ftMine?.profile;
  const [a, setA] = useState(mine?.avatar || DEFAULT);
  const [name, setName] = useState(mine?.name || '');
  const [bio, setBio] = useState(mine?.bio || '');
  const [fields, setFields] = useState(mine?.fields?.length ? mine.fields : STARTER);
  const [on, setOn] = useState(mine ? mine.on : true);
  const [part, setPart] = useState('avatar'); // 'avatar' | 'about'
  const [tab, setTab] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (!mine) setA(randomAvatar()); }, []); // eslint-disable-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect -- (a new card starts as someone)
  const pop = useSharedValue(1);
  const bump = () => { pop.value = withSequence(withTiming(0.94, { duration: 70 }), withSpring(1, { damping: 7, stiffness: 260 })); }; // eslint-disable-line react-hooks/immutability -- (Reanimated)
  const popSt = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const set = (k, v) => { haptic.select(); setA((x) => ({ ...x, [k]: v })); setDirty(true); bump(); };
  const cell = Math.floor((width - 16 * 2 - 12 * 2) / 3);
  const [, colours, grids] = TABS[tab];

  const save = async () => {
    if (!name.trim()) { setPart('about'); return Alert.alert('FriendTidl', t('Write your first name.')); }
    setBusy(true);
    const r = await req('ft:save', { name: name.trim(), avatar: a, bio, fields: fields.filter((f) => f.v.trim()), on });
    setBusy(false);
    if (r.error) return Alert.alert('FriendTidl', t(r.error));
    S.ftMine = r;
    changed();
    haptic.success();
    router.back();
  };
  const close = () => {
    if (!dirty) return router.back();
    Alert.alert(t('Leave without saving?'), t('Your changes will be lost.'), [{ text: t('Cancel'), style: 'cancel' }, { text: t('Leave'), style: 'destructive', onPress: () => router.back() }]);
  };
  // (Android's back: as the X; Sosyal under it would take it otherwise)
  useEffect(() => { const b = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; }); return () => b.remove(); });
  const setField = (i, patch) => { setFields((l) => l.map((f, j) => (j === i ? { ...f, ...patch } : f))); setDirty(true); };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <View style={[st.head, { paddingTop: insets.top + 4 }]}>
        <Pressable onPress={close} hitSlop={12}><Icon name="close" size={28} color={C.strong} /></Pressable>
        <Text style={st.title}>{t('Your FriendTidl card')}</Text>
        <Pressable onPress={save} disabled={busy} hitSlop={12} style={({ pressed }) => [st.saveBtn, (pressed || busy) && { opacity: 0.6 }]}><Text style={st.done}>{t('Save')}</Text></Pressable>
      </View>
      <View style={st.seg}>
        {[['avatar', 'Avatar'], ['about', 'About you']].map(([k, l]) => (
          <Pressable key={k} onPress={() => { haptic.select(); setPart(k); }} style={[st.segBtn, part === k && st.segOn]}><Text style={[st.segText, part === k && { color: C.strong }]}>{t(l)}</Text></Pressable>
        ))}
      </View>

      {part === 'avatar' ? (
        <>
          <View style={[st.preview, { backgroundColor: BG[a.bg] }]}>
            <Animated.View style={popSt}><FtAvatar a={a} size={250} radius={0} /></Animated.View>
            <Pressable onPress={() => { haptic.medium(); setA(randomAvatar()); setDirty(true); bump(); }} style={({ pressed }) => [st.dice, pressed && { transform: [{ scale: 0.92 }] }]}>
              <MaterialCommunityIcons name="dice-5" size={20} color="#1b1530" /><Text style={st.diceText}>{t('Surprise me')}</Text>
            </Pressable>
          </View>
          <View style={st.sheet}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.tabs} contentContainerStyle={{ paddingHorizontal: 8 }}>
            {TABS.map(([name, , , ic], i) => (
              <Pressable key={name} onPress={() => { haptic.select(); setTab(i); }} style={st.tab}>
                <MaterialCommunityIcons name={ic} size={26} color={tab === i ? '#4ea4ff' : C.muted} />
                <Text style={[st.tabText, tab === i && { color: '#4ea4ff' }]}>{t(name)}</Text>
                <View style={[st.tabLine, tab === i && { backgroundColor: '#4ea4ff' }]} />
              </Pressable>
            ))}
          </ScrollView>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 30, gap: 14 }}>
            {colours.map(([k, list, title]) => (
              <View key={k} style={{ gap: 8 }}>
                <Text style={st.h}>{t(title)}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                  {list.map((c, i) => (
                    <Pressable key={c + i} onPress={() => set(k, i)} style={[st.swatchBox, a[k] === i && st.swatchOn]}>
                      <View style={[st.swatch, { backgroundColor: c }]}>{a[k] === i ? <Icon name="check" size={20} color={k === 'bg' && (i === 11) || c === '#f2f2f2' || c === '#f5f5f5' || c === '#ffe3d1' ? '#1b1530' : '#fff'} /> : null}</View>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ))}
            {grids.map(([k, names, title, crop]) => (
              <View key={k} style={{ gap: 8 }}>
                <Text style={st.h}>{t(title)}</Text>
                <View style={st.grid}>
                  {names.map((n, i) => (
                    <Pressable key={n} onPress={() => set(k, i)} style={({ pressed }) => [st.choice, { width: cell, height: cell }, a[k] === i && st.choiceOn, pressed && { transform: [{ scale: 0.95 }] }]}>
                      <FtAvatar a={{ ...a, [k]: i }} size={cell - 14} crop={crop || undefined} noBg radius={14} />
                      {a[k] === i ? <View style={st.tick}><Icon name="check" size={14} color="#fff" /></View> : null}
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
          </View>
        </>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, gap: 16 }} keyboardShouldPersistTaps="handled">
            <View style={{ gap: 8 }}>
              <Text style={st.h}>{t('First name')}</Text>
              <TextInput value={name} onChangeText={(v) => { setName(v.replace(/[^\p{L}' -]/gu, '').slice(0, 20)); setDirty(true); }} placeholder={t('Your first name')} placeholderTextColor={C.faint} style={[st.input, { fontSize: 18, fontWeight: '700' }]} keyboardAppearance={C.scheme} autoCapitalize="words" autoComplete="given-name" maxLength={20} />
              <Text style={st.count}>{t('Shown big on your card. Only your first name.')}</Text>
            </View>
            <View style={{ gap: 8 }}>
              <Text style={st.h}>{t('About you')}</Text>
              <TextInput value={bio} onChangeText={(v) => { setBio(v.slice(0, BIO_MAX)); setDirty(true); }} multiline maxLength={BIO_MAX} placeholder={t('What are you into? What are you looking for in a friend?')} placeholderTextColor={C.faint} style={[st.input, { minHeight: 96, textAlignVertical: 'top' }]} keyboardAppearance={C.scheme} />
              <Text style={st.count}>{bio.length}/{BIO_MAX}</Text>
            </View>
            <View style={{ gap: 10 }}>
              <Text style={st.h}>{t('About me in a few lines')}</Text>
              {fields.map((f, i) => (
                <View key={i} style={st.fieldRow}>
                  <View style={st.fieldIcon}><Icon name={FIELD_ICONS[f.k] || 'label'} size={18} color={C.brand} /></View>
                  <View style={{ flex: 1, gap: 4 }}>
                    {f.k === 'custom'
                      ? <TextInput value={f.label || ''} onChangeText={(v) => setField(i, { label: v.slice(0, 24) })} placeholder={t('Title (like "Pet")')} placeholderTextColor={C.faint} style={st.fieldLabelInput} keyboardAppearance={C.scheme} />
                      : <Text style={st.fieldLabel}>{t(FIELD_NAMES[f.k])}</Text>}
                    {f.k === 'gender' ? (
                      <View style={st.genders}>
                        {GENDERS.map(([k, l]) => (
                          <Pressable key={k} onPress={() => { haptic.select(); setField(i, { v: k }); }} style={[st.gender, f.v === k && st.genderOn]}><Text style={[st.genderText, f.v === k && { color: '#fff' }]}>{t(l)}</Text></Pressable>
                        ))}
                      </View>
                    ) : <TextInput value={f.v} onChangeText={(v) => setField(i, { v: v.slice(0, 60) })} placeholder={t('Write it here')} placeholderTextColor={C.faint} style={st.fieldInput} keyboardAppearance={C.scheme} />}
                  </View>
                  <Pressable onPress={() => { haptic.light(); setFields((l) => l.filter((_, j) => j !== i)); setDirty(true); }} hitSlop={10}><Icon name="remove-circle-outline" size={22} color={C.muted} /></Pressable>
                </View>
              ))}
              {fields.length < 8 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {[...Object.keys(FIELD_NAMES).filter((k) => !fields.some((f) => f.k === k)), 'custom'].map((k) => (
                    <Pressable key={k} onPress={() => { haptic.light(); setFields((l) => [...l, k === 'custom' ? { k, label: '', v: '' } : { k, v: '' }]); setDirty(true); }} style={st.addChip}>
                      <Icon name="add" size={16} color={C.strong} /><Text style={st.addChipText}>{k === 'custom' ? t('Your own') : t(FIELD_NAMES[k])}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}
            </View>
            <View style={st.onRow}>
              <View style={{ flex: 1 }}><Text style={st.onTitle}>{t('Show me in FriendTidl')}</Text><Text style={st.onSub}>{t('Off: nobody new sees your card. Your friends stay your friends.')}</Text></View>
              <Switch value={on} onValueChange={(v) => { haptic.select(); setOn(v); setDirty(true); }} trackColor={{ true: C.brand }} />
            </View>
            <View style={st.rule}><Icon name="shield" size={18} color={C.muted} /><Text style={st.ruleText}>{t('FriendTidl is only for friends. No dating, phone numbers or other apps\' usernames: they can\'t be saved, and people who try get reported.')}</Text></View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 },
  title: { color: C.strong, fontSize: 18, fontWeight: '800' },
  done: { color: C.onBrand, fontSize: 15, fontWeight: '900' },
  saveBtn: { backgroundColor: C.brand, paddingHorizontal: 16, height: 34, borderRadius: 17, justifyContent: 'center' },
  seg: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 10, backgroundColor: C.bg1, borderRadius: 12, padding: 3 },
  segBtn: { flex: 1, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.bg2 },
  segText: { color: C.muted, fontWeight: '800', fontSize: 14 },
  preview: { height: 250, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingTop: 8 },
  dice: { position: 'absolute', right: 12, bottom: 22, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.85)' },
  diceText: { color: '#1b1530', fontWeight: '800', fontSize: 13.5 },
  sheet: { flex: 1, marginTop: -16, backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden' },
  tabs: { flexGrow: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  tab: { alignItems: 'center', paddingTop: 12, paddingHorizontal: 12, gap: 3, minWidth: 74 },
  tabText: { color: C.muted, fontWeight: '700', fontSize: 11.5 },
  tabLine: { height: 3, alignSelf: 'stretch', borderRadius: 2, marginTop: 7 },
  h: { color: C.strong, fontSize: 17, fontWeight: '900' },
  swatchBox: { width: 48, height: 48, borderRadius: 24, borderWidth: 3, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderColor: '#4ea4ff' },
  swatch: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.15)' },
  picked: { borderColor: '#4ea4ff', backgroundColor: 'rgba(78,164,255,0.1)' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  choice: { borderRadius: 20, borderWidth: 2.5, borderColor: C.bg2, backgroundColor: C.bg1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  choiceOn: { borderColor: '#4ea4ff', backgroundColor: 'rgba(78,164,255,0.12)' },
  tick: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#4ea4ff', alignItems: 'center', justifyContent: 'center' },
  input: { backgroundColor: C.bg1, color: C.strong, borderRadius: 14, padding: 12, fontSize: 16 },
  count: { color: C.faint, fontSize: 12, alignSelf: 'flex-end' },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.bg1, borderRadius: 14, padding: 12 },
  fieldIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' },
  fieldLabel: { color: C.muted, fontSize: 12.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.3 },
  fieldLabelInput: { color: C.muted, fontSize: 13, fontWeight: '800', padding: 0 },
  fieldInput: { color: C.strong, fontSize: 16, padding: 0 },
  genders: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  gender: { paddingHorizontal: 10, height: 30, borderRadius: 15, backgroundColor: C.bg2, justifyContent: 'center' },
  genderOn: { backgroundColor: '#4ea4ff' },
  genderText: { color: C.muted, fontWeight: '700', fontSize: 13 },
  addChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, height: 34, borderRadius: 17, borderWidth: 1, borderColor: C.line },
  addChipText: { color: C.strong, fontWeight: '700', fontSize: 13.5 },
  onRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.bg1, borderRadius: 14, padding: 14 },
  onTitle: { color: C.strong, fontSize: 16, fontWeight: '800' },
  onSub: { color: C.muted, fontSize: 13, marginTop: 2 },
  rule: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingHorizontal: 4 },
  ruleText: { flex: 1, color: C.muted, fontSize: 13, lineHeight: 18 },
});

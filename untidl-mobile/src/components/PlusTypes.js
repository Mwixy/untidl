// What + makes: a clip or photos (app/upload.js), art (app/artpost.js) or a commission (app/artoffer.js: its title and
// price). The same row on top of each, so switching feels like one screen.
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Text } from './Txt';
import { Icon, haptic } from './ui';
import { C } from '../lib/config';
import { t } from '../lib/i18n';

const TYPES = [['clip', 'Clip', 'video-library', '/upload'], ['art', 'Art', 'palette', '/artpost'], ['commission', 'Commission', 'waves', '/artoffer']];

export default function PlusTypes({ on, dark }) {
  return (
    <View style={[st.row, dark && st.rowDark]}>
      {TYPES.map(([k, label, icon, to]) => {
        const sel = k === on;
        return (
          <Pressable key={k} onPress={() => { if (sel) return; haptic.select(); router.replace(to); }} style={[st.seg, sel && (dark ? st.segOnDark : st.segOn)]}>
            <Icon name={icon} size={16} color={sel ? (dark ? '#000' : C.onBrand) : dark ? '#fff' : C.strong} />
            <Text style={[st.text, { color: sel ? (dark ? '#000' : C.onBrand) : dark ? '#fff' : C.strong }]}>{t(label)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'center', padding: 4, borderRadius: 22, backgroundColor: C.bg1, gap: 4 },
  rowDark: { backgroundColor: 'rgba(255,255,255,0.12)' },
  seg: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: 18 },
  segOn: { backgroundColor: C.brand },
  segOnDark: { backgroundColor: '#fff' },
  text: { fontWeight: '800', fontSize: 14 },
});

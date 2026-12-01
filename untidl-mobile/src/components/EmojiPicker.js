// Every emoji, as a phone's emoji keyboard has them, drawn as Twemoji (as the web app does), and your servers' own
// emoji first: in groups, with a bar of group icons at the bottom to jump between them, and a search for servers'
// emoji by name. Only the rows on screen are drawn. Opened from + on the reactions (app/chat/[id].js) as a sheet, and
// from the smiley in the message box as a panel in place of the keyboard (inline, as WhatsApp's); tapping one picks it
// (a server's emoji as its <:name:hash.ext> token).
import { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './Txt';
import { Image } from 'expo-image';
import { C, url } from '../lib/config';
import { customEmojis, customToken } from '../lib/emoji';
import { Emoji } from './MessageText';
import { SearchBox, Sheet, haptic } from './ui';
import { t } from '../lib/i18n';

// [the group's icon, its name, the code point ranges in it]
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i));
const GROUPS = [
  ['😀', 'Smileys', [...range(0x1f600, 0x1f637), ...range(0x1f641, 0x1f644), ...range(0x1f910, 0x1f917), ...range(0x1f920, 0x1f92f), ...range(0x1f970, 0x1f976), '🥺', '🥹', '🫠', '🫡', '🫢', '🫣', '🫤', '🫥', '🤡', '🤥', '🤫', '🤭', '🧐', '🤓', ...range(0x1f638, 0x1f640), '💩', '👻', '💀', '👽', '🤖', '🎃']],
  ['👋', 'People', [...range(0x1f44a, 0x1f450), '👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🫰', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '🫵', '🫶', '🙌', '🙏', '🤝', '💪', '🦾', '✍️', '💅', '🤳', '👀', '👁️', '👅', '👄', '🫦', '🧠', '🫀', ...range(0x1f466, 0x1f469), '🧑', '👱', '👴', '👵', '🧔', '👮', '🕵️', '💂', '👷', '🤴', '👸', '👳', '🧕', '🤵', '👰', '🤰', '🤱', '👼', '🎅', '🤶', '🦸', '🦹', '🧙', '🧚', '🧛', '🧜', '🧝', '🧞', '🧟', '💆', '💇', '🚶', '🧍', '🧎', '🏃', '💃', '🕺', '👯', '🧖', '🧗', '🤺', '🏇', '⛷️', '🏂', '🏌️', '🏄', '🚣', '🏊', '⛹️', '🏋️', '🚴', '🚵', '🤸', '🤼', '🤽', '🤾', '🤹', '🧘', '🛀', '🛌', '👭', '👫', '👬', '💏', '💑', '👪']],
  ['🐶', 'Animals', [...range(0x1f400, 0x1f43c), ...range(0x1f980, 0x1f9ae), '🌵', '🎄', '🌲', '🌳', '🌴', '🌱', '🌿', '☘️', '🍀', '🎍', '🎋', '🍃', '🍂', '🍁', '🍄', '🐚', '🌾', '💐', '🌷', '🌹', '🥀', '🌺', '🌸', '🌼', '🌻', '🌞', '🌝', '🌛', '🌜', '🌚', '🌕', '🌙', '🌎', '🪐', '💫', '⭐', '🌟', '✨', '⚡', '☄️', '💥', '🔥', '🌪️', '🌈', '☀️', '⛅', '☁️', '🌧️', '⛈️', '❄️', '☃️', '⛄', '💨', '💧', '💦', '☔', '🌊']],
  ['🍔', 'Food', [...range(0x1f345, 0x1f37f), ...range(0x1f950, 0x1f96f), ...range(0x1f9c0, 0x1f9cb), '🫐', '🫒', '🫑', '🫓', '🫔', '🫕', '🫖']],
  ['⚽', 'Activities', ['⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🪀', '🏓', '🏸', '🏒', '🏑', '🥍', '🏏', '🪃', '🥅', '⛳', '🪁', '🏹', '🎣', '🤿', '🥊', '🥋', '🎽', '🛹', '🛼', '🛷', '⛸️', '🥌', '🎿', '🏆', '🥇', '🥈', '🥉', '🏅', '🎖️', '🎗️', '🎫', '🎟️', '🎪', '🎭', '🩰', '🎨', '🎬', '🎤', '🎧', '🎼', '🎹', '🥁', '🪘', '🎷', '🎺', '🪗', '🎸', '🪕', '🎻', '🎲', '♟️', '🎯', '🎳', '🎮', '🎰', '🧩', ...range(0x1f380, 0x1f393)]],
  ['🚗', 'Travel', [...range(0x1f680, 0x1f6c5), '🏠', '🏡', '🏢', '🏣', '🏥', '🏦', '🏨', '🏪', '🏫', '🏬', '🏭', '🏯', '🏰', '💒', '🗼', '🗽', '⛪', '🕌', '🛕', '🕍', '⛩️', '🕋', '⛲', '⛺', '🌁', '🌃', '🏙️', '🌄', '🌅', '🌆', '🌇', '🌉', '🎠', '🎡', '🎢', '💈', '🗺️', '🗿', '🏔️', '⛰️', '🌋', '🗻', '🏕️', '🏖️', '🏜️', '🏝️']],
  ['💡', 'Objects', [...range(0x1f4a1, 0x1f4ff), ...range(0x1f50a, 0x1f53d)]],
  ['❤️', 'Symbols', ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❤️‍🔥', '❤️‍🩹', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉️', '☸️', '✡️', '🔯', '🕎', '☯️', '☦️', '🛐', '⛎', '♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓', '🆔', '⚛️', '☢️', '☣️', '📴', '📳', '🈶', '🈚', '🆚', '💮', '🉐', '㊙️', '㊗️', '🆎', '🆑', '🅾️', '🆘', '❌', '⭕', '🛑', '⛔', '📛', '🚫', '💯', '💢', '♨️', '🚷', '🚯', '🚳', '🚱', '🔞', '📵', '🚭', '❗', '❕', '❓', '❔', '‼️', '⁉️', '🔅', '🔆', '〽️', '⚠️', '🚸', '🔱', '⚜️', '🔰', '♻️', '✅', '💹', '❇️', '✳️', '❎', '🌐', '💠', 'Ⓜ️', '🌀', '💤', '🏧', '🚾', '♿', '🅿️', '🛗', '🚹', '🚺', '🚼', '🚻', '🚮', '🎦', '📶', '🆗', '🆙', '🆒', '🆕', '🆓', '🔟', '🔢', '#️⃣', '*️⃣', '▶️', '⏸️', '⏯️', '⏹️', '⏺️', '⏭️', '⏮️', '⏩', '⏪', '🔀', '🔁', '🔂', '◀️', '🔼', '🔽', '➡️', '⬅️', '⬆️', '⬇️', '↗️', '↘️', '↙️', '↖️', '↕️', '↔️', '🔄', '➕', '➖', '➗', '✖️', '♾️', '💲', '💱', '™️', '©️', '®️', '〰️', '➰', '➿', '🔚', '🔙', '🔛', '🔝', '🔜', '✔️', '☑️', '🔘', '🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '⚫', '⚪', '🟤', '🔺', '🔻', '🔸', '🔹', '🔶', '🔷', '🔳', '🔲', '▪️', '▫️', '◾', '◽', '◼️', '◻️', '🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '⬛', '⬜', '🟫', '🔈', '🔇', '🔉', '🔊', '🔔', '🔕', '📣', '📢', '💬', '💭', '🗯️', '♠️', '♣️', '♥️', '♦️', '🃏', '🎴', '🀄']],
  ['🏳️', 'Flags', ['🏁', '🚩', '🎌', '🏴', '🏳️', '🏳️‍🌈', '🏴‍☠️', '🇹🇷', '🇺🇸', '🇬🇧', '🇩🇪', '🇫🇷', '🇮🇹', '🇪🇸', '🇳🇱', '🇧🇪', '🇦🇿', '🇬🇷', '🇷🇺', '🇺🇦', '🇯🇵', '🇰🇷', '🇨🇳', '🇮🇳', '🇧🇷', '🇦🇷', '🇲🇽', '🇨🇦', '🇦🇺', '🇸🇦', '🇦🇪', '🇪🇬', '🇶🇦', '🇵🇹', '🇸🇪', '🇳🇴', '🇩🇰', '🇫🇮', '🇵🇱', '🇨🇭', '🇦🇹', '🇮🇪', '🇯🇴', '🇮🇷', '🇮🇶', '🇸🇾', '🇵🇸', '🇱🇧', '🇧🇬', '🇷🇴', '🇬🇪', '🇰🇿', '🇺🇿', '🇹🇲', '🇰🇬', '🇵🇰', '🇮🇩', '🇲🇾', '🇹🇭', '🇻🇳', '🇵🇭', '🇿🇦', '🇳🇬', '🇲🇦', '🇩🇿', '🇹🇳']],
];

export default function EmojiPicker({ visible, onClose, onPick, inline, height = 300 }) {
  const { width } = useWindowDimensions();
  const list = useRef(null);
  const [at, setAt] = useState(0);
  const [q, setQ] = useState('');
  const COLS = 8;
  const cell = Math.floor((width - 20) / COLS);
  // the groups as rows: a title row, then rows of eight
  const { rows, starts, tabs } = useMemo(() => {
    const k = q.trim().toLocaleLowerCase('tr').replace(/:/g, '');
    const mine = customEmojis().filter((e) => !k || e.name.includes(k)).map((e) => ({ token: customToken(e), img: url(e.url) }));
    const groups = [
      ...(mine.length ? [[mine[0].img, 'Server emoji', mine, true]] : []),
      ...(k ? [] : GROUPS.map(([icon, name, l]) => [icon, name, l.map((e) => ({ token: e })), false])),
    ];
    const out = [], first = [];
    groups.forEach(([, name, l], g) => {
      first.push(out.length);
      out.push({ key: 'h' + g, head: name });
      for (let i = 0; i < l.length; i += COLS) out.push({ key: `r${g}-${i}`, items: l.slice(i, i + COLS), g });
    });
    return { rows: out, starts: first, tabs: groups.map(([icon, name, , custom]) => ({ icon, name, custom })) };
  }, [visible, q]);
  const pick = (x) => { haptic.select(); onPick(x.token); };
  const [onView] = useState(() => ({ viewableItems }) => { const r = viewableItems.find((v) => v.item.g !== undefined); if (r) setAt(r.item.g); });
  const body = (
      <View style={{ flex: 1 }}>
        <FlatList
          ref={list}
          data={rows}
          keyExtractor={(r) => r.key}
          initialNumToRender={14}
          windowSize={7}
          keyboardShouldPersistTaps="handled"
          onViewableItemsChanged={onView}
          onScrollToIndexFailed={(e) => list.current?.scrollToOffset({ offset: e.averageItemLength * e.index, animated: true })}
          renderItem={({ item: r }) => (r.head ? <Text style={st.head}>{t(r.head)}</Text> : (
            <View style={st.grid}>
              {r.items.map((x, i) => (
                <Pressable key={x.token + i} onPress={() => pick(x)} style={({ pressed }) => [{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center', borderRadius: 10 }, pressed && { backgroundColor: 'rgba(255,255,255,0.1)', transform: [{ scale: 1.15 }] }]}>
                  {x.img ? <Image source={{ uri: x.img }} style={{ width: cell * 0.66, height: cell * 0.66 }} contentFit="contain" /> : <Emoji e={x.token} size={cell * 0.62} />}
                </Pressable>
              ))}
            </View>
          ))}
        />
        {tabs.length > 1 ? (
          <View style={st.tabs}>
            {tabs.map((g, i) => (
              <Pressable key={g.name} hitSlop={4} onPress={() => { haptic.select(); setAt(i); list.current?.scrollToIndex({ index: starts[i], animated: true }); }} style={[st.tab, at === i && st.tabOn]}>
                {g.custom ? <Image source={{ uri: g.icon }} style={{ width: 20, height: 20, opacity: at === i ? 1 : 0.6 }} contentFit="contain" /> : <View style={{ opacity: at === i ? 1 : 0.55 }}><Emoji e={g.icon} size={20} /></View>}
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
  );
  if (inline) return visible ? <View style={[st.panel, { height }]}>{body}</View> : null;
  return (
    <Sheet visible={visible} onClose={onClose} tall header={<SearchBox value={q} onChangeText={setQ} placeholder={t('Search')} style={{ marginHorizontal: 0 }} />}>
      {body}
    </Sheet>
  );
}

const st = StyleSheet.create({
  head: { color: C.muted, fontSize: 12.5, fontWeight: '700', textTransform: 'uppercase', marginTop: 10, marginBottom: 4, marginLeft: 6 },
  grid: { flexDirection: 'row' },
  tabs: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  tab: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: 'rgba(255,255,255,0.1)' },
  panel: { backgroundColor: C.bg2, paddingHorizontal: 10, paddingBottom: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
});

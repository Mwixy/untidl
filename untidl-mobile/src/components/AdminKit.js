// The Admin Panel's building blocks (app/admin/*): its page frame, rows, buttons, tabs, switches, and two things the
// website does with pop-ups: ask() (a form: a reason, a duration, ticks — resolves with what was filled in, or null)
// and toast() (a short line at the top). The newest page open draws them, so they are never behind another page.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Reanimated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { Text, TextInput } from './Txt';
import { Avatar, Icon, haptic } from './ui';
import { C } from '../lib/config';
import { uname } from '../lib/format';
import { t } from '../lib/i18n';

// ---------------------------------------------------------------- toast() and ask(), drawn by the newest host
let hosts = [], asking = null, toasts = [], n = 0;
const subs = new Set();
const tell = () => { for (const f of subs) f(); };
const sub = (f) => { subs.add(f); return () => subs.delete(f); };
let snap = { top: null, asking: null, toasts: [] };
const snapshot = () => snap;
const refresh = () => { snap = { top: hosts[hosts.length - 1] ?? null, asking, toasts }; tell(); };

/** a short line at the top of the screen (bad: red) */
export function toast(text, bad = false) {
  if (!text) return;
  const id = ++n;
  toasts = [...toasts, { id, text: String(text), bad }];
  (bad ? haptic.error : haptic.success)?.();
  refresh();
  setTimeout(() => { toasts = toasts.filter((x) => x.id !== id); refresh(); }, bad ? 3800 : 2400);
}

/**
 * A form in a pop-up; resolves with { key: value } when sent, null when closed.
 *   { title, desc, submit, danger, fields: [...], check(values) → error text or nothing }
 *   fields: { k, type: 'text' | 'area' | 'number', label, hint, placeholder, value, required }
 *           { k, type: 'choice', label, options: [[value, label]], value }
 *           { k, type: 'checks', label, hint, options: [[value, label, sub]], value: [...] }
 *           { k, type: 'check', label, value }   { type: 'note', text }
 */
export function ask(o) {
  return new Promise((resolve) => { asking = { ...o, resolve, id: ++n }; refresh(); });
}
/** "Are you sure?" with the given words; resolves true / false */
export const confirm = (title, desc, submit = 'Yes', danger = false) => ask({ title, desc, submit, danger, fields: [] }).then((v) => !!v);
/** a reason (at least a few words: the person sees it) */
export const reasonField = (label = 'Reason', hint = '') => ({ k: 'reason', type: 'area', label, hint, required: true, placeholder: t('What did they do? (required, the person sees it)') });

function AskHost() {
  const insets = useSafeAreaInsets();
  const s = useSyncExternalStore(sub, snapshot);
  const a = s.asking;
  const [vals, setVals] = useState({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!a) return;
    const v = {};
    for (const f of a.fields || []) if (f.k) v[f.k] = f.value ?? (f.type === 'checks' ? [] : f.type === 'check' ? false : f.type === 'choice' ? f.options?.[0]?.[0] : '');
    setVals(v); setErr(''); setBusy(false); // eslint-disable-line react-hooks/set-state-in-effect -- (a new form: its first values)
  }, [a?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!a) return null;
  const close = (v) => { asking = null; refresh(); a.resolve(v); };
  const set = (k, v) => setVals((x) => ({ ...x, [k]: v }));
  const send = async () => {
    for (const f of a.fields || []) {
      if (f.required && f.k && !String(vals[f.k] ?? '').trim()) return setErr(t('Please give a reason.'));
      if (f.k === 'reason' && f.required && String(vals.reason).replace(/\s+/g, ' ').trim().length < 8) return setErr(t('Write a real reason (a few words about what they did). The person sees it, and other staff rely on it.'));
    }
    const e = a.check?.(vals);
    if (e) return setErr(e);
    if (a.onSubmit) { setBusy(true); const r = await a.onSubmit(vals); setBusy(false); if (r && r.error) return setErr(t(r.error)); }
    haptic.light();
    close(vals);
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => close(null)} statusBarTranslucent>
      <Pressable style={k.dim} onPress={() => close(null)} />
      <View style={[k.card, { marginTop: insets.top + 50, maxHeight: '82%' }]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 10 }}>
          {a.title ? <Text style={k.title}>{a.title}</Text> : null}
          {a.desc ? <Text style={k.desc}>{a.desc}</Text> : null}
          {(a.fields || []).map((f, i) => <AskField key={f.k || i} f={f} v={vals[f.k]} set={(v) => set(f.k, v)} />)}
          {err ? <Text style={k.err}>{err}</Text> : null}
          <View style={k.btns}>
            <Pressable onPress={() => close(null)} style={[k.btn, { backgroundColor: C.bg2 }]}><Text style={k.btnText}>{t('Cancel')}</Text></Pressable>
            <Pressable disabled={busy} onPress={send} style={[k.btn, { backgroundColor: a.danger ? C.red : C.brand, opacity: busy ? 0.6 : 1 }]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={[k.btnText, { color: a.danger ? '#fff' : C.onBrand }]}>{t(a.submit || 'OK')}</Text>}</Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
function AskField({ f, v, set }) {
  if (f.type === 'note') return <Text style={k.desc}>{f.text}</Text>;
  const label = f.label ? <Text style={k.label}>{t(f.label)}{f.required ? <Text style={{ color: C.red }}> *</Text> : null}</Text> : null;
  const hint = f.hint ? <Text style={k.hint}>{t(f.hint)}</Text> : null;
  if (f.type === 'choice') return <View>{label}<View style={k.chips}>{f.options.map(([val, l]) => <Chip key={String(val)} on={v === val} label={t(l)} onPress={() => set(val)} />)}</View>{hint}</View>;
  if (f.type === 'check') return <Check on={!!v} label={t(f.label)} onPress={() => set(!v)} />;
  if (f.type === 'checks') {
    const list = v || [];
    return <View>{label}{hint}{f.options.map(([val, l, s]) => <Check key={val} on={list.includes(val)} label={l} sub={s} onPress={() => set(list.includes(val) ? list.filter((x) => x !== val) : [...list, val])} />)}</View>;
  }
  return (
    <View>{label}
      <TextInput value={String(v ?? '')} onChangeText={set} placeholder={f.placeholder || ''} placeholderTextColor={C.faint} multiline={f.type === 'area'} keyboardType={f.type === 'number' ? 'number-pad' : 'default'}
        style={[k.input, f.type === 'area' && { minHeight: 86, textAlignVertical: 'top' }]} keyboardAppearance={C.scheme} selectionColor={C.brand} autoCapitalize={f.caps ?? 'sentences'} autoCorrect={f.type === 'area'} maxLength={f.max || 2000} />
      {hint}</View>
  );
}
export function Check({ on, label, sub: s, onPress }) {
  return (
    <Pressable onPress={() => { haptic.select(); onPress(); }} style={k.check}>
      <Icon name={on ? 'check-box' : 'check-box-outline-blank'} size={22} color={on ? C.brand : C.muted} />
      <View style={{ flex: 1 }}><Text style={k.checkText}>{label}</Text>{s ? <Text style={k.hint}>{s}</Text> : null}</View>
    </Pressable>
  );
}

function ToastHost() {
  const insets = useSafeAreaInsets();
  const s = useSyncExternalStore(sub, snapshot);
  return (
    <View pointerEvents="none" style={[k.toasts, { top: insets.top + 6 }]}>
      {s.toasts.map((x) => (
        <Reanimated.View key={x.id} entering={FadeInUp.duration(180)} exiting={FadeOutUp.duration(180)} style={[k.toast, x.bad && { backgroundColor: '#5a1a1d' }]}>
          <Icon name={x.bad ? 'error-outline' : 'check-circle'} size={18} color={x.bad ? '#ff8a8a' : '#30d158'} /><Text style={k.toastText}>{x.text}</Text>
        </Reanimated.View>
      ))}
    </View>
  );
}

/** an Admin Panel page: its title in the header, pull to refresh, and the pop-ups */
export function Page({ title, children, onRefresh, scroll = true, right }) {
  const [key] = useState(() => ++n);
  const s = useSyncExternalStore(sub, snapshot);
  const [pulling, setPulling] = useState(false);
  useEffect(() => { hosts = [...hosts, key]; refresh(); return () => { hosts = hosts.filter((x) => x !== key); refresh(); }; }, [key]);
  const top = s.top === key;
  const pull = onRefresh ? async () => { setPulling(true); await onRefresh(); setPulling(false); } : undefined;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: true, title, headerBackButtonDisplayMode: 'minimal', headerStyle: { backgroundColor: C.bg }, headerTintColor: C.strong, headerShadowVisible: false, headerRight: right ? () => right : undefined }} />
      {scroll ? (
        <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 10 }}
          refreshControl={pull ? <RefreshControl refreshing={pulling} onRefresh={pull} tintColor={C.muted} /> : undefined}>
          {children}
        </ScrollView>
      ) : children}
      {top ? <AskHost /> : null}
      {top ? <ToastHost /> : null}
    </View>
  );
}

// ---------------------------------------------------------------- the pieces
export const H = ({ children, style }) => <Text style={[k.h, style]}>{children}</Text>;
export const Hint = ({ children, style }) => <Text style={[k.hint, style]}>{children}</Text>;
export const Loading = () => <ActivityIndicator color={C.muted} style={{ marginTop: 30 }} />;
export const Empty = ({ icon = 'inbox', text }) => (
  <View style={{ alignItems: 'center', paddingVertical: 34, gap: 8 }}><Icon name={icon} size={40} color={C.faint} /><Text style={{ color: C.muted, textAlign: 'center' }}>{t(text)}</Text></View>
);
export const Card = ({ children, style, onPress }) => (onPress
  ? <Pressable onPress={() => { haptic.light(); onPress(); }} style={({ pressed }) => [k.card2, style, pressed && { opacity: 0.75 }]}>{children}</Pressable>
  : <View style={[k.card2, style]}>{children}</View>);
export function Pill({ text, color = C.muted }) {
  return <View style={[k.pill, { backgroundColor: color + '26', borderColor: color + '66' }]}><Text style={[k.pillText, { color }]} numberOfLines={1}>{text}</Text></View>;
}
export const Flags = ({ list }) => (list?.length ? <View style={k.flags}>{list.map(([x, c]) => <Pill key={x} text={x} color={c} />)}</View> : null);

const KIND = { brand: [C.brand, C.onBrand], grey: [C.bg2, C.strong], red: [C.red, '#fff'], redline: ['transparent', C.red], green: ['#248a3d', '#fff'] };
export function Btn({ label, icon, kind = 'grey', onPress, small = true, disabled, style }) {
  const [bg, fg] = KIND[kind] || KIND.grey;
  const [busy, setBusy] = useState(false);
  const go = async () => { if (busy) return; haptic.light(); setBusy(true); try { await onPress?.(); } finally { setBusy(false); } };
  return (
    <Pressable disabled={disabled || busy} onPress={go} style={({ pressed }) => [k.btn2, small && k.btnSmall, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed || busy ? 0.7 : 1 }, kind === 'redline' && { borderWidth: 1.5, borderColor: C.red }, style]}>
      {busy ? <ActivityIndicator size="small" color={fg} /> : icon ? <Icon name={icon} size={17} color={fg} /> : null}
      <Text style={[k.btnText2, { color: fg }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
export const Btns = ({ children, style }) => <View style={[k.btnRow, style]}>{children}</View>;

export function Chip({ on, label, onPress }) {
  return <Pressable onPress={() => { haptic.select(); onPress(); }} style={[k.chip, on && { backgroundColor: C.brand }]}><Text style={[k.chipText, on && { color: C.onBrand }]} numberOfLines={1}>{label}</Text></Pressable>;
}
/** a row of choices (filters): [[value, label]] */
export function Tabs({ value, options, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 6 }}>
      {options.map(([v, l]) => <Chip key={String(v)} on={value === v} label={l} onPress={() => onChange(v)} />)}
    </ScrollView>
  );
}
export function Toggle({ label, desc, value, onChange, disabled }) {
  return (
    <View style={k.toggle}>
      <View style={{ flex: 1 }}><Text style={k.toggleLabel}>{label}</Text>{desc ? <Text style={k.hint}>{desc}</Text> : null}</View>
      <Switch value={!!value} disabled={disabled} onValueChange={(x) => { haptic.select(); onChange(x); }} trackColor={{ true: C.brand }} />
    </View>
  );
}
export function Field({ value, onChangeText, placeholder, style, ...rest }) {
  return <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={C.faint} style={[k.input, style]} keyboardAppearance={C.scheme} selectionColor={C.brand} {...rest} />;
}
/** an account in a list: picture, name, a line under it, labels on the right */
export function UserRow({ u, sub: s, onPress, right, size = 38 }) {
  return (
    <Pressable disabled={!onPress} onPress={() => { haptic.light(); onPress?.(); }} style={({ pressed }) => [k.urow, pressed && { opacity: 0.7 }]}>
      {u ? <Avatar u={u} size={size} frame={false} /> : <View style={{ width: size, height: size }} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={k.uname} numberOfLines={1}>{u ? uname(u) : '?'}</Text>
        {s ? <Text style={k.usub} numberOfLines={2}>{s}</Text> : null}
      </View>
      {right}
      {onPress ? <Icon name="chevron-right" size={20} color={C.faint} /> : null}
    </Pressable>
  );
}
/** "label: value" pairs, two to a row */
export function Grid({ items }) {
  return (
    <View style={k.grid}>
      {items.filter(Boolean).map(([l, v, wide]) => (
        <View key={l} style={[k.cell, wide && { width: '100%' }]}><Text style={k.cellLabel}>{l}</Text><Text style={k.cellValue} selectable>{v ?? '—'}</Text></View>
      ))}
    </View>
  );
}
export function NavRow({ icon, color, label, sub: s, badge, onPress }) {
  return (
    <Pressable onPress={() => { haptic.light(); onPress(); }} style={({ pressed }) => [k.nav, pressed && { opacity: 0.7 }]}>
      <View style={[k.navIc, { backgroundColor: color }]}><Icon name={icon} size={19} color="#fff" /></View>
      <View style={{ flex: 1 }}><Text style={k.navText}>{label}</Text>{s ? <Text style={k.hint} numberOfLines={1}>{s}</Text> : null}</View>
      {badge ? <View style={k.badge}><Text style={k.badgeText}>{badge > 99 ? '99+' : badge}</Text></View> : null}
      <Icon name="chevron-right" size={20} color={C.faint} />
    </Pressable>
  );
}

const k = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)' },
  card: { marginHorizontal: 16, borderRadius: 22, backgroundColor: C.bg1, overflow: 'hidden' },
  title: { color: C.strong, fontSize: 19, fontWeight: '800' },
  desc: { color: C.muted, fontSize: 14.5, lineHeight: 20 },
  label: { color: C.strong, fontSize: 13.5, fontWeight: '700', marginBottom: 6, marginTop: 4 },
  hint: { color: C.muted, fontSize: 12.5, lineHeight: 17, marginTop: 3 },
  err: { color: '#ff6b6b', fontSize: 13.5 },
  input: { backgroundColor: C.bg, color: C.strong, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15.5, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line || 'rgba(255,255,255,0.12)' },
  btns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  btn: { flex: 1, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: C.strong, fontWeight: '800', fontSize: 15.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 13, height: 34, borderRadius: 17, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' },
  chipText: { color: C.strong, fontWeight: '700', fontSize: 13.5 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  checkText: { color: C.strong, fontSize: 15 },
  toasts: { position: 'absolute', left: 16, right: 16, alignItems: 'center', gap: 6 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1f3b2a', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, maxWidth: '100%' },
  toastText: { color: '#fff', fontWeight: '700', fontSize: 14, flexShrink: 1 },
  h: { color: C.strong, fontSize: 17, fontWeight: '800', marginTop: 14 },
  card2: { backgroundColor: C.bg1, borderRadius: 16, padding: 12, gap: 8 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1, maxWidth: 220 },
  pillText: { fontSize: 11.5, fontWeight: '800' },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  btn2: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, paddingHorizontal: 16, borderRadius: 13 },
  btnSmall: { height: 36, paddingHorizontal: 12, borderRadius: 11 },
  btnText2: { fontWeight: '800', fontSize: 14 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.bg1, borderRadius: 14, padding: 12 },
  toggleLabel: { color: C.strong, fontSize: 15, fontWeight: '700' },
  urow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  uname: { color: C.strong, fontSize: 15.5, fontWeight: '700' },
  usub: { color: C.muted, fontSize: 12.5, marginTop: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: C.bg1, borderRadius: 14, padding: 6 },
  cell: { width: '50%', padding: 6 },
  cellLabel: { color: C.muted, fontSize: 11.5, fontWeight: '700', textTransform: 'uppercase' },
  cellValue: { color: C.strong, fontSize: 14, marginTop: 2 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12 },
  navIc: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  navText: { color: C.strong, fontSize: 16, fontWeight: '600' },
  badge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: C.red, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '800' },
});

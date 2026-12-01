// A login QR was scanned (app/scan.js): which computer it is and where, and "Log in" or "Cancel" (server/qrlogin.js).
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Txt';
import { Avatar, Icon, haptic } from '../components/ui';
import { C } from '../lib/config';
import { req, useS } from '../lib/data';
import { t } from '../lib/i18n';

let answered = false;

export default function LinkDevice() {
  const { id } = useLocalSearchParams();
  const ins = useSafeAreaInsets();
  const s = useS();
  const [r, setR] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    answered = false;
    req('qr:scan', { id: String(id || '') }).then(setR);
    // (leaving without an answer: the computer is told it was cancelled)
    return () => { if (!answered) req('qr:deny', { id: String(id || '') }); };
  }, [id]);
  const yes = async () => {
    setBusy(true);
    const x = await req('qr:approve', { id: String(id || '') });
    setBusy(false);
    if (x.error) return setR({ error: x.error });
    answered = true;
    haptic.success();
    setDone(true);
    setTimeout(() => router.back(), 1400);
  };
  const d = r?.device || {};
  const where = [d.city, d.country].filter(Boolean).join(', ');
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top + 12, paddingBottom: ins.bottom + 16, paddingHorizontal: 22 }}>
      <Stack.Screen options={{ headerShown: false, presentation: 'modal' }} />
      <Pressable onPress={() => router.back()} hitSlop={12} style={{ alignSelf: 'flex-end' }}><Icon name="close" size={26} color={C.muted} /></Pressable>
      {!r ? <ActivityIndicator color={C.muted} style={{ marginTop: 80 }} /> : r.error ? (
        <View style={st.mid}>
          <Icon name="error-outline" size={52} color={C.muted} />
          <Text style={st.h}>{t('This QR code can’t be used')}</Text>
          <Text style={st.p}>{t(r.error)}</Text>
          <Pressable onPress={() => router.replace('/scan')} style={st.btn}><Text style={st.btnText}>{t('Scan again')}</Text></Pressable>
        </View>
      ) : done ? (
        <View style={st.mid}>
          <Icon name="check-circle" size={64} color={C.brand} />
          <Text style={st.h}>{t('Logged in on the other device.')}</Text>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <View style={st.mid}>
            <View style={st.pair}>
              {s.me ? <Avatar u={s.me} size={64} /> : null}
              <Icon name="chevron-right" size={26} color={C.faint} />
              <View style={st.pc}><Icon name="computer" size={34} color={C.strong} /></View>
            </View>
            <Text style={st.h}>{t('Log in on another device?')}</Text>
            <Text style={st.device}>{d.name || t('Browser')}</Text>
            {where ? <Text style={st.p}>{where}</Text> : null}
            <View style={st.warn}>
              <Icon name="shield" size={18} color="#f0b232" />
              <Text style={st.warnText}>{t('Only continue if you are logging in yourself, on a screen in front of you. Never scan a QR code someone sent you: they would get into your account.')}</Text>
            </View>
          </View>
          <Pressable disabled={busy} onPress={yes} style={[st.btn, { alignSelf: 'stretch' }, busy && { opacity: 0.6 }]}><Text style={st.btnText}>{t('Yes, log in')}</Text></Pressable>
          <Pressable onPress={() => router.back()} style={st.cancel}><Text style={{ color: C.muted, fontWeight: '700', fontSize: 15 }}>{t('Cancel')}</Text></Pressable>
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  mid: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 10 },
  pc: { width: 64, height: 64, borderRadius: 18, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' },
  h: { color: C.strong, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  device: { color: C.strong, fontSize: 17, fontWeight: '700' },
  p: { color: C.muted, fontSize: 15, textAlign: 'center' },
  warn: { flexDirection: 'row', gap: 10, marginTop: 18, padding: 14, borderRadius: 14, backgroundColor: 'rgba(240,178,50,0.1)' },
  warnText: { flex: 1, color: C.text, fontSize: 14, lineHeight: 20 },
  btn: { height: 50, borderRadius: 14, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, marginTop: 10 },
  btnText: { color: C.onBrand, fontWeight: '800', fontSize: 16 },
  cancel: { height: 46, alignItems: 'center', justifyContent: 'center' },
});

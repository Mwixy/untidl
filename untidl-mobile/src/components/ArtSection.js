// "Your Art" on a profile (server/art.js art:of): 6 small photos of their art, a button to the full art page (app/art.js),
// and the commissions they offer (Order). Your own: Post art / Offer a commission / My commissions.
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { Text } from './Txt';
import { Icon, haptic } from './ui';
import Stars from './Stars';
import { C, url } from '../lib/config';
import { req } from '../lib/data';
import { t } from '../lib/i18n';

export function OfferCard({ o, mine, wide }) {
  return (
    <View style={[st.offer, wide && { width: 270 }]}>
      <Text style={st.offerTitle} numberOfLines={2}>{o.title}</Text>
      {o.rating ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Stars value={o.rating.avg} size={14} /><Text style={{ color: C.muted, fontSize: 12.5, fontWeight: '700' }}>{o.rating.avg.toFixed(1)} ({o.rating.n})</Text></View> : null}
      {o.desc ? <Text style={st.offerDesc} numberOfLines={wide ? 3 : 4}>{o.desc}</Text> : null}
      <View style={st.offerFoot}>
        <Icon name="waves" size={15} color="#2aa7e8" /><Text style={st.price}>{o.price} Dalga</Text>
        <Text style={st.days}>{t('{n} days', { n: o.days })}</Text>
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => { haptic.light(); router.push({ pathname: mine ? '/artoffer' : '/artorder', params: { offer: JSON.stringify(o) } }); }} style={[st.btn, !mine && st.btnBrand]}>
          <Text style={[st.btnText, !mine && { color: C.onBrand }]}>{mine ? t('Edit') : t('Order')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function ArtSection({ id, self, bare }) {
  const { width } = useWindowDimensions();
  const [r, setR] = useState(null);
  useFocusEffect(useCallback(() => { req('art:of', { userId: id }).then((x) => !x.error && setR(x)); }, [id]));
  if (!r || (!self && !r.count && !r.offers.length)) return null;
  // (stars on the offers come from the server: o.rating)
  const tile = (width - 32 - 12) / 3;
  return (
    <View style={bare ? { gap: 10 } : st.sec}>
      <View style={st.head}>
        {bare ? null : <Icon name="palette" size={19} color={C.strong} />}
        {bare ? null : <Text style={st.title}>{self ? t('Your Art') : t('Art')}</Text>}
        <View style={{ flex: 1 }} />
        {r.count ? <Pressable onPress={() => router.push({ pathname: '/art', params: { userId: id } })} hitSlop={8}><Text style={st.link}>{t('Open art page')} ({r.count})</Text></Pressable> : null}
      </View>
      {r.pieces.length ? (
        <View style={st.grid}>
          {r.pieces.map((p) => (
            <Pressable key={p.id} onPress={() => router.push({ pathname: '/art', params: { userId: id, piece: p.id } })} style={{ width: tile, height: tile, borderRadius: 10, overflow: 'hidden', backgroundColor: C.bg2 }}>
              <Image source={{ uri: url(p.photo) }} style={StyleSheet.absoluteFill} contentFit="cover" />
            </Pressable>
          ))}
        </View>
      ) : self ? <Text style={st.hint}>{t('Show off your art here, and sell commissions for Dalga.')}</Text> : null}
      {r.offers.map((o) => <OfferCard key={o.id} o={o} mine={self} />)}
      {self ? (
        <View style={st.acts}>
          <Pressable onPress={() => router.push('/artpost')} style={st.btn}><Icon name="image" size={16} color={C.strong} /><Text style={st.btnText}>{t('Post art')}</Text></Pressable>
          <Pressable onPress={() => router.push('/artoffer')} style={st.btn}><Icon name="waves" size={16} color={C.strong} /><Text style={st.btnText}>{t('Offer a commission')}</Text></Pressable>
          <Pressable onPress={() => router.push('/artorders')} style={st.btn}><Icon name="palette" size={16} color={C.strong} /><Text style={st.btnText}>{t('My commissions')}</Text></Pressable>
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  sec: { marginHorizontal: 16, marginTop: 14, marginBottom: 4, padding: 12, borderRadius: 16, backgroundColor: C.bg1, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { color: C.strong, fontWeight: '800', fontSize: 16 },
  link: { color: C.brand, fontWeight: '700', fontSize: 13.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hint: { color: C.muted, fontSize: 13.5 },
  offer: { padding: 12, borderRadius: 14, backgroundColor: C.bg2, gap: 5 },
  offerTitle: { color: C.strong, fontWeight: '800', fontSize: 15 },
  offerDesc: { color: C.text, fontSize: 13.5, lineHeight: 18 },
  offerFoot: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  price: { color: '#2aa7e8', fontWeight: '800' },
  days: { color: C.muted, fontSize: 12.5, marginLeft: 6 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: C.bg2 },
  btnBrand: { backgroundColor: C.brand },
  btnText: { color: C.strong, fontWeight: '700', fontSize: 13.5 },
});

// Small pieces several Admin Panel screens show: a server's icon, an award's phase, an admin test question's
// made-up message or profile, and a reported thing as it was reported (public/js/support.js targetHTML).
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Text } from './Txt';
import { Icon } from './ui';
import { Card, Hint, Pill, UserRow } from './AdminKit';
import { C, url } from '../lib/config';
import { t } from '../lib/i18n';
import { fieldLabel, when } from '../lib/admin';

export function ServerIcon({ s, size = 38 }) {
  return s.icon ? <Image source={{ uri: s.icon }} style={{ width: size, height: size, borderRadius: size / 3 }} />
    : <View style={{ width: size, height: size, borderRadius: size / 3, backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.strong, fontWeight: '800' }}>{(s.name || '?').slice(0, 2)}</Text></View>;
}

const PHASE = { draft: 'Draft', upcoming: 'Upcoming', active: 'Live', drawing: 'Drawing soon', ended: 'Ended' };
export const phasePill = (p) => <Pill text={t(PHASE[p] || p)} color={{ active: '#30d158', upcoming: '#0a84ff', drawing: '#ff9f0a', ended: '#8e8e93', draft: '#8e8e93' }[p]} />;

/** an admin test question's made-up message or profile */
export function Subject({ q }) {
  const s = q.subject || {};
  const pic = s.avatar ? <Image source={{ uri: s.avatar }} style={st.av} /> : <View style={[st.av, { backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }]}><Text style={{ color: C.onBrand, fontWeight: '800' }}>{(s.name || '?').trim().charAt(0).toUpperCase() || '?'}</Text></View>;
  if (q.show === 'profile') {
    return (
      <View style={st.box}><View style={st.banner} /><View style={{ marginTop: -22, marginLeft: 12 }}>{pic}</View>
        <View style={{ padding: 12, paddingTop: 6 }}><Text style={st.bold}>{s.name}</Text>{s.username ? <Hint>@{s.username}</Hint> : null}{s.bio ? <Text style={st.body}>{s.bio}</Text> : null}</View></View>
    );
  }
  return (
    <View style={[st.box, { flexDirection: 'row', gap: 10, padding: 12 }]}>{pic}
      <View style={{ flex: 1 }}><Text style={st.bold}>{s.name} <Text style={st.small}>{t('Today at {time}', { time: '14:32' })}</Text></Text><Text style={st.body}>{s.text}</Text></View></View>
  );
}

/** what was reported, as it was when the report was sent (live: which messages still exist) */
export function Target({ x, live }) {
  if (!x) return null;
  const img = (u) => <Image key={u} source={{ uri: u.startsWith('http') ? u : url(u) }} style={st.img} contentFit="contain" />;
  if (x.type === 'messages') {
    return (
      <Card>
        <Hint>{x.serverName ? `${x.serverName} › #${x.channelName || ''}` : t('Direct message')}</Hint>
        {x.messages.map((m, i) => (
          <View key={m.id || i} style={{ opacity: live && !live[i] ? 0.5 : 1, gap: 4 }}>
            <UserRow u={m.author} sub={`${when(m.ts)}${live && !live[i] ? ' · ' + t('deleted') : ''}`} size={28} />
            {m.content ? <Text style={st.body} selectable>{m.content}</Text> : null}
            {(m.attachments || []).map((a) => img(a.url))}
            {m.gif ? img(`/gif?u=${encodeURIComponent(m.gif.url)}`) : null}
          </View>
        ))}
      </Card>
    );
  }
  if (x.type === 'user') {
    const u = x.user || {};
    return <Card><Hint>{fieldLabel(x.field)}</Hint><UserRow u={u} sub={`@${u.username || ''}`} size={48} />{u.about ? <Text style={st.body}>{u.about}</Text> : null}{u.banner ? img(u.banner) : null}</Card>;
  }
  if (x.type === 'clip') return <Card><Hint>{t('The clip')}</Hint>{x.thumb ? img(x.thumb) : null}{x.caption ? <Text style={st.body}>{x.caption}</Text> : null}</Card>;
  if (x.type === 'server') {
    return <Card><Hint>{t('Server')}</Hint><View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><ServerIcon s={x} size={44} /><View style={{ flex: 1 }}><Text style={st.bold}>{x.name}</Text><Hint>{t('{n} Members', { n: x.memberCount })} · {t('Owner')}: {x.owner?.username || ''}</Hint></View></View></Card>;
  }
  return null;
}

/** the conversation in a ticket */
export function Thread({ tk }) {
  if (!tk.messages?.length) return <Hint>{t('No messages yet.')}</Hint>;
  return tk.messages.map((m, i) => {
    if (m.system) {
      const text = { open: 'Ticket reopened', resolved: 'Ticket marked as resolved', closed: 'Ticket closed', clip_restored: 'Your clip was looked at again and it is public again.' }[m.text] || m.text;
      return <Hint key={i}>· {t(text)} · {when(m.at)}</Hint>;
    }
    const guest = !m.staff && !m.authorId;
    const who = m.staff ? `${m.author ? (m.author.displayName || m.author.username) + ' · ' : ''}${t('Staff')}` : guest ? t(m.via === 'email' ? 'By email' : 'Website visitor') : m.author?.displayName || m.author?.username || '';
    return (
      <Card key={i} style={m.staff ? { borderLeftWidth: 3, borderLeftColor: C.brand } : null}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{m.staff ? <Icon name="shield" size={15} color={C.brand} /> : guest ? <Icon name="mail" size={15} color={C.muted} /> : null}<Text style={st.bold}>{who}</Text><Text style={st.small}>{when(m.at)}</Text></View>
        {m.text ? <Text style={st.body} selectable>{m.text}</Text> : null}
        {(m.files || []).filter((f) => f.kind !== 'video').map((f) => <Image key={f.url} source={{ uri: f.url.startsWith('http') ? f.url : url(f.url) }} style={st.img} contentFit="contain" />)}
        {(m.files || []).some((f) => f.kind === 'video') ? <Hint>{t('Video')} ×{m.files.filter((f) => f.kind === 'video').length}</Hint> : null}
      </Card>
    );
  });
}

const st = StyleSheet.create({
  av: { width: 40, height: 40, borderRadius: 20 },
  box: { backgroundColor: C.bg, borderRadius: 12, overflow: 'hidden' },
  banner: { height: 46, backgroundColor: C.brand, opacity: 0.6 },
  bold: { color: C.strong, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  body: { color: C.strong, fontSize: 14.5, lineHeight: 20 },
  small: { color: C.muted, fontSize: 12, fontWeight: '500' },
  img: { width: '100%', height: 220, borderRadius: 12, backgroundColor: C.bg },
});

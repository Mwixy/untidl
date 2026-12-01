// Sohbetler on iPhone: a real SwiftUI list (Expo UI). Each chat with the picture, name, time, the last message and
// how many are unread; hold one for its menu, swipe it right to pin it (or mark it read), left to delete it from the
// list (it comes back with the next message). Pinned ones stay at the top. Android: the RN list.
import { router } from 'expo-router';
import { Host, List, Section, Button, HStack, VStack, Text, Image, Spacer, ContextMenu, SwipeActions, RNHostView } from '@expo/ui/swift-ui';
import { font, foregroundStyle, background, padding, clipShape, lineLimit, listStyle, scrollContentBackground, listRowBackground, listRowInsets, tint, refreshable } from '@expo/ui/swift-ui/modifiers';
import { C } from '../../lib/config';
import { S, useS, dmOther, markRead, typingIn, togglePin, hideChat, refreshAll } from '../../lib/data';
import { chooseLook } from '../../lib/nav';
import { previewText, listTime, statusLine, channelTitle } from '../../lib/format';
import { Dimensions, View } from 'react-native';
import { Avatar, haptic } from '../ui';
import { StreakChip, streakOf } from '../Pet';
import { t } from '../../lib/i18n';

function Pic({ c }) {
  const other = c.type === 'dm' ? dmOther(c) : null;
  return (
    // (room around the picture: SwiftUI cuts what is outside the host, and a frame reaches past the picture)
    <RNHostView matchContents>
      <View style={{ padding: 6 }}>
        {other ? <Avatar u={other} size={50} status /> : <Avatar u={S.users[c.recipients.find((r) => r !== S.me?.id)]} src={c.icon} size={50} />}
      </View>
    </RNHostView>
  );
}

function Row({ c }) {
  const s = useS();
  const p = s.previews[c.id];
  const n = s.unread[c.id] || 0;
  const other = c.type === 'dm' ? dmOther(c) : null;
  const typing = typingIn(c.id).length > 0;
  const line = typing ? t('typing…') : p ? previewText(c, p) : other ? statusLine(other) : t('{n} members', { n: c.recipients.length });
  const pinned = s.pins.includes(c.id);
  const open = () => { haptic.light(); router.push(`/chat/${c.id}`); };
  const pin = () => { haptic.success(); togglePin(c.id); };
  const hide = () => { haptic.medium(); hideChat(c.id); };
  const row = (
    <Button onPress={open}>
      <HStack spacing={12}>
        <Pic c={c} />
        <VStack alignment="leading" spacing={3}>
          <HStack>
            <Text modifiers={[font({ textStyle: 'headline' }), foregroundStyle(C.strong), lineLimit(1)]}>{channelTitle(c)}</Text>
            <Spacer />
            {p ? <Text modifiers={[font({ textStyle: 'subheadline' }), foregroundStyle(n ? C.brand : C.muted)]}>{listTime(p.ts)}</Text> : null}
          </HStack>
          <HStack>
            <Text modifiers={[font({ textStyle: 'subheadline' }), foregroundStyle(typing ? C.brand : n ? C.text : C.muted), lineLimit(2)]}>{line}</Text>
            <Spacer />
            {c.type === 'dm' && streakOf(c).count ? <RNHostView matchContents><StreakChip c={c} /></RNHostView> : null}
            {pinned ? <Image systemName="pin.fill" size={12} color={C.muted} /> : null}
            {n ? <Text modifiers={[font({ textStyle: 'caption', weight: 'bold' }), foregroundStyle(C.onBrand), padding({ horizontal: 7, vertical: 2 }), background(C.brand), clipShape('capsule')]}>{n > 99 ? '99+' : String(n)}</Text> : null}
          </HStack>
        </VStack>
      </HStack>
    </Button>
  );
  return (
    <SwipeActions modifiers={[listRowBackground(C.bg), listRowInsets({ leading: 16, trailing: 16, top: 8, bottom: 8 })]}>
      <ContextMenu>
        <ContextMenu.Trigger>{row}</ContextMenu.Trigger>
        <ContextMenu.Items>
          <Button label={t('Open')} systemImage="bubble.left" onPress={open} />
          {other ? <Button label={t('Profile')} systemImage="person.crop.circle" onPress={() => router.push(`/user/${other.id}`)} /> : null}
          {n ? <Button label={t('Mark as read')} systemImage="checkmark.message" onPress={() => markRead(c.id)} /> : null}
          <Button label={t(pinned ? 'Unpin' : 'Pin')} systemImage={pinned ? 'pin.slash' : 'pin'} onPress={pin} />
          <Button label={t('Delete chat')} systemImage="trash" role="destructive" onPress={hide} />
        </ContextMenu.Items>
      </ContextMenu>
      <SwipeActions.Actions edge="leading">
        <Button label={t(pinned ? 'Unpin' : 'Pin')} systemImage={pinned ? 'pin.slash.fill' : 'pin.fill'} onPress={pin} modifiers={[tint('#8e8e93')]} />
        {n ? <Button label={t('Read')} systemImage="checkmark.message.fill" onPress={() => { haptic.success(); markRead(c.id); }} modifiers={[tint('#0a84ff')]} /> : null}
      </SwipeActions.Actions>
      <SwipeActions.Actions edge="trailing">
        <Button label={t('Delete')} systemImage="trash.fill" role="destructive" onPress={hide} />
      </SwipeActions.Actions>
    </SwipeActions>
  );
}

export default function ChatList({ chats, q, header }) {
  const k = (q || '').trim().toLocaleLowerCase('tr');
  const list = k ? chats.filter((c) => channelTitle(c).toLocaleLowerCase('tr').includes(k)) : chats;
  return (
    <Host style={{ flex: 1 }} colorScheme={C.scheme}>
      <List modifiers={[listStyle('plain'), scrollContentBackground('hidden'), background(C.bg), refreshable(refreshAll)]}>
        {!k ? (
          <Section>
            <Button onPress={chooseLook} modifiers={[listRowBackground(C.bg)]}>
              <HStack spacing={10}>
                <Text modifiers={[font({ textStyle: 'caption2', weight: 'heavy' }), foregroundStyle(C.onBrand), padding({ horizontal: 6, vertical: 2 }), background(C.brand), clipShape('roundedRectangle', 6)]}>BETA</Text>
                <Text modifiers={[font({ textStyle: 'footnote' }), foregroundStyle(C.muted)]}>{`${t('This is the beta of the new mobile UI.')} ${t('Tap to choose how the app looks')}`}</Text>
              </HStack>
            </Button>
          </Section>
        ) : null}
        {header && !k ? (
          <Section>
            <VStack modifiers={[listRowBackground(C.bg), listRowInsets({ top: 0, leading: 0, bottom: 0, trailing: 0 }), background(C.bg)]}>
              <RNHostView matchContents={{ vertical: true }}>
                <View style={{ width: Dimensions.get('window').width, paddingBottom: 4, backgroundColor: C.bg }}>{header}</View>
              </RNHostView>
            </VStack>
          </Section>
        ) : null}
        {list.map((c) => <Row key={c.id} c={c} />)}
      </List>
    </Host>
  );
}

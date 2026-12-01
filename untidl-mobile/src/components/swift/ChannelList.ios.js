// A server's channels on iPhone: a SwiftUI grouped list, one section per category (as in Settings). The server rail
// on the left stays RN. Under a voice channel, who is in it (their picture and name, a crossed mic when muted).
// Holding a channel: its menu (Move Up / Down, Edit…: `menuFor`). Android: the RN list in (tabs)/servers.
import { Host, List, Section, Button, HStack, VStack, Text, Image, Spacer, ContentUnavailableView, RNHostView, ContextMenu } from '@expo/ui/swift-ui';
import { font, foregroundStyle, background, listStyle, scrollContentBackground, padding, refreshable } from '@expo/ui/swift-ui/modifiers';
import { refreshAll, user } from '../../lib/data';
import { uname } from '../../lib/format';
import { Avatar } from '../ui';
import { C } from '../../lib/config';
import { t } from '../../lib/i18n';

const SYMBOL = { voice: 'speaker.wave.2.fill', forum: 'bubble.left.and.bubble.right.fill', text: 'number' };

export default function ChannelList({ groups, isUnread, onOpen, onAdd, peopleIn, menuFor }) {
  return (
    <Host style={{ flex: 1 }} colorScheme={C.scheme}>
      <List modifiers={[listStyle('insetGrouped'), scrollContentBackground('hidden'), background(C.bg), refreshable(refreshAll)]}>
        {!groups ? (
          <ContentUnavailableView title={t("You're not in a server yet.")} systemImage="square.stack.3d.up" actions={<Button label={t('Add a Server')} onPress={onAdd} />} />
        ) : groups.map((g) => (
          <Section key={g.id} title={g.name ? g.name.toLocaleUpperCase('tr') : undefined}>
            {g.list.map((c) => {
              const unread = isUnread(c);
              const people = c.type === 'voice' ? peopleIn?.(c) || [] : [];
              const items = menuFor?.(c) || [];
              const row = (
                <Button key={c.id} onPress={() => onOpen(c)}>
                  <VStack alignment="leading" spacing={8}>
                    <HStack spacing={12}>
                      <Image systemName={SYMBOL[c.type] || 'number'} size={16} color={unread || people.length ? C.strong : C.muted} />
                      <Text modifiers={[font({ weight: unread ? 'semibold' : 'regular' }), foregroundStyle(unread ? C.strong : C.text)]}>{c.name}</Text>
                      <Spacer />
                      {people.length ? <Text modifiers={[font({ size: 13 }), foregroundStyle(C.muted)]}>{String(people.length)}</Text> : null}
                      {unread ? <Image systemName="circle.fill" size={8} color={C.strong} /> : null}
                    </HStack>
                    {people.map((p) => (
                      <HStack key={p.id} spacing={8} modifiers={[padding({ leading: 26 })]}>
                        <RNHostView matchContents><Avatar u={user(p.id)} size={22} frame={false} /></RNHostView>
                        <Text modifiers={[font({ size: 14.5 }), foregroundStyle(C.text)]}>{uname(user(p.id))}</Text>
                        <Spacer />
                        {p.muted ? <Image systemName="mic.slash.fill" size={12} color={C.red} /> : null}
                        {p.video ? <Image systemName="video.fill" size={12} color={C.muted} /> : null}
                      </HStack>
                    ))}
                  </VStack>
                </Button>
              );
              return items.length ? (
                <ContextMenu key={c.id}>
                  <ContextMenu.Trigger>{row}</ContextMenu.Trigger>
                  <ContextMenu.Items>
                    {items.map((x) => <Button key={x.label} label={x.label} systemImage={x.sf} role={x.danger ? 'destructive' : undefined} onPress={x.onPress} />)}
                  </ContextMenu.Items>
                </ContextMenu>
              ) : row;
            })}
          </Section>
        ))}
      </List>
    </Host>
  );
}

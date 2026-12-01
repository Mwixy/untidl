// (not a tab any more: its list is shown by app/menu.js, opened from Chats' top bar) Menü's navigation bar, with a large title that shrinks as the list scrolls (as in iOS apps).
import { Stack } from 'expo-router';
import { BIG_TITLE, C } from '../../../lib/config';
import { t } from '../../../lib/i18n';

export default function MenuStack() {
  return (
    <Stack screenOptions={{ headerLargeTitle: true, headerStyle: { backgroundColor: C.bg }, headerLargeStyle: { backgroundColor: C.bg }, headerTintColor: C.strong, headerShadowVisible: false, headerLargeTitleShadowVisible: false, contentStyle: { backgroundColor: C.bg }, ...BIG_TITLE }}>
      <Stack.Screen name="index" options={{ title: t('Menu') }} />
    </Stack>
  );
}

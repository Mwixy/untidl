// The Store tab's navigation bar, with a large title that shrinks as the page scrolls (as in iOS apps).
import { Stack } from 'expo-router';
import { BIG_TITLE, C } from '../../../lib/config';

export default function SupportStack() {
  return (
    <Stack screenOptions={{ headerLargeTitle: true, headerStyle: { backgroundColor: C.bg }, headerLargeStyle: { backgroundColor: C.bg }, headerTintColor: C.strong, headerShadowVisible: false, headerLargeTitleShadowVisible: false, contentStyle: { backgroundColor: C.bg }, ...BIG_TITLE }}>
      <Stack.Screen name="index" options={{ title: 'Store' }} />
    </Stack>
  );
}

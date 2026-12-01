import { Stack } from 'expo-router';

export default function ClipsStack() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#000' } }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}

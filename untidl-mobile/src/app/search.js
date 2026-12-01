// Search (Sosyal's search buttons): Explore as its own page, with a back arrow (app/capp/explore.js). The hidden
// Explore tab couldn't always be opened from a button on iPhone, so the buttons come here.
import { Stack } from 'expo-router';
import { ExploreView } from './capp/explore';

export default function Search() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ExploreView page />
    </>
  );
}

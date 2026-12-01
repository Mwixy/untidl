// Which kind of app this is, for paying: 'ios' (the App Store: nothing is bought outside Apple), 'play' (a Google Play
// build, an AAB: Play's rules, so no Stripe; Dalga, and Google Play subscriptions once Play billing is launched) or
// 'direct' (the Android APK downloaded from untidl.com: cards through Stripe, like the website).
// It is the update channel the build was made with (eas.json: preview = 'direct', production = 'production'), which
// is part of the build itself: an over-the-air update can't change it. Both channels get the same updates.
import { Platform } from 'react-native';
import * as Updates from 'expo-updates';

const channel = (() => { try { return Updates.channel || ''; } catch { return ''; } })();
export const STORE = Platform.OS === 'ios' ? 'ios' : channel === 'direct' ? 'direct' : 'play';
/** may this build take card payments through Stripe */
export const CARDS = STORE === 'direct';

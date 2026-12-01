// The push background task has to exist before anything else runs (a call can ring with the app closed),
// then Expo Router starts the screens in src/app.
import './src/lib/push';
import './src/lib/errors';
import 'expo-router/entry';

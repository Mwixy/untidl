// UNTIDL_SERVER points a development build at another server, e.g. your PC from the Android emulator:
//   UNTIDL_SERVER=http://10.0.2.2:3000 npx expo start
// UNTIDL_GO=1 is for trying the screens in Expo Go (UNTIDL_GO=1 npx expo start --go): without the EAS Update
// settings, whose runtime version Expo Go would refuse.
// iPhone push: development builds talk to Apple's test push service, every other build to the real one.
module.exports = ({ config }) => {
  const out = {
    ...config,
    plugins: config.plugins.map((p) => (Array.isArray(p) && p[0] === 'expo-notifications'
      ? [p[0], { ...p[1], mode: process.env.EAS_BUILD_PROFILE === 'development' ? 'development' : 'production' }]
      : p)),
    extra: { ...config.extra, serverUrl: process.env.UNTIDL_SERVER || config.extra.serverUrl },
  };
  if (process.env.UNTIDL_GO) { delete out.runtimeVersion; delete out.updates; }
  return out;
};

// Native side: modules/untidl-call/android (Kotlin). Functions:
//   takeLaunchAction() -> { type: 'accept' | 'open', channelId } | null
//   setSession(token, origin)                     the "Decline" button uses it without opening the app
//   showIncomingCall(channelId, name, avatar, incomingText, acceptText, declineText)
//   cancelIncomingCall(channelId | null)
//   startOngoingCall({ title, text, muted, since, hangupLabel, muteLabel, unmuteLabel }) / stopOngoingCall()
//   canRingFullScreen() / openFullScreenSettings() / moveToBack()
//   setCallAudio(active, speaker)                 earpiece or loudspeaker (newer builds only: src/lib/callaudio.js checks)
// Event 'onAction': { type: 'accept' | 'open' | 'hangup' | 'mute', channelId }
//
// iPhone (modules/untidl-call/ios, Swift): calls ring through CallKit, woken by VoIP pushes (server/apns.js);
//   voipToken() / event 'onVoipToken' { token } give the token the server sends them to. Accept, decline, hang up
//   and mute come as 'onAction' like on Android; the Android-only functions do nothing there. Builds from before
//   this have no iPhone side at all: then calls are normal notifications that open the app (server/push.js).
import { requireOptionalNativeModule } from 'expo';

const none = {
  takeLaunchAction: () => null,
  voipToken: () => null,
  setSession() {},
  showIncomingCall() {},
  cancelIncomingCall() {},
  startOngoingCall() {},
  stopOngoingCall() {},
  canRingFullScreen: () => false,
  openFullScreenSettings() {},
  moveToBack() {},
  evalJs: () => false,
  addListener: () => ({ remove() {} }),
};

export default requireOptionalNativeModule('UntidlCall') || none;

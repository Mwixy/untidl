// Screen sharing from the iPhone (expo-target.config.js): iOS hands this extension the screen, frame by frame; every
// third one goes to the app (SampleUploader) over the App Group socket that react-native-webrtc listens on.
// Based on the react-native-webrtc / Jitsi Meet broadcast extension sample (Apache License 2.0).
import ReplayKit

private enum Constants {
  static let appGroupIdentifier = "group.com.untidl.app"
}

class SampleHandler: RPBroadcastSampleHandler {
  private var clientConnection: SocketConnection?
  private var uploader: SampleUploader?
  private var frameCount: Int = 0

  var socketFilePath: String {
    let sharedContainer = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Constants.appGroupIdentifier)
    return sharedContainer?.appendingPathComponent("rtc_SSFD").path ?? ""
  }

  override init() {
    super.init()
    if let connection = SocketConnection(filePath: socketFilePath) {
      clientConnection = connection
      setupConnection()
      uploader = SampleUploader(connection: connection)
    }
  }

  override func broadcastStarted(withSetupInfo setupInfo: [String: NSObject]?) {
    frameCount = 0
    openConnection()
  }

  override func broadcastPaused() {}
  override func broadcastResumed() {}

  override func broadcastFinished() {
    clientConnection?.close()
  }

  override func processSampleBuffer(_ sampleBuffer: CMSampleBuffer, with sampleBufferType: RPSampleBufferType) {
    switch sampleBufferType {
    case RPSampleBufferType.video:
      frameCount += 1
      if frameCount % 3 == 0 { uploader?.send(sample: sampleBuffer) }
    default:
      break
    }
  }
}

private extension SampleHandler {
  func setupConnection() {
    clientConnection?.didClose = { [weak self] error in
      if let error = error {
        self?.finishBroadcastWithError(error)
      } else {
        // (the app stopped sharing: the red recording bar goes away)
        let stopped = NSError(domain: RPRecordingErrorDomain, code: 10001, userInfo: [NSLocalizedDescriptionKey: "Screen sharing stopped"])
        self?.finishBroadcastWithError(stopped)
      }
    }
  }

  func openConnection() {
    let queue = DispatchQueue(label: "untidl.broadcast.connectTimer")
    let timer = DispatchSource.makeTimerSource(queue: queue)
    timer.schedule(deadline: .now(), repeating: .milliseconds(100), leeway: .milliseconds(500))
    timer.setEventHandler { [weak self] in
      guard self?.clientConnection?.open() == true else { return }
      timer.cancel()
    }
    timer.resume()
  }
}

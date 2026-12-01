// One screen frame to the app: a JPEG at half size, framed as an HTTP message (Content-Length, Buffer-Width,
// Buffer-Height, Buffer-Orientation), which react-native-webrtc's ScreenCapturer.m reads back.
// Based on the react-native-webrtc / Jitsi Meet broadcast extension sample (Apache License 2.0).
import Foundation
import ReplayKit
import CoreImage

private enum Constants {
  static let bufferMaxLength = 10240
}

class SampleUploader {
  private static var imageContext = CIContext(options: nil)

  private let lock = NSLock()
  private var ready = false
  private var isReady: Bool {
    get { lock.lock(); defer { lock.unlock() }; return ready }
    set { lock.lock(); ready = newValue; lock.unlock() }
  }

  private var connection: SocketConnection
  private var dataToSend: Data?
  private var byteIndex = 0
  private let serialQueue: DispatchQueue

  init(connection: SocketConnection) {
    self.connection = connection
    self.serialQueue = DispatchQueue(label: "untidl.broadcast.sampleUploader")
    setupConnection()
  }

  @discardableResult func send(sample buffer: CMSampleBuffer) -> Bool {
    guard isReady else { return false }
    isReady = false
    dataToSend = prepare(sample: buffer)
    byteIndex = 0
    serialQueue.async { [weak self] in
      self?.sendDataChunk()
    }
    return true
  }
}

private extension SampleUploader {
  func setupConnection() {
    connection.didOpen = { [weak self] in
      self?.isReady = true
    }
    connection.streamHasSpaceAvailable = { [weak self] in
      self?.serialQueue.async {
        if let success = self?.sendDataChunk() {
          self?.isReady = !success
        }
      }
    }
  }

  @discardableResult func sendDataChunk() -> Bool {
    guard let dataToSend = dataToSend else { return false }
    var bytesLeft = dataToSend.count - byteIndex
    var length = bytesLeft > Constants.bufferMaxLength ? Constants.bufferMaxLength : bytesLeft
    let start = byteIndex
    length = dataToSend[start..<(start + length)].withUnsafeBytes { raw -> Int in
      guard let ptr = raw.bindMemory(to: UInt8.self).baseAddress else { return 0 }
      return connection.writeToStream(buffer: ptr, maxLength: length)
    }
    if length > 0 {
      byteIndex += length
      bytesLeft -= length
      if bytesLeft == 0 {
        self.dataToSend = nil
        byteIndex = 0
      }
    }
    return true
  }

  func prepare(sample buffer: CMSampleBuffer) -> Data? {
    guard let imageBuffer = CMSampleBufferGetImageBuffer(buffer) else { return nil }
    CVPixelBufferLockBaseAddress(imageBuffer, .readOnly)
    let scaleFactor = 2.0
    let width = CVPixelBufferGetWidth(imageBuffer) / Int(scaleFactor)
    let height = CVPixelBufferGetHeight(imageBuffer) / Int(scaleFactor)
    let orientation = (CMGetAttachment(buffer, key: RPVideoSampleOrientationKey as CFString, attachmentModeOut: nil) as? NSNumber)?.uintValue ?? 0
    let scaleTransform = CGAffineTransform(scaleX: CGFloat(1.0 / scaleFactor), y: CGFloat(1.0 / scaleFactor))
    let bufferData = jpegData(from: imageBuffer, scale: scaleTransform)
    CVPixelBufferUnlockBaseAddress(imageBuffer, .readOnly)
    guard let messageData = bufferData else { return nil }

    let message = CFHTTPMessageCreateResponse(nil, 200, nil, kCFHTTPVersion1_1).takeRetainedValue()
    CFHTTPMessageSetHeaderFieldValue(message, "Content-Length" as CFString, String(messageData.count) as CFString)
    CFHTTPMessageSetHeaderFieldValue(message, "Buffer-Width" as CFString, String(width) as CFString)
    CFHTTPMessageSetHeaderFieldValue(message, "Buffer-Height" as CFString, String(height) as CFString)
    CFHTTPMessageSetHeaderFieldValue(message, "Buffer-Orientation" as CFString, String(orientation) as CFString)
    CFHTTPMessageSetBody(message, messageData as CFData)
    return CFHTTPMessageCopySerializedMessage(message)?.takeRetainedValue() as Data?
  }

  func jpegData(from buffer: CVPixelBuffer, scale scaleTransform: CGAffineTransform) -> Data? {
    let image = CIImage(cvPixelBuffer: buffer).transformed(by: scaleTransform)
    guard let colorSpace = image.colorSpace ?? CGColorSpace(name: CGColorSpace.sRGB) else { return nil }
    let options: [CIImageRepresentationOption: Any] = [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: 0.8]
    return SampleUploader.imageContext.jpegRepresentation(of: image, colorSpace: colorSpace, options: options)
  }
}

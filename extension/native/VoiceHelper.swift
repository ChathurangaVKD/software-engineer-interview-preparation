// Java Interview Bank voice helper (macOS).
// A tiny background app that listens to the microphone with Apple's speech recognition and writes the
// transcript as JSON lines to a file, which the VS Code extension reads. It is its own app so macOS
// asks for Microphone and Speech Recognition permission for "Java Interview Bank Voice" itself.
//
// Usage: VoiceHelper --out <file> --stop <file> [--file <audio file>] [--locale en-US]
import Cocoa
import Speech
import AVFoundation

func arg(_ name: String) -> String? {
    let a = CommandLine.arguments
    if let i = a.firstIndex(of: name), i + 1 < a.count { return a[i + 1] }
    return nil
}

final class Helper: NSObject, NSApplicationDelegate {
    let outPath = arg("--out") ?? "/tmp/jib-voice.jsonl"
    let stopPath = arg("--stop") ?? "/tmp/jib-voice.stop"
    let audioFile = arg("--file")
    // Technical terms for this question (one per line): they help the recogniser pick "HashMap" over "hash app".
    lazy var hints: [String] = {
        guard let p = arg("--hints"), let t = try? String(contentsOfFile: p, encoding: .utf8) else { return [] }
        return Array(t.split(separator: "\n").map { String($0) }.filter { !$0.isEmpty }.prefix(120))
    }()
    func tune(_ req: SFSpeechRecognitionRequest) {
        if !hints.isEmpty { req.contextualStrings = hints }
        if #available(macOS 13.0, *) { req.addsPunctuation = true }
        req.taskHint = .dictation
    }
    let locale = Locale(identifier: arg("--locale") ?? "en-US")
    var recognizer: SFSpeechRecognizer?
    let engine = AVAudioEngine()
    var request: SFSpeechAudioBufferRecognitionRequest?
    var task: SFSpeechRecognitionTask?
    var committed = ""          // text from finished recognition tasks
    var current = ""            // text of the running task
    var stopping = false
    var taskStarted = Date()
    var lastChange = Date()       // when the running transcript last changed
    var gen = 0                   // identifies the current recognition task; older ones are ignored
    var poll: Timer?

    func emit(_ obj: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: obj),
              var line = String(data: data, encoding: .utf8) else { return }
        line += "\n"
        if let h = FileHandle(forWritingAtPath: outPath) {
            h.seekToEndOfFile(); h.write(line.data(using: .utf8)!); h.closeFile()
        } else {
            try? line.write(toFile: outPath, atomically: false, encoding: .utf8)
        }
    }
    func fail(_ message: String) { emit(["type": "error", "message": message]); finish() }
    func finish() {
        poll?.invalidate()
        if engine.isRunning { engine.stop(); engine.inputNode.removeTap(onBus: 0) }
        emit(["type": "stopped"])
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { exit(0) }
    }
    func full() -> String { (committed + " " + current).trimmingCharacters(in: .whitespaces) }

    func applicationDidFinishLaunching(_ n: Notification) {
        guard let r = SFSpeechRecognizer(locale: locale), r.isAvailable else {
            fail("Speech recognition is not available for this language on this Mac."); return
        }
        recognizer = r
        SFSpeechRecognizer.requestAuthorization { status in
            DispatchQueue.main.async {
                switch status {
                case .authorized:
                    if self.audioFile != nil { self.transcribeFile() } else { self.askMicrophone() }
                case .denied: self.fail("Speech Recognition permission was denied. Enable \"Java Interview Bank Voice\" in System Settings > Privacy & Security > Speech Recognition.")
                case .restricted: self.fail("Speech Recognition is restricted on this Mac.")
                default: self.fail("Speech Recognition permission was not granted.")
                }
            }
        }
    }
    func askMicrophone() {
        AVCaptureDevice.requestAccess(for: .audio) { granted in
            DispatchQueue.main.async {
                if granted { self.startListening() }
                else { self.fail("Microphone permission was denied. Enable \"Java Interview Bank Voice\" in System Settings > Privacy & Security > Microphone.") }
            }
        }
    }
    func newTask() {
        guard let recognizer = recognizer else { return }
        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        tune(req)
        if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
        request = req; current = ""; taskStarted = Date(); lastChange = Date(); gen += 1; let myGen = gen
        task = recognizer.recognitionTask(with: req) { [weak self] result, error in
            guard let self = self else { return }
            DispatchQueue.main.async {
                if myGen != self.gen { return }   // a task we already moved past
                if let r = result {
                    let t = r.bestTranscription.formattedString
                    // An empty result (common when audio ends) must never erase text we already heard.
                    if !t.isEmpty {
                        // After a pause the recogniser may silently start a fresh transcript. Keep what was said before.
                        if !self.current.isEmpty && self.startsOver(self.current, t) {
                            self.committed = self.full(); self.current = ""
                        }
                        if t != self.current { self.lastChange = Date() }
                        self.current = t
                    }
                    if !t.isEmpty || r.isFinal == false { self.emit(["type": "text", "text": self.full(), "final": false]) }
                    if r.isFinal { self.taskEnded() }
                } else if error != nil { self.taskEnded() }
            }
        }
    }
    /// True when `new` is not an extension or small revision of `old`, i.e. the recogniser restarted its transcript.
    func startsOver(_ old: String, _ new: String) -> Bool {
        let a = old.lowercased().split(separator: " "), b = new.lowercased().split(separator: " ")
        guard let a0 = a.first, let b0 = b.first else { return false }
        if a0 == b0 { return b.count + 3 < a.count / 2 }       // same start but far shorter: a reset
        let common = zip(a, b).prefix(while: { $0 == $1 }).count
        return common == 0 && (b.count <= a.count || a.count >= 4) // different start of similar or smaller size
    }
    func rotate() {
        let oldReq = request
        if !current.isEmpty { committed = full(); current = "" }
        newTask()           // bumps gen, so late results of the old task are ignored
        oldReq?.endAudio()
    }
    func taskEnded() {
        if !current.isEmpty { committed = full(); current = "" }
        if stopping { emit(["type": "text", "text": committed, "final": true]); finish() }
        else { request?.endAudio(); newTask() }   // recognition tasks are time limited: continue seamlessly
    }
    func startListening() {
        newTask()
        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0 else { fail("No microphone input was found."); return }
        input.installTap(onBus: 0, bufferSize: 2048, format: format) { [weak self] buf, _ in self?.request?.append(buf) }
        engine.prepare()
        do { try engine.start() } catch { fail("Could not start the microphone: \(error.localizedDescription)"); return }
        emit(["type": "ready", "pid": ProcessInfo.processInfo.processIdentifier])
        poll = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
            guard let self = self else { return }
            if FileManager.default.fileExists(atPath: self.stopPath) && !self.stopping {
                self.stopping = true
                self.engine.stop(); self.engine.inputNode.removeTap(onBus: 0)
                self.request?.endAudio()
                DispatchQueue.main.asyncAfter(deadline: .now() + 3) { if self.stopping { self.emit(["type": "text", "text": self.full(), "final": true]); self.finish() } }
            }
            if !self.stopping {
                let quiet = Date().timeIntervalSince(self.lastChange) > 2.5 && !self.current.isEmpty
                let old = Date().timeIntervalSince(self.taskStarted) > 55
                // After a pause (or the recogniser's time limit) keep what was heard and start a fresh task,
                // so a new sentence can never replace the earlier ones.
                if quiet || old { self.rotate() }
            }
        }
    }
    func transcribeFile() {
        guard let path = audioFile, let recognizer = recognizer else { return }
        let req = SFSpeechURLRecognitionRequest(url: URL(fileURLWithPath: path))
        req.shouldReportPartialResults = true
        tune(req)
        if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
        emit(["type": "ready", "pid": ProcessInfo.processInfo.processIdentifier])
        task = recognizer.recognitionTask(with: req) { [weak self] result, error in
            DispatchQueue.main.async {
                guard let self = self else { return }
                if let r = result {
                    let t = r.bestTranscription.formattedString
                    if !t.isEmpty {
                        if !self.current.isEmpty && self.startsOver(self.current, t) { self.committed = self.full(); self.current = "" }
                        self.current = t
                    }
                    if r.isFinal { self.emit(["type": "text", "text": self.full(), "final": true]); self.finish() }
                }
                else if let e = error { self.fail("Transcription failed: \(e.localizedDescription)") }
            }
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let helper = Helper()
app.delegate = helper
app.run()

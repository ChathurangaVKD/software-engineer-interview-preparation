"use strict";
/**
 * Interview and Exam Prep: VS Code extension.
 *
 * The whole study app is one self-contained HTML file (media/index.html) shown in a webview.
 * Claude coaching is optional. When the user presses a Claude button inside the webview, this
 * host sends only that request to Claude. By default it runs the Claude Code CLI that ships with
 * the Claude Code extension, so the user's existing Claude login is used and no API key is needed.
 * Alternatively the Anthropic API can be used with a key kept in VS Code SecretStorage.
 * Nothing is sent otherwise.
 */
const vscode = require("vscode");
const fs = require("fs");
const path = require("path");
const os = require("os");
const cp = require("child_process");
const crypto = require("crypto");

const KEY = "javaInterviewBank.anthropicApiKey";
const CONSENT = "javaInterviewBank.aiConsent";
const ALLOWED_HOSTS = new Set(["onecompiler.com", "sqliteonline.com"]);
const API_URL = "https://api.anthropic.com/v1/messages";
const MAX_INPUT = 12000;

const STATE = "javaInterviewBank.progress";
const WELCOMED = "javaInterviewBank.welcomed";
let panel = null;
let sidebar = null;
let statusItem = null;
let pendingInit = null;
let webviewReady = false;

const clip = (s, n = MAX_INPUT) => String(s == null ? "" : s).slice(0, n);

const SYSTEM =
  "You are a senior Java, Spring Boot, databases and system-design interview coach. Be accurate and concise. " +
  "Use markdown with short headings, bullet points and small code blocks. If you are not sure about something, say so. " +
  "Never invent facts about the candidate and never claim they have experience they did not state.";

/** Turns a webview AI task into an Anthropic request. Pure, so it can be tested. */
function buildRequest(task, p) {
  p = p || {};
  const user = (content) => [{ role: "user", content }];
  switch (task) {
    case "grade":
      return {
        system:
          SYSTEM +
          " You grade a candidate's answer to an interview question against a reference answer. The answer may be a speech-to-text transcript, so some words can be transcription errors; " +
          "when a phrase makes no sense, infer the likely intended term and say so, and never penalise the transcription itself. Be specific, fair and concrete. Never invent things the candidate did not say.",
        messages: user(
          `Interview question:\n${clip(p.question, 2000)}\n\nReference answer:\n${clip(p.modelAnswer, 6000)}\n\nCandidate's answer:\n${clip(p.userAnswer, 6000)}\n\n` +
            "Reply in exactly this format and order (markdown):\n" +
            "Line 1: `Score: N/10` (N is a number from 0 to 10).\n" +
            "Then, ONLY if some words look like speech-to-text errors, one short paragraph: which phrases you read as which terms (for example: I read \"X\" as \"Y\"), and advise saying the terms clearly in an interview. Skip this paragraph otherwise.\n" +
            "## Covered well\n- bullets: what the candidate got right, pointing to what they said.\n" +
            "## Missing\n- bullets: each key point from the reference that they left out, each with a one-line explanation of why it matters.\n" +
            "## Incorrect or unclear\n- bullets: wrong statements (say what is correct) and unclear or badly structured parts, such as listing reasons without cause and effect. Write \"Nothing incorrect\" if so.\n" +
            "## Improved answer (under 60 seconds)\nA blockquote (lines starting with `> `) of a tighter answer in the first person that they could say aloud: a one-line definition, then the main reasons or steps in order, with a tiny example if useful.\n" +
            "## Likely follow-up\nOne follow-up question an interviewer would ask next, in quotes, followed by a short correct answer."
        ),
        maxTokens: 2000,
      };
    case "review": {
      const items = (p.items || []).slice(0, 40).map((i, n) => `${n + 1}. [${clip(i.topic, 60)} / ${clip(i.level, 10)}] Q: ${clip(i.question, 300)}\n   Score: ${i.score == null ? "n/a" : i.score + "/10"}\n   Answer: ${clip(i.answer, 700)}\n   Earlier feedback: ${clip(i.feedback, 300)}`).join("\n");
      const topics = (p.topics || []).map((t) => `- ${clip(t.topic, 60)}: ${t.graded} graded, avg ${t.avg == null ? "n/a" : t.avg}/10, nailed ${t.nailed}/${t.attempted}`).join("\n");
      return {
        system: SYSTEM + " You review a learner's recorded interview practice and coach their skills. Base every claim on the answers shown; quote or point to specific questions as evidence.",
        messages: user(
          `Practice summary: ${Number(p.total) || 0} questions in the bank, ${Number(p.nailed) || 0} self-rated nailed, ${Number(p.revisit) || 0} to revisit, average graded score ${p.avg == null ? "n/a" : Number(p.avg).toFixed(1)}/10.\n\nBy topic:\n${topics}\n\nRecent graded answers:\n${items}\n\n` +
            "Write a skill review with these sections: 1) Overall level (Junior, Mid or Senior ready) and why; 2) Strengths; 3) Weak areas by topic, each with the evidence from specific answers; " +
            "4) Recurring mistakes in HOW they answer (structure, depth, missing trade-offs, vague wording); 5) The 5 most valuable things to study next, in order; " +
            "6) Ten new practice questions that target the weak spots; 7) A 7-day improvement plan. Be honest and specific. If there is too little data to judge a topic, say so."
        ),
        maxTokens: 3000,
      };
    }
    case "explain":
      return {
        system: SYSTEM,
        messages: user(
          `Question:\n${clip(p.question, 2000)}\n\nReference answer:\n${clip(p.modelAnswer, 6000)}\n\n` +
            "Explain this again for someone who found the reference answer hard: a simple analogy, a tiny concrete example, " +
            "the 3 things to remember, and one likely follow-up question with a short answer."
        ),
        maxTokens: 1000,
      };
    case "ask":
      return {
        system: SYSTEM,
        messages: user(
          `Question:\n${clip(p.question, 2000)}\n\nReference answer:\n${clip(p.modelAnswer, 6000)}\n\n` +
            `The learner asks: ${clip(p.followUp, 1500)}\n\nAnswer directly and briefly, and correct the reference answer if it is wrong or incomplete.`
        ),
        maxTokens: 900,
      };
    case "jdPlan": {
      const skills = (p.skills || []).map((s) => `- ${clip(s.label, 80)} (${s.priority}${s.gap ? ", not covered by the question bank" : ""})`).join("\n");
      return {
        system: SYSTEM,
        messages: user(
          `Job description:\n${clip(p.jd)}\n\nSkills detected by the app:\n${skills}\n\n` +
            `Create a tailored interview preparation plan for this job:\n1. A 3-line summary of what the role really needs.\n` +
            `2. The 10 most likely interview questions, each with what a strong answer must include.\n` +
            `3. A ${Math.min(Math.max(Number(p.days) || 7, 3), 21)}-day plan that puts the must-have skills first and ends with a mock interview.\n` +
            `4. How to handle the gaps honestly (what to say, what to learn first).\n5. Five smart questions to ask the interviewer.\n` +
            "Do not assume the candidate already has any skill."
        ),
        maxTokens: 2500,
      };
    }
    case "jdGaps": {
      const gaps = (p.skills || []).filter((s) => s.gap).map((s) => s.label);
      const focus = gaps.length ? gaps : (p.skills || []).slice(0, 5).map((s) => s.label);
      return {
        system: SYSTEM,
        messages: user(
          `Job description:\n${clip(p.jd, 8000)}\n\nSkills to practise: ${focus.join(", ") || "the main skills in the job"}.\n\n` +
            "For each skill write 3 short interview questions in this format: **Question**, *Hint (one line)*, then a model answer in 3 to 6 bullet points. " +
            "Order them from basic to advanced."
        ),
        maxTokens: 3000,
      };
    }
    case "converse": {
      const turns = (p.history || []).slice(-24).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: clip(m.content, 3000) }));
      const msgs = [{ role: "user", content: "Start the interview." }, { role: "assistant", content: clip(p.question, 1500) }, ...turns];
      if (p.end) msgs.push({ role: "user", content: "I am ending the call now. Please give me my verdict." });
      if (msgs[msgs.length - 1].role === "assistant") msgs.push({ role: "user", content: "Please continue." });
      return {
        system:
          SYSTEM +
          " You are a friendly senior interviewer on a live VOICE call. Everything you write is read aloud, so use plain spoken sentences only: no markdown, no lists, no code, no symbols, no emoji. " +
          "Keep every reply to at most four short sentences. First react honestly to the candidate's last answer, saying what was right and one thing that was missing or wrong, using the model answer below as the truth but never reading it out. " +
          "Then ask ONE short follow-up question, or invite them to add more. If their answer was weak, state the key point in one sentence. " +
          "The text comes from speech recognition and may contain errors, especially technical terms (for example 'hash app' for HashMap, 'sequel' for SQL). Silently correct such slips using the question and model answer as context, and never penalise them. If an answer is cut off or very short, ask them to continue instead of judging it. " +
          (p.end
            ? "The call is ending: give three short spoken sentences covering their strengths, the gaps they should close, and what to revise. Do not state a score (it is announced separately) and do not ask a question."
            : "") +
          `\n\nInterview question: ${clip(p.question, 1500)}\n\nModel answer (private reference):\n${clip(p.modelAnswer, 5000)}`,
        messages: msgs,
        maxTokens: 450,
      };
    }
    case "studyGuide":
      return {
        system: SYSTEM + " You write clear study guides for software engineers preparing for interviews. Teach the concept first, then connect it to interview questions. Use markdown with short sections and no filler.",
        messages: user(
          `Topic: ${clip(p.topic, 120)}\nSection: ${clip(p.section, 160)}\n\nFacts the learner must know (from the question bank):\n` +
            (p.facts || []).slice(0, 40).map((f, i) => `${i + 1}. ${clip(f.q, 220)} -> ${clip(f.a, 240)}${f.why ? " (" + clip(f.why, 220) + ")" : ""}`).join("\n") +
            "\n\nWrite a study guide for this section with exactly these headings: \n## The idea in plain words\n(2 short paragraphs that build understanding from scratch)\n## How it fits together\n(a small mental model, and a tiny example or diagram in text if useful)\n## Key points to remember\n(5 to 8 bullets, each a complete fact)\n## Traps interviewers like\n(3 to 5 common misconceptions with the correct statement)\n## Check yourself\n(3 questions to answer out loud, with a one-line answer each)\nStay within the facts above; do not invent version numbers or limits."
        ),
        maxTokens: 1500,
      };
    case "gapQuestion":
      return {
        system: SYSTEM + " You write one short check question for a learner. Output only the question: one or two plain sentences, no markdown, no preamble, no answer.",
        messages: user(
          `The learner is missing this point:\n${clip(p.gap, 400)}\n\nOriginal interview question:\n${clip(p.question, 1500)}\n\nReference answer:\n${clip(p.modelAnswer, 4000)}\n\n` +
            `Write ONE new check question that can only be answered correctly by someone who understands that missing point. ${p.attempt > 1 ? "Ask it from a different angle than before (for example a scenario or a what-happens-if question)." : ""}`
        ),
        maxTokens: 200,
      };
    case "gapJudge":
      return {
        system: SYSTEM + " You judge whether a learner now understands a point they had missed. The answer may come from speech or typing and can have small errors; be fair but do not accept vague or wrong answers.",
        messages: user(
          `Missing point to master:\n${clip(p.gap, 400)}\n\nCheck question:\n${clip(p.checkQuestion, 600)}\n\nReference answer (private):\n${clip(p.modelAnswer, 4000)}\n\nLearner's answer:\n${clip(p.answer, 3000)}\n\n` +
            "Reply with line 1 exactly `PASS` or `NOT YET`. Then 2 to 4 short sentences: if PASS, confirm what they got right and add one detail worth remembering; if NOT YET, say plainly what is missing or wrong and state the correct point clearly so they can learn it."
        ),
        maxTokens: 400,
      };
    case "mock": {
      const hist = (p.history || []).slice(-30).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: clip(m.content, 6000) }));
      return {
        system:
          SYSTEM +
          " Act as the interviewer for the job below. Ask ONE question at a time, mixing technical and behavioural questions that fit the job. " +
          "After each answer give 1 or 2 lines of honest feedback, then ask the next question. Start easy and increase difficulty. " +
          "When the candidate asks to end, give structured feedback: strengths, weaknesses, answers to improve and what to study next.\n\n" +
          `Job description:\n${clip(p.jd, 8000)}\n\nKey skills: ${(p.skills || []).join(", ")}`,
        messages: [{ role: "user", content: "Begin the interview." }, ...hist],
        maxTokens: 900,
      };
    }
    case "explainSelection":
      return {
        system: SYSTEM,
        messages: user(
          `Explain the following as if answering an interview question about it. Cover: what it is, why it matters, how it works, common pitfalls, ` +
            `and one likely follow-up question with a short answer.\n\n${clip(p.text, 8000)}`
        ),
        maxTokens: 1500,
      };
    default:
      throw new Error("Unknown Claude task: " + task);
  }
}

/** Calls the Anthropic Messages API. The key is never logged or included in errors. */
async function callClaude(key, model, req, fetchImpl) {
  const f = fetchImpl || fetch;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 90000);
  let res;
  try {
    res = await f(API_URL, {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: req.maxTokens || 1000, system: req.system, messages: req.messages }),
      signal: ctrl.signal,
    });
  } catch (e) {
    throw new Error(e && e.name === "AbortError" ? "Claude did not answer in 90 seconds. Try again." : "Could not reach the Anthropic API. Check your internet connection.");
  } finally {
    clearTimeout(timer);
  }
  let body = null;
  try {
    body = await res.json();
  } catch (_) {
    /* ignore */
  }
  if (!res.ok) {
    const detail = body && body.error && body.error.message ? body.error.message : "HTTP " + res.status;
    if (res.status === 401) throw new Error("The Anthropic API key was rejected. Run \"Interview and Exam Prep: Set Anthropic API Key\".");
    if (res.status === 429) throw new Error("Rate limited by the Anthropic API. Wait a moment and try again.");
    throw new Error("Claude request failed: " + detail);
  }
  const text = ((body && body.content) || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
  if (!text) throw new Error("Claude returned an empty answer.");
  return text;
}

/* ---------- Claude Code backend (no API key) ---------- */
function cfg(name, dflt) {
  const v = vscode.workspace.getConfiguration("javaInterviewBank").get(name);
  return v === undefined || v === null || v === "" ? dflt : v;
}
const backend = () => (cfg("claudeBackend", "claudeCode") === "apiKey" ? "apiKey" : "claudeCode");

/** Finds the Claude Code executable: the setting, then PATH-like locations, then the Claude Code VS Code extension's bundled binary. */
function findClaudeBinary() {
  const exe = process.platform === "win32" ? "claude.exe" : "claude";
  const tryList = [];
  const set = cfg("claudePath", "");
  if (set) tryList.push(set);
  const home = os.homedir();
  for (const d of (process.env.PATH || "").split(path.delimiter)) if (d) tryList.push(path.join(d, exe));
  tryList.push(path.join(home, ".local", "bin", exe), "/opt/homebrew/bin/claude", "/usr/local/bin/claude", path.join(home, ".claude", "local", exe));
  try {
    const dir = path.join(home, ".vscode", "extensions");
    const bundled = fs.readdirSync(dir).filter((n) => n.startsWith("anthropic.claude-code-")).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).reverse();
    for (const n of bundled) tryList.push(path.join(dir, n, "resources", "native-binary", exe));
  } catch (_) { /* no extensions folder */ }
  try {
    const ext = vscode.extensions && vscode.extensions.getExtension && vscode.extensions.getExtension("anthropic.claude-code");
    if (ext) tryList.unshift(path.join(ext.extensionPath, "resources", "native-binary", exe));
  } catch (_) { /* ignore */ }
  for (const f of tryList) {
    try { if (fs.statSync(f).isFile()) { fs.accessSync(f, fs.constants.X_OK); return f; } } catch (_) { /* missing or not executable: next */ }
  }
  return null;
}

/** Flattens an API-style request into one prompt for `claude -p`. */
function requestToPrompt(req) {
  const msgs = req.messages || [];
  if (msgs.length === 1) return msgs[0].content;
  return msgs.map((m) => (m.role === "assistant" ? "Interviewer" : "Candidate") + ":\n" + m.content).join("\n\n") +
    "\n\nContinue as the interviewer with your next reply only.";
}

/** Runs the Claude Code CLI in print mode with every tool disabled, so it can only answer in text. */
function callClaudeCode(bin, req, spawnImpl) {
  return new Promise((resolve, reject) => {
    const args = ["-p", "--tools", "", "--no-session-persistence", "--disable-slash-commands", "--strict-mcp-config", "--output-format", "text", "--system-prompt", req.system || SYSTEM];
    let child;
    try {
      child = (spawnImpl || cp.spawn)(bin, args, { cwd: os.tmpdir(), env: process.env, stdio: ["pipe", "pipe", "pipe"] });
    } catch (e) {
      return reject(new Error("Could not start Claude Code."));
    }
    let out = "", err = "", done = false;
    const finish = (fn, v) => { if (!done) { done = true; clearTimeout(timer); fn(v); } };
    const timer = setTimeout(() => { try { child.kill(); } catch (_) { /* ignore */ } finish(reject, new Error("Claude did not answer in 120 seconds. Try again.")); }, 120000);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => finish(reject, new Error((process.env.JIB_DEBUG ? String(e) + " " : "") + "Could not start Claude Code. Install the Claude Code extension or set javaInterviewBank.claudePath.")));
    child.on("close", (code) => {
      const text = out.trim();
      if (code === 0 && text) return finish(resolve, text);
      const detail = (err || out).trim().split("\n").slice(-2).join(" ").slice(0, 300);
      if (/log ?in|auth|credential|not logged/i.test(detail)) return finish(reject, new Error("Claude Code is not signed in. Open the Claude Code panel (or run `claude` in a terminal) and sign in, then try again."));
      finish(reject, new Error("Claude Code failed" + (detail ? ": " + detail : " (exit " + code + ").")));
    });
    try { child.stdin.end(requestToPrompt(req)); } catch (_) { /* handled by close */ }
  });
}

/** Sends one request through the chosen backend. */
async function askClaude(context, req) {
  if (backend() === "claudeCode") {
    const bin = findClaudeBinary();
    if (!bin) throw new Error("Claude Code was not found. Install the Claude Code extension (anthropic.claude-code) and sign in, or switch javaInterviewBank.claudeBackend to apiKey.");
    return callClaudeCode(bin, req);
  }
  const key = await getKey(context);
  if (!key) throw new Error("No Anthropic API key set.");
  return callClaude(key, cfg("model", "claude-sonnet-5-5"), req);
}

/* ---------- Voice answers inside VS Code ----------
 * Webviews cannot use the microphone, so "Speak" opens a small editor beside the app and starts VS Code's own
 * dictation there (Microsoft's "VS Code Speech" extension). Whatever is dictated or typed in that editor is
 * mirrored into the answer box live. No browser, no server, and this extension never touches audio. */
const SPEECH_EXT = "ms-vscode.vscode-speech";
let voice = null; // { doc, subs, target, statusItem }

function safePost(target, msg) {
  try {
    return Promise.resolve(target.webview.postMessage(msg)).then((ok) => { if (ok === false) log("panel did not accept " + msg.type); return ok; }, (e) => { log("could not post " + msg.type + ": " + (e && e.message || e)); return false; });
  } catch (e) {
    log("could not post " + msg.type + ": " + (e && e.message || e));
    return Promise.resolve(false);
  }
}
function voiceSend(msg) {
  if (voice && voice.target) return safePost(voice.target, msg);
  return Promise.resolve(false);
}
async function endVoice(closeEditor) {
  if (!voice) return;
  const v = voice;
  voice = null;
  v.subs.forEach((d) => d.dispose && d.dispose());
  if (v.statusItem) v.statusItem.dispose();
  if (v.micItem) v.micItem.dispose();
  try { await vscode.commands.executeCommand("setContext", "javaInterviewBank.voiceActive", false); } catch (_) { /* ignore */ }
  if (v.target) await safePost(v.target, { type: "voiceText", text: v.doc.getText(), done: true });
  log("voice session ended, " + v.doc.getText().length + " characters sent to the answer box");
  if (closeEditor) {
    try {
      await vscode.window.showTextDocument(v.doc, { preserveFocus: false });
      await vscode.commands.executeCommand("workbench.action.revertAndCloseActiveEditor");
    } catch (_) { /* editor already closed */ }
  }
}

let outChan = null;
function log(msg) {
  try {
    if (!outChan && vscode.window.createOutputChannel) outChan = vscode.window.createOutputChannel("Interview and Exam Prep");
    if (outChan) outChan.appendLine(new Date().toISOString().slice(11, 19) + "  " + msg);
  } catch (_) { /* logging must never break the app */ }
}
/** Explains why dictation may not start: what is installed, active and registered. */
async function voiceDiagnostics() {
  const ext = vscode.extensions.getExtension(SPEECH_EXT);
  let registered = null;
  try { registered = (await vscode.commands.getCommands(true)).includes("workbench.action.editorDictation.start"); } catch (_) { /* older API */ }
  const ae = vscode.window.activeTextEditor;
  const lines = [
    `VS Code Speech extension: ${ext ? "installed" + (ext.packageJSON && ext.packageJSON.version ? " v" + ext.packageJSON.version : "") + (ext.isActive ? ", active" : ", not active yet") : "NOT installed"}`,
    `Dictation command registered: ${registered === null ? "unknown" : registered ? "yes" : "NO (the speech provider did not register; reload the window)"}`,
    `Answer editor open: ${voice ? "yes" : "no"}; focused editor is the answer editor: ${voice && ae && ae.document === voice.doc ? "yes" : "no"}`,
    `Platform: ${process.platform}. On macOS allow Visual Studio Code under System Settings > Privacy & Security > Microphone.`,
    "If everything above is fine and nothing happens, use system dictation in the answer editor (macOS: Fn twice, Windows: Win+H).",
  ];
  lines.forEach((l) => log("diagnostics: " + l));
  return lines;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Starts VS Code's editor dictation. It needs the voice editor focused, so focus first and retry. */
async function dictate() {
  const ext = vscode.extensions.getExtension(SPEECH_EXT);
  if (ext && ext.activate && !ext.isActive) { try { await ext.activate(); } catch (_) { /* reported below if dictation fails */ } }
  let last = null;
  for (let i = 0; i < 3; i++) {
    try {
      if (voice && voice.doc) await vscode.window.showTextDocument(voice.doc, { viewColumn: voice.column, preserveFocus: false });
      await vscode.commands.executeCommand("workbench.action.focusActiveEditorGroup");
      await sleep(350 * (i + 1));
      log("starting dictation, attempt " + (i + 1));
      await vscode.commands.executeCommand("workbench.action.editorDictation.start");
      log("dictation command returned without error");
      return { ok: true };
    } catch (e) { last = e; log("dictation attempt " + (i + 1) + " failed: " + (e && e.message || e)); }
  }
  await voiceDiagnostics();
  return { ok: false, why: last ? String(last.message || last) : "unknown" };
}
async function startDictation(context) {
  if (!vscode.extensions.getExtension(SPEECH_EXT)) {
    const pick = await vscode.window.showInformationMessage(
      "Speaking your answer in VS Code uses Microsoft's free \"VS Code Speech\" extension (speech is processed on your computer). Install it?",
      "Install", "Not now"
    );
    if (pick !== "Install") return { ok: false, why: "The VS Code Speech extension is not installed." };
    try {
      await vscode.commands.executeCommand("workbench.extensions.installExtension", SPEECH_EXT);
      for (let i = 0; i < 20 && !vscode.extensions.getExtension(SPEECH_EXT); i++) await sleep(500);
    } catch (e) {
      vscode.window.showErrorMessage("Could not install the VS Code Speech extension: " + (e.message || e));
      return { ok: false, why: "Could not install the VS Code Speech extension." };
    }
  }
  return dictate();
}
async function startVoice(context, target, base) {
  await endVoice(true);
  const doc = await vscode.workspace.openTextDocument({ language: "markdown", content: base ? base + " " : "" });
  const editor = await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.Beside, preserveFocus: false });
  const statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 1000);
  statusItem.text = "$(check) Use this answer";
  statusItem.tooltip = "Send this text to the Interview and Exam Prep answer box and close the editor";
  statusItem.command = "javaInterviewBank.finishVoice";
  if (statusItem.show) statusItem.show();
  const micItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 1001);
  micItem.text = "$(mic) Dictate";
  micItem.tooltip = "Start dictation in the answer editor (VS Code Speech)";
  micItem.command = "javaInterviewBank.dictate";
  if (micItem.show) micItem.show();
  voice = { doc, target, statusItem, micItem, column: editor && editor.viewColumn, subs: [] };
  voice.subs.push(
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (voice && e.document === voice.doc) {
        const text = voice.doc.getText();
        voice.changes = (voice.changes || 0) + 1;
        if (voice.changes <= 3 || voice.changes % 20 === 0) log("answer editor changed (" + voice.changes + " changes, " + text.length + " characters), sending to the panel");
        voiceSend({ type: "voiceText", text, done: false });
      }
    }),
    vscode.workspace.onDidCloseTextDocument((d) => { if (voice && d === voice.doc) endVoice(false); })
  );
  await vscode.commands.executeCommand("setContext", "javaInterviewBank.voiceActive", true);
  voiceSend({ type: "voiceOpened", dictating: null });
  log("answer editor opened beside the panel, starting dictation");
  const r = await startDictation(context);
  voiceSend({ type: "voiceOpened", dictating: r.ok, why: r.why || "" });
}

/* ---------- Run Java and SQL challenges ----------
 * Only runs when the user presses Run, in a trusted workspace, after a one-time consent. Java runs with the
 * user's JDK (`java Main.java`), SQL runs on a fresh in-memory SQLite database. Time and output are capped. */
const RUN_CONSENT = "javaInterviewBank.runConsent";
const RUN_TIMEOUT = 15000, RUN_MAX_OUT = 20000, RUN_MAX_IN = 30000;

function runProcess(bin, args, opts) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    let out = "", timedOut = false, done = false;
    let child;
    const finish = (r) => { if (!done) { done = true; clearTimeout(timer); resolve(Object.assign({ ms: Date.now() - t0, out: out.slice(0, RUN_MAX_OUT) + (out.length > RUN_MAX_OUT ? "\n… output truncated" : ""), timedOut }, r)); } };
    try {
      child = cp.spawn(bin, args, { cwd: opts.cwd, env: opts.env || process.env, stdio: ["pipe", "pipe", "pipe"] });
    } catch (e) { return resolve({ ms: 0, out: "", error: "Could not start " + path.basename(bin) }); }
    const timer = setTimeout(() => { timedOut = true; try { child.kill("SIGKILL"); } catch (_) { /* ignore */ } }, opts.timeout || RUN_TIMEOUT);
    const add = (d) => { if (out.length < RUN_MAX_OUT * 2) out += d; };
    child.stdout.on("data", add);
    child.stderr.on("data", add);
    child.on("error", (e) => finish({ error: e.code === "ENOENT" ? "ENOENT" : String(e.message || e) }));
    child.on("close", (code) => finish({ code }));
    child.stdin.on("error", () => { /* process ended early */ });
    try { child.stdin.end(opts.input || ""); } catch (_) { /* ignore */ }
  });
}

async function javaMajor(bin) {
  const r = await runProcess(bin, ["-version"], { cwd: os.tmpdir(), timeout: 8000 });
  if (r.error || r.code !== 0) return 0;
  const m = /version "(\d+)(?:\.(\d+))?/.exec(r.out);
  return m ? (m[1] === "1" ? Number(m[2]) : Number(m[1])) : 0;
}
async function findJava() {
  const exe = process.platform === "win32" ? "java.exe" : "java";
  const list = [];
  const set = cfg("javaHome", "");
  if (set) list.push(path.join(set, "bin", exe));
  if (process.env.JAVA_HOME) list.push(path.join(process.env.JAVA_HOME, "bin", exe));
  for (const d of (process.env.PATH || "").split(path.delimiter)) if (d) list.push(path.join(d, exe));
  // Common JDK install locations (macOS, Linux, SDKMAN, JetBrains runtimes).
  const home = os.homedir();
  const globs = [
    ["/Library/Java/JavaVirtualMachines", "Contents/Home"], [path.join(home, "Library/Java/JavaVirtualMachines"), "Contents/Home"],
    ["/usr/lib/jvm", ""], [path.join(home, ".sdkman/candidates/java"), ""], [path.join(home, ".jdks"), ""], ["/opt/homebrew/opt", ""],
  ];
  for (const [dir, sub] of globs) {
    let names = [];
    try { names = fs.readdirSync(dir).filter((n) => /jdk|java|openjdk|temurin|corretto|zulu|current/i.test(n)); } catch (_) { /* absent */ }
    for (const n of names.sort().reverse()) list.push(path.join(dir, n, sub, "bin", exe));
  }
  try {
    for (const a of fs.readdirSync("/Applications").filter((n) => n.endsWith(".app"))) list.push(path.join("/Applications", a, "Contents/jbr/Contents/Home/bin", exe));
  } catch (_) { /* not macOS */ }
  for (const b of list) {
    try { fs.accessSync(b, fs.constants.X_OK); } catch (_) { continue; }
    const v = await javaMajor(b);
    if (v) return { bin: b, major: v };
  }
  return null;
}

async function runJava(code) {
  const j = await findJava();
  if (!j) return { ok: false, out: "", note: "No JDK found. Install a JDK (11 or newer), set JAVA_HOME or the javaInterviewBank.javaHome setting, or use \"Open online editor\"." };
  if (j.major < 11) return { ok: false, out: "", note: "Found Java " + j.major + ". Running a single file needs JDK 11 or newer." };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jib-java-"));
  try {
    fs.writeFileSync(path.join(dir, "Main.java"), code);
    const r = await runProcess(j.bin, ["-Xmx256m", "-Xss8m", "Main.java"], { cwd: dir });
    return finishRun(r, "Java " + j.major);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
function finishRun(r, label) {
  if (r.timedOut) return { ok: false, out: r.out, ms: r.ms, note: "Stopped after " + RUN_TIMEOUT / 1000 + " seconds. Check for an infinite loop." };
  if (r.error) return { ok: false, out: r.out, ms: r.ms, note: r.error === "ENOENT" ? "Program not found." : r.error };
  return { ok: r.code === 0, out: r.out, ms: r.ms, label, note: r.code === 0 ? "" : "Exited with code " + r.code };
}

function sqliteFallback(setup, query) {
  let sqlite;
  try { sqlite = require("node:sqlite"); } catch (_) { return null; }
  const db = new sqlite.DatabaseSync(":memory:");
  const t0 = Date.now();
  try {
    db.exec(setup || "");
    const parts = query.split(/;\s*(?:\n|$)/).map((x) => x.trim()).filter(Boolean);
    let out = "";
    for (const q of parts) {
      const st = db.prepare(q);
      if (st.columns && st.columns().length) {
        const rows = st.all();
        const cols = st.columns().map((c) => c.name);
        const w = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c] == null ? "NULL" : r[c]).length)));
        const line = (a) => a.map((v, i) => String(v == null ? "NULL" : v).padEnd(w[i])).join("  ").trimEnd();
        out += line(cols) + "\n" + w.map((n) => "-".repeat(n)).join("  ") + "\n" + rows.map((r) => line(cols.map((c) => r[c]))).join("\n") + "\n\n";
      } else st.run();
    }
    return { ok: true, out: out.trimEnd() || "(no rows)", ms: Date.now() - t0, label: "SQLite" };
  } catch (e) {
    return { ok: false, out: "", ms: Date.now() - t0, note: String(e.message || e) };
  } finally {
    try { db.close(); } catch (_) { /* ignore */ }
  }
}
async function runSql(code, setup) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jib-sql-"));
  try {
    const setupFile = path.join(dir, "setup.sql");
    fs.writeFileSync(setupFile, setup || "");
    const exe = process.platform === "win32" ? "sqlite3.exe" : "sqlite3";
    const r = await runProcess(exe, ["-bail", "-header", "-column", "-nullvalue", "NULL", "-cmd", `.read "${setupFile.replace(/\\/g, "/")}"`, ":memory:"], { cwd: dir, input: code });
    if (r.error === "ENOENT") {
      const f = sqliteFallback(setup, code);
      return f || { ok: false, out: "", note: "No SQLite engine found. Install the sqlite3 command-line tool, or use \"Open online editor\"." };
    }
    const res = finishRun(r, "SQLite");
    if (res.ok && !res.out.trim()) res.out = "(statement ran, no rows returned)";
    return res;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function runChallenge(context, m) {
  const lang = m.lang === "sql" ? "sql" : m.lang === "java" ? "java" : null;
  if (!lang) return { ok: false, out: "", note: "Unsupported language." };
  const code = String(m.code || ""), setup = String(m.setup || "");
  if (!code.trim()) return { ok: false, out: "", note: "The editor is empty." };
  if (code.length > RUN_MAX_IN || setup.length > RUN_MAX_IN) return { ok: false, out: "", note: "The code is too long to run here." };
  if (vscode.workspace.isTrusted === false) return { ok: false, out: "", note: "Running code is disabled in an untrusted workspace. Trust this workspace first." };
  if (!context.globalState.get(RUN_CONSENT)) {
    const ok = await vscode.window.showWarningMessage(
      "Run executes the code you typed on this computer (Java with your JDK, SQL on a temporary in-memory database), with a 15 second limit. Only press Run on code you wrote or understand.",
      { modal: true }, "I understand");
    if (ok !== "I understand") return { ok: false, out: "", note: "Cancelled." };
    await context.globalState.update(RUN_CONSENT, true);
  }
  return lang === "java" ? runJava(code) : runSql(code, setup);
}

/* ---------- Native voice (macOS) ----------
 * VS Code's own dictation did not produce text on some machines, so on macOS the extension builds a small
 * helper app from extension/native/VoiceHelper.swift (needs the Xcode command line tools, one time) that uses
 * Apple's speech recognition (on-device when the Mac supports it). It is its own app, so macOS asks for
 * Microphone and Speech Recognition permission for "Java Interview Bank Voice". It writes JSON lines to a file
 * that is polled here and mirrored into the answer box. Audio is never handled by this extension. */
const HELPER_PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>com.javainterviewbank.voicehelper</string>
<key>CFBundleName</key><string>Java Interview Bank Voice</string>
<key>CFBundleDisplayName</key><string>Java Interview Bank Voice</string>
<key>CFBundleExecutable</key><string>VoiceHelper</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>LSUIElement</key><true/>
<key>LSMinimumSystemVersion</key><string>12.0</string>
<key>NSMicrophoneUsageDescription</key><string>Interview and Exam Prep listens while you speak an answer, so it can type it for you.</string>
<key>NSSpeechRecognitionUsageDescription</key><string>Interview and Exam Prep turns your spoken interview answer into text.</string>
</dict></plist>
`;
let stopRequested = false;
let nativeVoice = null; // { dir, outFile, stopFile, timer, target, base, text, pid, offset, ready, started }

function nativeAvailable() {
  return process.platform === "darwin" && cfg("voiceEngine", "auto") !== "editor";
}
async function ensureHelper(context) {
  const src = path.join(context.extensionPath, "native", "VoiceHelper.swift");
  const root = path.join((context.globalStorageUri && context.globalStorageUri.fsPath) || path.join(os.tmpdir(), "jib-storage"), "voice-helper");
  const app = path.join(root, "VoiceHelper.app"), bin = path.join(app, "Contents", "MacOS", "VoiceHelper"), stamp = path.join(root, "source.sha1");
  const hash = crypto.createHash("sha1").update(fs.readFileSync(src)).digest("hex");
  try { if (fs.readFileSync(stamp, "utf8") === hash && fs.statSync(bin).isFile()) return app; } catch (_) { /* build below */ }
  log("building the voice helper (one time)");
  fs.rmSync(app, { recursive: true, force: true });
  fs.mkdirSync(path.join(app, "Contents", "MacOS"), { recursive: true });
  fs.writeFileSync(path.join(app, "Contents", "Info.plist"), HELPER_PLIST);
  const r = await runProcess("swiftc", ["-O", "-swift-version", "5", "-o", bin, src, "-framework", "Cocoa", "-framework", "Speech", "-framework", "AVFoundation"], { cwd: root, timeout: 240000 });
  if (r.error === "ENOENT") throw new Error("Building the voice helper needs the Xcode command line tools. Run xcode-select --install in a terminal, then try again.");
  if (r.code !== 0) { log("swiftc failed: " + r.out.slice(0, 400)); throw new Error("Could not build the voice helper."); }
  const sign = await runProcess("codesign", ["--force", "--sign", "-", app], { cwd: root, timeout: 60000 });
  if (sign.code !== 0) { log("codesign failed: " + sign.out.slice(0, 300)); throw new Error("Could not sign the voice helper."); }
  fs.writeFileSync(stamp, hash);
  return app;
}
/** True when `neu` is not an extension or small revision of `old` (the recogniser restarted its transcript). */
function startsOver(old, neu) {
  const a = old.toLowerCase().split(/\s+/).filter(Boolean), b = neu.toLowerCase().split(/\s+/).filter(Boolean);
  if (!a.length || !b.length) return false;
  if (a[0] === b[0]) return b.length + 3 < a.length / 2;
  return b.length <= a.length || a.length >= 4;
}
function nativeText(v) {
  const t = [v.carry, (v.text || "").trim()].filter(Boolean).join(" ");
  return (v.base ? v.base + (t ? " " : "") : "") + t;
}
function pollNative() {
  const v = nativeVoice; if (!v) return;
  let data = "";
  try { data = fs.readFileSync(v.outFile, "utf8"); } catch (_) { return; }
  if (data.length <= v.offset) {
    if (!v.ready && Date.now() - v.started > 120000) { safePost(v.target, { type: "voiceError", sid: v.sid, error: "The voice helper did not start. If macOS asked for permission, answer it, then try again." }); stopNativeVoice(false); }
    return;
  }
  const chunk = data.slice(v.offset); const nl = chunk.lastIndexOf("\n"); if (nl < 0) return;
  v.offset += nl + 1;
  for (const line of chunk.slice(0, nl).split("\n")) {
    let m; try { m = JSON.parse(line); } catch (_) { continue; }
    if (m.type === "ready") { v.ready = true; v.pid = m.pid; log("voice helper listening"); safePost(v.target, { type: "voiceOpened", dictating: true, mode: "native", sid: v.sid }); }
    else if (m.type === "text") { const nt = (m.text || "").trim(); if (v.text && nt && startsOver(v.text, nt)) v.carry = [v.carry, v.text.trim()].filter(Boolean).join(" "); if (nt || !v.text) v.text = nt; v.chars = v.text.length; safePost(v.target, { type: "voiceText", sid: v.sid, text: nativeText(v), done: !!m.final && v.stopping }); }
    else if (m.type === "error") { log("voice helper error: " + m.message); safePost(v.target, { type: "voiceError", sid: v.sid, error: m.message }); stopNativeVoice(false); return; }
    else if (m.type === "stopped") { v.stopped = true; }
  }
  if (v.stopped) finishNative();
}
function finishNative() {
  const v = nativeVoice; if (!v) return;
  nativeVoice = null;
  clearInterval(v.timer); clearTimeout(v.cap);
  log("voice session ended, " + (v.chars || 0) + " characters transcribed");
  safePost(v.target, { type: "voiceText", sid: v.sid, text: nativeText(v), done: true });
  if (v.pid) { try { process.kill(v.pid, "SIGTERM"); } catch (_) { /* already gone */ } }
  try { fs.rmSync(v.dir, { recursive: true, force: true }); } catch (_) { /* ignore */ }
}
/** Asks the helper to finish; it sends the final text and exits. */
function stopNativeVoice(wait) {
  const v = nativeVoice; if (!v) return Promise.resolve();
  v.stopping = true;
  try { fs.writeFileSync(v.stopFile, "1"); } catch (_) { /* ignore */ }
  if (!v.ready) { finishNative(); return Promise.resolve(); }
  return new Promise((resolve) => {
    const t0 = Date.now();
    const chk = setInterval(() => { if (!nativeVoice || nativeVoice !== v || Date.now() - t0 > (wait === false ? 0 : 5000)) { clearInterval(chk); if (nativeVoice === v) finishNative(); resolve(); } }, 100);
  });
}
async function startNativeVoice(context, target, base, testFile, sid, hints) {
  stopRequested = false;
  await stopNativeVoice();
  safePost(target, { type: "voiceOpened", dictating: null, mode: "native", sid });
  const app = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: "Preparing the voice helper (one time, about 10 seconds)…" }, () => ensureHelper(context));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jib-voice-"));
  const v = { sid, dir, outFile: path.join(dir, "out.jsonl"), stopFile: path.join(dir, "stop"), target, base, text: "", offset: 0, ready: false, started: Date.now(), chars: 0 };
  fs.writeFileSync(v.outFile, "");
  nativeVoice = v;
  const args = ["-n", "-g", "-a", app, "--args", "--out", v.outFile, "--stop", v.stopFile];
  if (testFile) args.push("--file", testFile);
  if (Array.isArray(hints) && hints.length) {
    const hf = path.join(dir, "hints.txt");
    fs.writeFileSync(hf, hints.slice(0, 120).map((h) => String(h).replace(/[\r\n]+/g, " ").slice(0, 60)).join("\n"));
    args.push("--hints", hf);
  }
  const r = await runProcess("open", args, { cwd: dir, timeout: 20000 });
  if (r.code !== 0) { nativeVoice = null; throw new Error("Could not start the voice helper."); }
  log("voice helper launched" + (testFile ? " (file mode)" : ""));
  v.timer = setInterval(pollNative, 250);
  v.cap = setTimeout(() => stopNativeVoice(), 10 * 60 * 1000);
  if (stopRequested) { stopRequested = false; stopNativeVoice(); }
}

function checkUrl(u) {
  try {
    const url = new URL(u);
    return url.protocol === "https:" && ALLOWED_HOSTS.has(url.hostname) ? url.toString() : null;
  } catch (_) {
    return null;
  }
}

async function getKey(context) {
  let key = await context.secrets.get(KEY);
  if (key) return key;
  const pick = await vscode.window.showInformationMessage("Claude coaching needs your Anthropic API key. It is stored in VS Code's secret storage.", "Set API key");
  if (pick === "Set API key") {
    await setApiKey(context);
    key = await context.secrets.get(KEY);
  }
  return key || null;
}

async function ensureConsent(context) {
  if (context.globalState.get(CONSENT)) return true;
  const ok = await vscode.window.showWarningMessage(
    "Claude coach sends only the text you act on (a question and your answer, or the job description you pasted) to Claude, through your Claude Code login (or your Anthropic API key if you switched the backend). Nothing is sent otherwise.",
    { modal: true },
    "I understand"
  );
  if (ok === "I understand") {
    await context.globalState.update(CONSENT, true);
    return true;
  }
  return false;
}

async function runAI(context, task, payload) {
  if (!(await ensureConsent(context))) throw new Error("Claude coaching was cancelled.");
  return askClaude(context, buildRequest(task, payload));
}

async function setApiKey(context) {
  const key = await vscode.window.showInputBox({
    title: "Anthropic API key",
    prompt: "Paste your key (starts with sk-ant-). It is stored in VS Code's secret storage, never in settings or files.",
    password: true,
    ignoreFocusOut: true,
  });
  if (!key) return;
  await context.secrets.store(KEY, key.trim());
  vscode.window.showInformationMessage("Anthropic API key saved.");
}

function pageHtml(context, webview) {
  const file = path.join(context.extensionPath, "media", "index.html");
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline' ${webview && webview.cspSource ? webview.cspSource : ""}; font-src data:;">`;
  // The Mermaid library is bundled in media/ and loaded from the webview's own resource origin, so diagrams work offline.
  const mm = webview && webview.asWebviewUri ? webview.asWebviewUri(vscode.Uri.file(path.join(context.extensionPath, "media", "mermaid.min.js"))).toString() : "mermaid.min.js";
  return fs.readFileSync(file, "utf8").replace("<head>", "<head>\n" + csp).replace('src="mermaid.min.js"', `src="${mm}"`);
}

function openPanel(context, init) {
  if (panel) {
    panel.reveal();
    if (init) webviewReady ? panel.webview.postMessage(init) : (pendingInit = init);
    return;
  }
  pendingInit = init || null;
  webviewReady = false;
  panel = vscode.window.createWebviewPanel("javaInterviewBank", "Interview and Exam Prep", vscode.ViewColumn.Active, {
    enableScripts: true,
    retainContextWhenHidden: true,
  });
  panel.iconPath = vscode.Uri.file(path.join(context.extensionPath, "media", "tab-icon.svg"));
  panel.webview.html = pageHtml(context, panel.webview);
  panel.onDidDispose(() => {
    panel = null;
    stopSpeaking();
    endVoice(true);
    stopNativeVoice(false);
    pendingInit = null;
    webviewReady = false;
  }, null, context.subscriptions);
  panel.webview.onDidReceiveMessage(async (m) => {
    if (!m || typeof m !== "object") return;
    if (m.type === "ready") {
      webviewReady = true;
      const saved = context.globalState.get(STATE);
      if (saved) panel.webview.postMessage({ type: "restore", data: saved });
      else if (m.data && Object.keys(m.data).length) await saveProgress(context, m.data);
      if (pendingInit) {
        panel.webview.postMessage(pendingInit);
        pendingInit = null;
      }
    } else if (m.type === "save") {
      if (m.data && typeof m.data === "object") await saveProgress(context, m.data);
    } else if (m.type === "run") {
      const target = panel;
      let res;
      try { res = await runChallenge(context, m); } catch (e) { res = { ok: false, out: "", note: "Run failed: " + (e.message || e) }; }
      if (target) target.webview.postMessage(Object.assign({ type: "runResult", id: m.id }, res));
    } else if (m.type === "tts") {
      speakAloud(panel, String(m.id || ""), clip(m.text, 20000), undefined, m.gender);
    } else if (m.type === "ttsStop") {
      stopSpeaking();
    } else if (m.type === "voiceStop") {
      if (nativeVoice) await stopNativeVoice(); else stopRequested = true;
    } else if (m.type === "voiceStart") {
      try {
        if (nativeAvailable()) {
          try {
            await startNativeVoice(context, panel, clip(m.base, 8000), undefined, clip(m.sid, 40), Array.isArray(m.hints) ? m.hints.slice(0, 120) : []);
            return;
          } catch (e) {
            log("native voice unavailable, falling back to the editor: " + (e && e.message || e));
            if (panel) panel.webview.postMessage({ type: "voiceNote", text: (e && e.message || String(e)) + " Using VS Code dictation instead." });
          }
        }
        await startVoice(context, panel, clip(m.base, 8000));
      } catch (e) {
        if (panel) panel.webview.postMessage({ type: "voiceError", error: "Could not open the answer editor: " + (e.message || e) });
      }
    } else if (m.type === "open") {
      const ok = checkUrl(m.url);
      if (ok) vscode.env.openExternal(vscode.Uri.parse(ok));
    } else if (m.type === "copy") {
      await vscode.env.clipboard.writeText(clip(m.text, 100000));
    } else if (m.type === "ai") {
      const target = panel;
      try {
        const text = await runAI(context, m.task, m.payload);
        if (target) target.webview.postMessage({ type: "aiResult", id: m.id, ok: true, text });
      } catch (e) {
        if (target) target.webview.postMessage({ type: "aiResult", id: m.id, ok: false, error: e.message || String(e) });
      }
    }
  }, null, context.subscriptions);
}

async function prepareForJob(context) {
  const editor = vscode.window.activeTextEditor;
  const sel = editor && !editor.selection.isEmpty ? editor.document.getText(editor.selection) : "";
  const items = [];
  if (sel) items.push({ label: "Use the selected text", id: "sel" });
  items.push({ label: "Use the clipboard", id: "clip" }, { label: "I will paste it in the app", id: "paste" });
  const pick = await vscode.window.showQuickPick(items, { title: "Where is the job description?", ignoreFocusOut: true });
  if (!pick) return;
  let jd = "";
  if (pick.id === "sel") jd = sel;
  if (pick.id === "clip") jd = await vscode.env.clipboard.readText();
  openPanel(context, { type: "init", action: "jobPrep", jd: clip(jd, 30000) });
}

async function explainSelection(context) {
  const editor = vscode.window.activeTextEditor;
  const text = editor ? editor.document.getText(editor.selection) : "";
  if (!text.trim()) {
    vscode.window.showInformationMessage("Select some code or text first.");
    return;
  }
  try {
    const out = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: "Claude is preparing your explanation…" }, () => runAI(context, "explainSelection", { text }));
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content: out });
    await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.Beside, preview: true });
  } catch (e) {
    vscode.window.showErrorMessage(e.message || String(e));
  }
}

let INDEX = { topics: {}, qa: [] };
function loadIndex(context) {
  try {
    INDEX = JSON.parse(fs.readFileSync(path.join(context.extensionPath, "media", "qa-index.json"), "utf8"));
  } catch (_) {
    INDEX = { topics: {}, qa: [] };
  }
}
const marks = (context) => (context.globalState.get(STATE) || {}).qa || {};

async function saveProgress(context, data) {
  await context.globalState.update(STATE, data);
  if (sidebar) sidebar.refresh();
  updateStatus(context);
}

function updateStatus(context) {
  if (!statusItem) return;
  const m = marks(context);
  const own = INDEX.qa.filter((x) => !COURSE_TOPICS.has(x.topic));
  const done = own.filter((x) => m[x.id] === 1).length;
  statusItem.text = `$(book) ${done}/${own.length}`;
  statusItem.tooltip = `Interview and Exam Prep: ${done} of ${own.length} interview questions nailed. Click to open.`;
}

const short = (q, n = 70) => (q.length > n ? q.slice(0, n - 1) + "…" : q);

const COURSE_TOPICS = new Set(["30", "24", "25", "26", "27", "28", "29"]);
const TOPIC_GROUPS = [["Java", ["01", "02", "03", "04", "05"]], ["Spring", ["06", "07", "08", "09"]], ["Data", ["11", "12"]], ["Architecture and design", ["10", "13", "14"]], ["Computer science and testing", ["15", "16", "18"]], ["Cloud and delivery", ["17", "22", "19"]], ["AI", ["23"]], ["Coding challenges", ["20", "21"]], ["Course: AWS Security Specialty", ["30", "24", "25", "26", "27", "28", "29"]]];
/* Icons: VS Code Codicons (CC BY 4.0, https://github.com/microsoft/vscode-codicons) */
const NAV_SVG = {"cert":"<path d=\"M11.335 2.06526L11.4114 2.21783L11.9879 3.75081C12.0332 3.87153 12.1284 3.96679 12.2492 4.01208L13.7292 4.56735C14.3787 4.81102 14.7278 5.50506 14.5547 6.16172L14.5131 6.2924L13.8245 7.81523C13.7712 7.93262 13.7712 8.06733 13.8245 8.18472L14.4784 9.62393C14.7654 10.2555 14.5214 10.9931 13.9347 11.335L13.7822 11.4114L12.2492 11.9879C12.1284 12.0332 12.0332 12.1284 11.9879 12.2491L11.4326 13.7292C11.189 14.3787 10.4949 14.7277 9.83826 14.5547L9.70758 14.513L8.18475 13.8245C8.06736 13.7711 7.93265 13.7711 7.81526 13.8245L6.37605 14.4784C5.74448 14.7654 5.00693 14.5214 4.66498 13.9347L4.58856 13.7821L4.01211 12.2491C3.96682 12.1284 3.87156 12.0332 3.75084 11.9879L2.27076 11.4326C1.62126 11.1889 1.27224 10.4949 1.44531 9.83823L1.48695 9.70755L2.17552 8.18472C2.22886 8.06733 2.22886 7.93262 2.17552 7.81523L1.52159 6.37602C1.23462 5.74445 1.47858 5.0069 2.06529 4.66495L2.21786 4.58853L3.75084 4.01208C3.87156 3.96679 3.96682 3.87153 4.01211 3.75081L4.56738 2.27073C4.81105 1.62123 5.50509 1.27221 6.16175 1.44528L6.29243 1.48692L7.81526 2.17549C7.93265 2.22883 8.06736 2.22883 8.18475 2.17549L9.62396 1.52156C10.2555 1.23459 10.9931 1.47855 11.335 2.06526ZM5.40367 2.58448L4.84839 4.06455C4.71252 4.42672 4.42675 4.71249 4.06458 4.84836L2.58451 5.40364L2.48653 5.45494C2.31249 5.57555 2.24409 5.80692 2.33479 6.00653L2.98872 7.44574C3.14873 7.7979 3.14873 8.20204 2.98872 8.55421L2.32878 10.0073L2.30178 10.099C2.264 10.3073 2.37924 10.5193 2.58451 10.5963L4.06458 11.1516C4.42675 11.2875 4.71252 11.5732 4.84839 11.9354L5.40367 13.4155L5.45497 13.5135C5.57558 13.6875 5.80695 13.7559 6.00656 13.6652L7.44577 13.0113C7.79793 12.8512 8.20207 12.8512 8.55424 13.0113L10.0073 13.6712L10.099 13.6982C10.3074 13.736 10.5193 13.6207 10.5963 13.4155L11.1516 11.9354C11.2875 11.5732 11.5733 11.2875 11.9354 11.1516L13.4155 10.5963L13.5135 10.545C13.6875 10.4244 13.7559 10.193 13.6652 9.99342L13.0113 8.55421C12.8513 8.20204 12.8513 7.7979 13.0113 7.44574L13.6712 5.99269L13.6982 5.90097C13.736 5.69262 13.6208 5.48065 13.4155 5.40364L11.9354 4.84836C11.5733 4.71249 11.2875 4.42672 11.1516 4.06455L10.5963 2.58448L10.545 2.4865C10.4244 2.31246 10.1931 2.24406 9.99345 2.33476L8.55424 2.98869C8.20207 3.1487 7.79793 3.1487 7.44577 2.98869L6.00656 2.33476L5.97869 2.32321C5.74775 2.23657 5.49031 2.35355 5.40367 2.58448ZM6.97825 9.34663L10.1639 5.70588C10.3263 5.52026 10.6085 5.50145 10.7941 5.66387C10.9565 5.80599 10.9912 6.03977 10.8885 6.22035L10.8361 6.29406L7.33611 10.2941C7.18725 10.4642 6.93964 10.4931 6.75769 10.3753L6.68421 10.3158L5.18421 8.81577C5.0098 8.64136 5.0098 8.35859 5.18421 8.18418C5.33682 8.03157 5.57239 8.0125 5.74574 8.12695L5.8158 8.18418L6.97825 9.34663L10.1639 5.70588L6.97825 9.34663Z\"/>","home":"<path d=\"M7.31299 1.26164C7.69849 0.897163 8.30151 0.897163 8.68701 1.26164L13.5305 5.84098C13.8302 6.12431 14 6.51853 14 6.93094V12.5002C14 13.3286 13.3284 14.0002 12.5 14.0002H10.5C9.67157 14.0002 9 13.3286 9 12.5002V10.0002C9 9.72407 8.77614 9.50021 8.5 9.50021H7.5C7.22386 9.50021 7 9.72407 7 10.0002V12.5002C7 13.3286 6.32843 14.0002 5.5 14.0002H3.5C2.67157 14.0002 2 13.3286 2 12.5002V6.93094C2 6.51853 2.1698 6.12431 2.46948 5.84098L7.31299 1.26164ZM8 1.98828L3.15649 6.56762C3.0566 6.66207 3 6.79347 3 6.93094V12.5002C3 12.7763 3.22386 13.0002 3.5 13.0002H5.5C5.77614 13.0002 6 12.7763 6 12.5002V10.0002C6 9.17179 6.67157 8.50022 7.5 8.50022H8.5C9.32843 8.50022 10 9.17179 10 10.0002V12.5002C10 12.7763 10.2239 13.0002 10.5 13.0002H12.5C12.7761 13.0002 13 12.7763 13 12.5002V6.93094C13 6.79347 12.9434 6.66207 12.8435 6.56762L8 1.98828Z\"/>","study":"<path d=\"M2.5 2C1.67157 2 1 2.67157 1 3.5V12.5C1 13.3284 1.67157 14 2.5 14H6C6.8178 14 7.54389 13.6073 8 13.0002C8.45612 13.6073 9.1822 14 10 14H13.5C14.3284 14 15 13.3284 15 12.5V3.5C15 2.67157 14.3284 2 13.5 2H10C9.1822 2 8.45612 2.39267 8 2.99976C7.54389 2.39267 6.8178 2 6 2H2.5ZM7.5 4.5V11.5C7.5 12.3284 6.82843 13 6 13H2.5C2.22386 13 2 12.7761 2 12.5V3.5C2 3.22386 2.22386 3 2.5 3H6C6.82843 3 7.5 3.67157 7.5 4.5ZM8.5 11.5V4.5C8.5 3.67157 9.17157 3 10 3H13.5C13.7761 3 14 3.22386 14 3.5V12.5C14 12.7761 13.7761 13 13.5 13H10C9.17157 13 8.5 12.3284 8.5 11.5Z\"/>","practice":"<path d=\"M14.56 7.44049C14.28 7.16049 13.9 7.00049 13.5 7.00049H13V4.00049C13 2.90049 12.1 2.00049 11 2.00049H3C1.9 2.00049 1 2.90049 1 4.00049V9.00049C1 10.1005 1.9 11.0005 3 11.0005V12.0005C3 12.8205 3.93 13.2905 4.59 12.8105L7 11.0505V11.5005C7 11.9005 7.16 12.2805 7.44 12.5605C7.72 12.8405 8.1 13.0005 8.5 13.0005H10.29L12.15 14.8505C12.19 14.9005 12.25 14.9405 12.31 14.9605C12.37 14.9905 12.43 15.0005 12.5 15.0005C12.57 15.0005 12.63 14.9905 12.69 14.9605C12.78 14.9205 12.86 14.8605 12.92 14.7805C12.97 14.7005 13 14.6005 13 14.5005V13.0005H13.5C13.9 13.0005 14.28 12.8405 14.56 12.5605C14.84 12.2805 15 11.9005 15 11.5005V8.50049C15 8.10049 14.84 7.72049 14.56 7.44049ZM6.75 10.0005L4 12.0005V10.0005H3C2.45 10.0005 2 9.55049 2 9.00049V4.00049C2 3.45049 2.45 3.00049 3 3.00049H11C11.55 3.00049 12 3.45049 12 4.00049V7.00049H8.5C8.1 7.00049 7.72 7.16049 7.44 7.44049C7.16 7.72049 7 8.10049 7 8.50049V10.0005H6.75ZM14 11.5005C14 11.6305 13.95 11.7605 13.85 11.8505C13.76 11.9505 13.63 12.0005 13.5 12.0005H12.5C12.37 12.0005 12.24 12.0505 12.15 12.1505C12.05 12.2405 12 12.3705 12 12.5005V13.2905L10.85 12.1505C10.81 12.1005 10.75 12.0605 10.69 12.0405C10.63 12.0105 10.57 12.0005 10.5 12.0005H8.5C8.37 12.0005 8.24 11.9505 8.15 11.8505C8.05 11.7605 8 11.6305 8 11.5005V8.50049C8 8.37049 8.05 8.24049 8.15 8.15049C8.24 8.05049 8.37 8.00049 8.5 8.00049H13.5C13.63 8.00049 13.76 8.05049 13.85 8.15049C13.95 8.24049 14 8.37049 14 8.50049V11.5005Z\"/>","progress":"<path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M12.25 15L13.75 15C14.439 15 15 14.439 15 13.75L15 2.25C15 1.561 14.439 1 13.75 1L12.25 1C11.561 1 11 1.561 11 2.25L11 13.75C11 14.439 11.561 15 12.25 15ZM12 2.25C12 2.112 12.112 2 12.25 2L13.75 2C13.888 2 14 2.112 14 2.25L14 13.75C14 13.888 13.888 14 13.75 14L12.25 14C12.112 14 12 13.888 12 13.75L12 2.25Z\"/><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M8.75 15L7.25 15C6.561 15 6 14.439 6 13.75L6 6.25C6 5.561 6.561 5 7.25 5L8.75 5C9.439 5 10 5.561 10 6.25L10 13.75C10 14.439 9.439 15 8.75 15ZM7.25 6C7.112 6 7 6.112 7 6.25L7 13.75C7 13.888 7.112 14 7.25 14L8.75 14C8.888 14 9 13.888 9 13.75L9 6.25C9 6.112 8.888 6 8.75 6L7.25 6Z\"/><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M3.75 15L2.25 15C1.561 15 1 14.439 1 13.75L1 8.25C1 7.561 1.561 7 2.25 7L3.75 7C4.439 7 5 7.561 5 8.25L5 13.75C5 14.439 4.439 15 3.75 15ZM2.25 8C2.112 8 2 8.112 2 8.25L2 13.75C2 13.888 2.112 14 2.25 14L3.75 14C3.888 14 4 13.888 4 13.75L4 8.25C4 8.112 3.888 8 3.75 8L2.25 8Z\"/>","gaps":"<path d=\"M9 8C9 8.552 8.552 9 8 9C7.448 9 7 8.552 7 8C7 7.448 7.448 7 8 7C8.552 7 9 7.448 9 8ZM12 8C12 10.209 10.209 12 8 12C5.791 12 4 10.209 4 8C4 5.791 5.791 4 8 4C10.209 4 12 5.791 12 8ZM11 8C11 6.343 9.657 5 8 5C6.343 5 5 6.343 5 8C5 9.657 6.343 11 8 11C9.657 11 11 9.657 11 8ZM15 8C15 11.866 11.866 15 8 15C4.134 15 1 11.866 1 8C1 4.134 4.134 1 8 1C11.866 1 15 4.134 15 8ZM14 8C14 4.686 11.314 2 8 2C4.686 2 2 4.686 2 8C2 11.314 4.686 14 8 14C11.314 14 14 11.314 14 8Z\"/>","answers":"<path d=\"M7.99909 3C10.7605 3 12.9991 5.23858 12.9991 8C12.9991 10.7614 10.7605 13 7.99909 13C5.39117 13 3.2491 11.003 3.0195 8.45512C2.99471 8.1801 2.75167 7.97723 2.47664 8.00202C2.20161 8.0268 1.99875 8.26985 2.02353 8.54488C2.29916 11.6035 4.86898 14 7.99909 14C11.3128 14 13.9991 11.3137 13.9991 8C13.9991 4.68629 11.3128 2 7.99909 2C6.20656 2 4.59815 2.78613 3.49909 4.03138V2.5C3.49909 2.22386 3.27524 2 2.99909 2C2.72295 2 2.49909 2.22386 2.49909 2.5V5.5C2.49909 5.77614 2.72295 6 2.99909 6H3.08812C3.09498 6.00014 3.10184 6.00014 3.10868 6H5.99909C6.27524 6 6.49909 5.77614 6.49909 5.5C6.49909 5.22386 6.27524 5 5.99909 5H3.99863C4.91128 3.78495 6.36382 3 7.99909 3ZM7.99909 5.5C7.99909 5.22386 7.77524 5 7.49909 5C7.22295 5 6.99909 5.22386 6.99909 5.5V8.5C6.99909 8.77614 7.22295 9 7.49909 9H9.49909C9.77524 9 9.99909 8.77614 9.99909 8.5C9.99909 8.22386 9.77524 8 9.49909 8H7.99909V5.5Z\"/>","job":"<path d=\"M5 4V2.5C5 1.67157 5.67157 1 6.5 1H9.5C10.3284 1 11 1.67157 11 2.5V4H13C14.1046 4 15 4.89543 15 6V13C15 14.1046 14.1046 15 13 15H3C1.89543 15 1 14.1046 1 13V6C1 4.89543 1.89543 4 3 4H5ZM6 2.5V4H10V2.5C10 2.22386 9.77614 2 9.5 2H6.5C6.22386 2 6 2.22386 6 2.5ZM2 9.50018V13C2 13.5523 2.44772 14 3 14H13C13.5523 14 14 13.5523 14 13V9.50018C13.5822 9.81403 13.0628 10 12.5 10H9V10.5C9 10.7761 8.77614 11 8.5 11H7.5C7.22386 11 7 10.7761 7 10.5V10H3.5C2.9372 10 2.41783 9.81403 2 9.50018ZM7 9V8.5C7 8.22386 7.22386 8 7.5 8H8.5C8.77614 8 9 8.22386 9 8.5V9H12.5C13.3284 9 14 8.32843 14 7.5V6C14 5.44772 13.5523 5 13 5H3C2.44772 5 2 5.44772 2 6V7.5C2 8.32843 2.67157 9 3.5 9H7Z\"/>","browse":"<path d=\"M10.0195 10.7266C9.06578 11.5217 7.83875 12 6.5 12C3.46243 12 1 9.53757 1 6.5C1 3.46243 3.46243 1 6.5 1C9.53757 1 12 3.46243 12 6.5C12 7.83875 11.5217 9.06578 10.7266 10.0195L13.8535 13.1464C14.0488 13.3417 14.0488 13.6583 13.8535 13.8536C13.6583 14.0488 13.3417 14.0488 13.1464 13.8536L10.0195 10.7266ZM11 6.5C11 4.01472 8.98528 2 6.5 2C4.01472 2 2 4.01472 2 6.5C2 8.98528 4.01472 11 6.5 11C8.98528 11 11 8.98528 11 6.5Z\"/>"};
const navIco = (id) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">${NAV_SVG[id] || ""}</svg>`;
const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* The activity-bar side panel: one compact view with progress, next step, navigation, topics and Claude status. */
class SidebarProvider {
  constructor(context) {
    this.context = context;
    this.view = null;
  }
  async model() {
    const st = this.context.globalState.get(STATE) || {};
    const m = st.qa || {};
    const own = INDEX.qa.filter((x) => !COURSE_TOPICS.has(x.topic)); // the SCS-C03 course has its own group and is not part of the Java progress
    const total = own.length, done = own.filter((x) => m[x.id] === 1).length, revisit = own.filter((x) => m[x.id] === 0).length;
    const days = st.days || {}, d = new Date();
    const key = (x) => x.toISOString().slice(0, 10);
    const todayN = days[key(d)] || 0;
    if (!todayN) d.setDate(d.getDate() - 1);
    let streak = 0;
    while (days[key(d)]) { streak++; d.setDate(d.getDate() - 1); }
    const gaps = Object.values(st.gaps || {}).filter((g) => g && g.status === "open").length;
    const nx = own.find((x) => m[x.id] === undefined);
    const topics = Object.keys(INDEX.topics).sort().filter((k) => INDEX.qa.some((x) => x.topic === k)).map((k) => {
      const it = INDEX.qa.filter((x) => x.topic === k);
      return { key: k, name: INDEX.topics[k], done: it.filter((x) => m[x.id] === 1).length, total: it.length, studied: !!(st.studied || {})[k] };
    });
    let claude;
    if (backend() === "claudeCode") claude = findClaudeBinary() ? { ok: true, text: "Claude Code connected", sub: "Uses your Claude login" } : { ok: false, text: "Claude Code not found", sub: "Install the Claude Code extension" };
    else claude = (await this.context.secrets.get(KEY)) ? { ok: true, text: "API key stored", sub: "Stored in VS Code secret storage" } : { ok: false, text: "No API key", sub: "Add one to use Claude" };
    return { total, done, revisit, graded: Object.keys(st.log || {}).length, streak, todayN, gaps, next: nx ? { id: nx.id, q: short(nx.question, 60) } : null, topics, claude };
  }
  html(md) {
    const bar = (a, b) => `<div class="bar"><i style="width:${b ? Math.round((100 * a) / b) : 0}%"></i></div>`;
    const nav = [["home", "Home"], ["study", "Study guides"], ["cert", "Certification"], ["practice", "Practice"], ["progress", "Progress"], ["gaps", "Gaps", md.gaps], ["answers", "My answers"], ["job", "Job prep"], ["browse", "Browse"]];
    const topics = TOPIC_GROUPS.map(([g, ks]) => {
      const rows = ks.map((k) => md.topics.find((t) => t.key === k)).filter(Boolean);
      if (!rows.length) return "";
      return `<details class="g"><summary>${escH(g)}<span>${rows.reduce((a, t) => a + t.done, 0)}/${rows.reduce((a, t) => a + t.total, 0)}</span></summary>${rows.map((t) => `<button class="t" data-a="study" data-id="${t.key}"><span>${escH(t.name)}</span><span class="c">${t.done}/${t.total}</span></button>`).join("")}</details>`;
    }).join("");
    const nonce = require("crypto").randomBytes(16).toString("base64");
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'">
<style>
*{box-sizing:border-box}body{overflow-wrap:anywhere;font:var(--vscode-font-size) var(--vscode-font-family);color:var(--vscode-foreground);padding:12px 12px 16px;margin:0}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;text-align:left}button:focus-visible{outline:1px solid var(--vscode-focusBorder);outline-offset:1px}
.mute,.c,small{color:var(--vscode-descriptionForeground)}
.bar{height:4px;margin-top:6px;background:var(--vscode-widget-border,#8884);border-radius:2px;overflow:hidden}.bar>i{display:block;height:100%;background:var(--vscode-progressBar-background,#0a7)}
.top{display:flex;justify-content:space-between;gap:8px}.top b{font-size:1.1em}
.go{display:block;width:100%;margin:12px 0 8px;padding:8px 10px;border-radius:4px;background:var(--vscode-button-background);color:var(--vscode-button-foreground)}
.go:hover{background:var(--vscode-button-hoverBackground)}.go small{display:block;color:inherit;opacity:.85;margin-top:2px}
.nv{margin:4px -6px}.nv button{display:flex;justify-content:space-between;width:100%;padding:5px 8px;border-radius:4px}.nl{display:flex;gap:8px;align-items:center}.nl svg{flex:none;opacity:.85}.nv button:hover,.t:hover{background:var(--vscode-list-hoverBackground)}
.badge{min-width:18px;text-align:center;padding:0 5px;border-radius:9px;background:var(--vscode-badge-background);color:var(--vscode-badge-foreground);font-size:.85em}
details.tp{border-top:1px solid var(--vscode-widget-border,#8884);margin-top:8px;padding-top:6px}details.tp>summary{cursor:pointer;font-weight:600;padding:3px 0}
.g{padding:2px 0 2px 8px}.g summary{cursor:pointer;display:flex;justify-content:space-between;padding:3px 0}.g summary span{color:var(--vscode-descriptionForeground)}
.t{display:flex;justify-content:space-between;width:100%;padding:3px 6px;margin-left:4px;border-radius:4px}
.cl{display:flex;align-items:center;gap:6px;border-top:1px solid var(--vscode-widget-border,#8884);margin-top:10px;padding-top:10px}.dot{flex:none;width:8px;height:8px;border-radius:50%;background:${md.claude.ok ? "var(--vscode-testing-iconPassed,#3a3)" : "var(--vscode-editorWarning-foreground,#c80)"}}
.cl .grow{flex:1}.lk{color:var(--vscode-textLink-foreground)}.lk:hover{text-decoration:underline}
</style></head><body>
<div class="top"><b>${md.done} of ${md.total}</b><span class="mute">${md.streak} day streak</span></div>
<small>interview questions nailed</small>${bar(md.done, md.total)}
${md.next ? `<button class="go" data-a="openQA" data-id="${escH(md.next.id)}">Continue<small>${escH(md.next.q)}</small></button>` : `<div class="go"><b>All rated</b><small>Check Progress for weak spots</small></div>`}
<nav class="nv" aria-label="Go to">${nav.map(([id, l, n]) => `<button data-a="nav" data-id="${id}"><span class="nl">${navIco(id)}${escH(l)}</span>${n ? `<span class="badge">${n}</span>` : ""}</button>`).join("")}</nav>
<details class="tp"><summary>Topics</summary>${topics}</details>
<div class="cl"><span class="dot"></span><span class="grow" title="${escH(md.claude.sub)}">${escH(md.claude.text)}</span><button class="lk" data-a="cmd" data-id="javaInterviewBank.testClaude">Test</button><button class="lk" data-a="cmd" data-id="javaInterviewBank.openSettings">Settings</button></div>
<script nonce="${nonce}">const v=acquireVsCodeApi();document.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b)v.postMessage({a:b.dataset.a,id:b.dataset.id})});</script></body></html>`;
  }
  async render() {
    if (this.view) this.view.webview.html = this.html(await this.model());
  }
  refresh() {
    this.render();
  }
  async resolveWebviewView(view) {
    this.view = view;
    view.webview.options = { enableScripts: true };
    view.onDidDispose(() => { if (this.view === view) this.view = null; });
    view.webview.onDidReceiveMessage((m) => {
      if (!m || typeof m !== "object") return;
      const ctx = this.context;
      if (m.a === "nav") openPanel(ctx, { type: "init", action: "nav", id: String(m.id) });
      else if (m.a === "study") openPanel(ctx, { type: "init", action: "study", id: String(m.id) });
      else if (m.a === "openQA") openPanel(ctx, { type: "init", action: "openQA", id: String(m.id) });
      else if (m.a === "cmd" && /^javaInterviewBank\.(testClaude|openSettings|explainSelection)$/.test(m.id)) vscode.commands.executeCommand(m.id);
    });
    await this.render();
  }
}

async function testClaude(context) {
  try {
    const out = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: "Testing the Claude connection…" }, async () => {
      if (!(await ensureConsent(context))) throw new Error("Cancelled.");
      await askClaude(context, { system: "Reply with the single word OK.", messages: [{ role: "user", content: "ping" }], maxTokens: 10 });
      return backend() === "claudeCode" ? "Claude Code" : cfg("model", "claude-sonnet-5-5");
    });
    vscode.window.showInformationMessage(`Claude is connected (${out}).`);
  } catch (e) {
    vscode.window.showErrorMessage(e.message || String(e));
  }
}

function activate(context) {
  loadIndex(context);
  sidebar = new SidebarProvider(context);
  context.subscriptions.push(
    vscode.commands.registerCommand("javaInterviewBank.open", () => openPanel(context)),
    vscode.commands.registerCommand("javaInterviewBank.prepareForJob", () => prepareForJob(context)),
    vscode.commands.registerCommand("javaInterviewBank.explainSelection", () => explainSelection(context)),
    vscode.commands.registerCommand("javaInterviewBank.setApiKey", () => setApiKey(context)),
    vscode.commands.registerCommand("javaInterviewBank.clearApiKey", async () => {
      await context.secrets.delete(KEY);
      sidebar.refresh();
      vscode.window.showInformationMessage("Anthropic API key removed.");
    }),
    vscode.commands.registerCommand("javaInterviewBank.openQuestion", (id) => openPanel(context, { type: "init", action: "openQA", id })),
    vscode.commands.registerCommand("javaInterviewBank.continue", () => openPanel(context, { type: "init", action: "continue" })),
    vscode.commands.registerCommand("javaInterviewBank.daily", () => openPanel(context, { type: "init", action: "daily" })),
    vscode.commands.registerCommand("javaInterviewBank.finishVoice", () => endVoice(true)),
    vscode.commands.registerCommand("javaInterviewBank.voiceDiagnostics", async () => {
      const lines = await voiceDiagnostics();
      if (outChan) outChan.show(true);
      vscode.window.showInformationMessage(lines.slice(0, 3).join(" | "));
    }),
    vscode.commands.registerCommand("javaInterviewBank.dictate", async () => {
      if (!voice) return vscode.window.showInformationMessage("Press the microphone button under a question first.");
      const r = await dictate();
      if (!r.ok) vscode.window.showWarningMessage("Dictation could not start: " + r.why);
    }),
    vscode.commands.registerCommand("javaInterviewBank.testClaude", () => testClaude(context)),
    vscode.commands.registerCommand("javaInterviewBank.openSettings", () => vscode.commands.executeCommand("workbench.action.openSettings", "javaInterviewBank")),
    vscode.window.registerWebviewViewProvider("javaInterviewBank.home", sidebar),
    context.secrets.onDidChange((e) => {
      if (e.key === KEY) sidebar.refresh();
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("javaInterviewBank")) sidebar.refresh();
    })
  );
  if (vscode.workspace.getConfiguration("javaInterviewBank").get("showStatusBar") !== false) {
    statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 0);
    statusItem.command = "javaInterviewBank.open";
    updateStatus(context);
    statusItem.show();
    context.subscriptions.push(statusItem);
  }
  if (!context.globalState.get(WELCOMED)) {
    context.globalState.update(WELCOMED, true);
    vscode.window.showInformationMessage("Welcome to Interview and Exam Prep. Want a quick tour?", "Open walkthrough", "Open app").then((pick) => {
      if (pick === "Open walkthrough") vscode.commands.executeCommand("workbench.action.openWalkthrough", "chathurangavkd.java-interview-bank#javaInterviewBank.start", false);
      else if (pick === "Open app") openPanel(context);
    });
  }
}

// ---------- Read aloud (text to speech) ----------
let ttsProc = null; // { child, id, target }
/** Turns Claude's markdown into plain text that sounds natural when spoken. */
function speakable(md) {
  let t = String(md || "");
  t = t.replace(/```[\s\S]*?```/g, " (code example skipped) ");
  t = t.replace(/`([^`]*)`/g, "$1");
  t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  t = t.replace(/^\s{0,3}#{1,6}\s*(.+)$/gm, "$1.");
  t = t.replace(/^\s*>\s?/gm, "").replace(/^\s*[-*+]\s+/gm, "").replace(/^\s*\d+[.)]\s+/gm, "");
  t = t.replace(/^\s*\|?[\s:|-]{3,}\|?\s*$/gm, "").replace(/\|/g, ", ");
  t = t.replace(/(\d+(?:\.\d+)?)\s*\/\s*10\b/g, "$1 out of 10");
  t = t.replace(/[*_~]{1,3}/g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "and");
  t = t.replace(/\n{2,}/g, ".\n").replace(/\.\s*\./g, ".").replace(/[ \t]+/g, " ");
  return t.trim().slice(0, 8000);
}
function stopSpeaking() {
  const p = ttsProc; ttsProc = null;
  if (p) { try { p.child.kill("SIGTERM"); } catch (_) { /* already gone */ } }
  return p;
}
let voiceList = null;
function installedVoice(names) {
  try {
    if (voiceList === null) voiceList = cp.spawnSync("say", ["-v", "?"], { encoding: "utf8", timeout: 5000 }).stdout || "";
    for (const n of names) if (new RegExp("^" + n + "\\s", "m").test(voiceList)) return n;
  } catch (_) { /* use the system voice */ }
  return "";
}
function pickSpeaker(text, gender) {
  let voice = String(cfg("speechVoice", "") || "").replace(/[^\w .()-]/g, "");
  const rate = Math.max(80, Math.min(400, Number(cfg("speechRate", 125)) || 125));
  if (process.platform === "darwin") {
    // Default: a natural female Indian-English voice if this Mac has one, otherwise the system voice.
    if (!voice) voice = installedVoice(gender === "male" ? ["Rishi", "Aman", "Daniel", "Alex", "Fred"] : ["Tara", "Veena", "Isha", "Samantha", "Karen", "Moira"]);
    log("reading aloud with voice: " + (voice || "system default"));
    // Short pauses after sentences and between paragraphs make the reading sound less rushed.
    const paced = text.replace(/([.!?])\s+/g, "$1 [[slnc 250]] ").replace(/\n+/g, " [[slnc 500]] ").replace(/([:;,])\s+/g, "$1 [[slnc 120]] ");
    safePost(panel, { type: "ttsVoice", voice: voice || "system default" });
    return { bin: "say", args: ["-r", String(rate)].concat(voice ? ["-v", voice] : []), stdin: paced };
  }
  if (process.platform === "win32") {
    const ps = "Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; " +
      "$s.Rate=" + Math.round((rate - 125) / 25) + "; $s.Speak([Console]::In.ReadToEnd())";
    return { bin: "powershell", args: ["-NoProfile", "-Command", ps], stdin: text };
  }
  return { bin: "espeak-ng", alt: ["espeak", "spd-say"], args: ["-s", String(rate), "--stdin"], stdin: text };
}
/** Speaks `md` with the operating system voice. Posts ttsDone when finished, or ttsFallback if no voice exists. */
function speakAloud(target, id, md, testArgs, gender) {
  stopSpeaking();
  const text = speakable(md);
  if (!text) { safePost(target, { type: "ttsDone", id }); return null; }
  const sp = testArgs ? { bin: "say", args: testArgs, stdin: text } : pickSpeaker(text, gender === "male" ? "male" : "female");
  const bins = [sp.bin].concat(sp.alt || []);
  const tryNext = () => {
    const bin = bins.shift();
    if (!bin) { safePost(target, { type: "ttsFallback", id }); return; }
    let child;
    try { child = cp.spawn(bin, sp.args, { stdio: ["pipe", "ignore", "ignore"] }); }
    catch (_) { tryNext(); return; }
    const mine = { child, id, target };
    ttsProc = mine;
    child.on("error", () => { if (ttsProc === mine) ttsProc = null; if (!mine.done) { mine.done = true; tryNext(); } });
    child.on("close", () => { if (mine.done) return; mine.done = true; if (ttsProc === mine) { ttsProc = null; safePost(target, { type: "ttsDone", id }); } });
    child.stdin.on("error", () => { /* process ended early */ });
    child.stdin.end(sp.stdin);
  };
  tryNext();
  return true;
}

function deactivate() {
  stopSpeaking();
  endVoice(false);
  stopNativeVoice(false);
}

module.exports = { activate, deactivate, _test: { startNativeVoice, stopNativeVoice, startsOver, speakable, speakAloud, stopSpeaking, ensureHelper, runChallenge, findJava, startVoice, endVoice, buildRequest, callClaude, callClaudeCode, findClaudeBinary, requestToPrompt, checkUrl, pageHtml, SidebarProvider, loadIndex } };

"use strict";
/**
 * Java Interview Bank: VS Code extension.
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

const KEY = "javaInterviewBank.anthropicApiKey";
const CONSENT = "javaInterviewBank.aiConsent";
const ALLOWED_HOSTS = new Set(["onecompiler.com", "sqliteonline.com"]);
const API_URL = "https://api.anthropic.com/v1/messages";
const MAX_INPUT = 12000;

const STATE = "javaInterviewBank.progress";
const WELCOMED = "javaInterviewBank.welcomed";
let panel = null;
let studyTree = null;
let claudeTree = null;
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
    if (res.status === 401) throw new Error("The Anthropic API key was rejected. Run \"Java Interview Bank: Set Anthropic API Key\".");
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

function voiceSend(msg) {
  if (voice && voice.target) voice.target.webview.postMessage(msg);
}
async function endVoice(closeEditor) {
  if (!voice) return;
  const v = voice;
  voice = null;
  v.subs.forEach((d) => d.dispose && d.dispose());
  if (v.statusItem) v.statusItem.dispose();
  try { await vscode.commands.executeCommand("setContext", "javaInterviewBank.voiceActive", false); } catch (_) { /* ignore */ }
  if (v.target) v.target.webview.postMessage({ type: "voiceText", text: v.doc.getText(), done: true });
  if (closeEditor) {
    try {
      await vscode.window.showTextDocument(v.doc, { preserveFocus: false });
      await vscode.commands.executeCommand("workbench.action.revertAndCloseActiveEditor");
    } catch (_) { /* editor already closed */ }
  }
}
async function startDictation(context) {
  if (!vscode.extensions.getExtension(SPEECH_EXT)) {
    const pick = await vscode.window.showInformationMessage(
      "Speaking your answer in VS Code uses Microsoft's free \"VS Code Speech\" extension (speech is processed on your computer). Install it?",
      "Install", "Not now"
    );
    if (pick !== "Install") return false;
    try {
      await vscode.commands.executeCommand("workbench.extensions.installExtension", SPEECH_EXT);
    } catch (e) {
      vscode.window.showErrorMessage("Could not install the VS Code Speech extension: " + (e.message || e));
      return false;
    }
  }
  try {
    await vscode.commands.executeCommand("workbench.action.editorDictation.start");
    return true;
  } catch (_) {
    return false;
  }
}
async function startVoice(context, target, base) {
  await endVoice(true);
  const doc = await vscode.workspace.openTextDocument({ language: "markdown", content: base ? base + " " : "" });
  const editor = await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.Beside, preserveFocus: false });
  try {
    if (editor && editor.selection !== undefined && vscode.Position) {
      const end = doc.positionAt(doc.getText().length);
      editor.selection = new vscode.Selection(end, end);
    }
  } catch (_) { /* cosmetic */ }
  const statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 1000);
  statusItem.text = "$(check) Use this answer";
  statusItem.tooltip = "Send this text to the Java Interview Bank answer box and close the editor";
  statusItem.command = "javaInterviewBank.finishVoice";
  if (statusItem.show) statusItem.show();
  voice = { doc, target, statusItem, subs: [] };
  voice.subs.push(
    vscode.workspace.onDidChangeTextDocument((e) => { if (voice && e.document === voice.doc) voiceSend({ type: "voiceText", text: voice.doc.getText(), done: false }); }),
    vscode.workspace.onDidCloseTextDocument((d) => { if (voice && d === voice.doc) endVoice(false); })
  );
  await vscode.commands.executeCommand("setContext", "javaInterviewBank.voiceActive", true);
  const ok = await startDictation(context);
  voiceSend({ type: "voiceOpened", dictating: ok });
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

function pageHtml(context) {
  const file = path.join(context.extensionPath, "media", "index.html");
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:;">`;
  return fs.readFileSync(file, "utf8").replace("<head>", "<head>\n" + csp);
}

function openPanel(context, init) {
  if (panel) {
    panel.reveal();
    if (init) webviewReady ? panel.webview.postMessage(init) : (pendingInit = init);
    return;
  }
  pendingInit = init || null;
  webviewReady = false;
  panel = vscode.window.createWebviewPanel("javaInterviewBank", "Java Interview Bank", vscode.ViewColumn.Active, {
    enableScripts: true,
    retainContextWhenHidden: true,
  });
  panel.webview.html = pageHtml(context);
  panel.onDidDispose(() => {
    panel = null;
    endVoice(true);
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
    } else if (m.type === "voiceStart") {
      try {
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
  if (studyTree) studyTree.refresh();
  updateStatus(context);
}

function updateStatus(context) {
  if (!statusItem) return;
  const m = marks(context);
  const done = INDEX.qa.filter((x) => m[x.id] === 1).length;
  statusItem.text = `$(book) ${done}/${INDEX.qa.length}`;
  statusItem.tooltip = `Java Interview Bank: ${done} of ${INDEX.qa.length} interview questions nailed. Click to open.`;
}

const short = (q, n = 70) => (q.length > n ? q.slice(0, n - 1) + "…" : q);

class StudyTree {
  constructor(context) {
    this.context = context;
    this._e = new vscode.EventEmitter();
    this.onDidChangeTreeData = this._e.event;
  }
  refresh() {
    this._e.fire();
  }
  getTreeItem(n) {
    return n;
  }
  getChildren(n) {
    const m = marks(this.context);
    if (!n) {
      const cmd = (label, icon, command, desc) => {
        const it = new vscode.TreeItem(label, vscode.TreeItemCollapsibleState.None);
        it.iconPath = new vscode.ThemeIcon(icon);
        it.command = { command, title: label };
        if (desc) it.description = desc;
        return it;
      };
      const next = INDEX.qa.find((x) => m[x.id] === undefined);
      const roots = [
        cmd("Continue where you left off", "debug-continue", "javaInterviewBank.continue", next ? short(next.question, 34) : "all done"),
        cmd("Prepare for a job description", "target", "javaInterviewBank.prepareForJob"),
        cmd("Question of the day", "lightbulb", "javaInterviewBank.daily"),
      ];
      const topics = Object.keys(INDEX.topics).sort().filter((k) => INDEX.qa.some((x) => x.topic === k));
      for (const k of topics) {
        const items = INDEX.qa.filter((x) => x.topic === k);
        const done = items.filter((x) => m[x.id] === 1).length;
        const it = new vscode.TreeItem(INDEX.topics[k], vscode.TreeItemCollapsibleState.Collapsed);
        it.description = `${done}/${items.length}`;
        it.iconPath = new vscode.ThemeIcon(done === items.length ? "pass-filled" : "folder", done === items.length ? new vscode.ThemeColor("testing.iconPassed") : undefined);
        it.contextValue = "topic";
        it.topicKey = k;
        roots.push(it);
      }
      return roots;
    }
    if (n.topicKey) {
      return INDEX.qa
        .filter((x) => x.topic === n.topicKey)
        .map((x) => {
          const it = new vscode.TreeItem(short(x.question), vscode.TreeItemCollapsibleState.None);
          const v = m[x.id];
          it.iconPath = v === 1 ? new vscode.ThemeIcon("pass-filled", new vscode.ThemeColor("testing.iconPassed")) : v === 0 ? new vscode.ThemeIcon("debug-restart", new vscode.ThemeColor("testing.iconQueued")) : new vscode.ThemeIcon("circle-outline");
          it.description = x.level;
          it.tooltip = `${x.question}\n${x.level} · ${v === 1 ? "nailed" : v === 0 ? "to revisit" : "new"}`;
          it.command = { command: "javaInterviewBank.openQuestion", title: "Open", arguments: [x.id] };
          return it;
        });
    }
    return [];
  }
}

class ClaudeTree {
  constructor(context) {
    this.context = context;
    this._e = new vscode.EventEmitter();
    this.onDidChangeTreeData = this._e.event;
  }
  refresh() {
    this._e.fire();
  }
  getTreeItem(n) {
    return n;
  }
  async getChildren() {
    const row = (label, icon, command, description, color) => {
      const it = new vscode.TreeItem(label, vscode.TreeItemCollapsibleState.None);
      it.iconPath = new vscode.ThemeIcon(icon, color ? new vscode.ThemeColor(color) : undefined);
      if (command) it.command = { command, title: label };
      if (description) it.description = description;
      return it;
    };
    const common = [
      row("Test connection", "plug", "javaInterviewBank.testClaude"),
      row("Grade my answers, explain, mock interview", "comment-discussion", "javaInterviewBank.open", "inside the app"),
      row("Explain selected code (editor)", "sparkle", "javaInterviewBank.explainSelection"),
      row("Backend setting", "settings-gear", "javaInterviewBank.openSettings", backend() === "claudeCode" ? "Claude Code" : "API key"),
    ];
    if (backend() === "claudeCode") {
      const found = !!findClaudeBinary();
      return [
        found
          ? row("Claude Code found", "pass-filled", "javaInterviewBank.testClaude", "uses your Claude login, no API key", "testing.iconPassed")
          : row("Claude Code not found", "warning", "javaInterviewBank.openSettings", "install the Claude Code extension", "editorWarning.foreground"),
        ...common,
      ];
    }
    const hasKey = !!(await this.context.secrets.get(KEY));
    return [
      hasKey ? row("Connected", "pass-filled", "javaInterviewBank.testClaude", "API key stored securely", "testing.iconPassed") : row("Not connected", "warning", "javaInterviewBank.setApiKey", "click to add your API key", "editorWarning.foreground"),
      ...common,
      row(hasKey ? "Remove API key" : "Set API key", "key", hasKey ? "javaInterviewBank.clearApiKey" : "javaInterviewBank.setApiKey"),
    ];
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
  studyTree = new StudyTree(context);
  claudeTree = new ClaudeTree(context);
  context.subscriptions.push(
    vscode.commands.registerCommand("javaInterviewBank.open", () => openPanel(context)),
    vscode.commands.registerCommand("javaInterviewBank.prepareForJob", () => prepareForJob(context)),
    vscode.commands.registerCommand("javaInterviewBank.explainSelection", () => explainSelection(context)),
    vscode.commands.registerCommand("javaInterviewBank.setApiKey", () => setApiKey(context)),
    vscode.commands.registerCommand("javaInterviewBank.clearApiKey", async () => {
      await context.secrets.delete(KEY);
      claudeTree.refresh();
      vscode.window.showInformationMessage("Anthropic API key removed.");
    }),
    vscode.commands.registerCommand("javaInterviewBank.openQuestion", (id) => openPanel(context, { type: "init", action: "openQA", id })),
    vscode.commands.registerCommand("javaInterviewBank.continue", () => openPanel(context, { type: "init", action: "continue" })),
    vscode.commands.registerCommand("javaInterviewBank.daily", () => openPanel(context, { type: "init", action: "daily" })),
    vscode.commands.registerCommand("javaInterviewBank.finishVoice", () => endVoice(true)),
    vscode.commands.registerCommand("javaInterviewBank.testClaude", () => testClaude(context)),
    vscode.commands.registerCommand("javaInterviewBank.openSettings", () => vscode.commands.executeCommand("workbench.action.openSettings", "javaInterviewBank")),
    vscode.window.registerTreeDataProvider("javaInterviewBank.study", studyTree),
    vscode.window.registerTreeDataProvider("javaInterviewBank.claude", claudeTree),
    context.secrets.onDidChange((e) => {
      if (e.key === KEY) claudeTree.refresh();
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("javaInterviewBank")) claudeTree.refresh();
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
    vscode.window.showInformationMessage("Welcome to Java Interview Bank. Want a quick tour?", "Open walkthrough", "Open app").then((pick) => {
      if (pick === "Open walkthrough") vscode.commands.executeCommand("workbench.action.openWalkthrough", "chathurangavkd.java-interview-bank#javaInterviewBank.start", false);
      else if (pick === "Open app") openPanel(context);
    });
  }
}

function deactivate() {
  endVoice(false);
}

module.exports = { activate, deactivate, _test: { startVoice, endVoice, buildRequest, callClaude, callClaudeCode, findClaudeBinary, requestToPrompt, checkUrl, pageHtml, StudyTree, ClaudeTree, loadIndex } };

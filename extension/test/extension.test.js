"use strict";
// Runs the extension against a fake VS Code API:  node extension/test/extension.test.js
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const Module = require("module");

const ROOT = path.resolve(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));

const cmds = {}, trees = {}, posted = [], shown = [];
let recv = null, panelCount = 0, disposeCb = null;
const status = { text: "", shown: false };
class EventEmitter { constructor() { this.l = []; this.event = (f) => (this.l.push(f), { dispose() {} }); } fire() { this.l.forEach((f) => f()); } }
const vscodeMock = {
  commands: { registerCommand: (id, fn) => ((cmds[id] = fn), { dispose() {} }), executeCommand: async () => {} },
  window: {
    createWebviewPanel: (type, title, col, opts) => {
      panelCount++;
      assert.strictEqual(opts.enableScripts, true);
      return {
        webview: { html: "", postMessage: (m) => posted.push(m), onDidReceiveMessage: (fn) => (recv = fn) },
        reveal() {}, onDidDispose: (fn) => (disposeCb = fn),
      };
    },
    registerTreeDataProvider: (id, p) => ((trees[id] = p), { dispose() {} }),
    createStatusBarItem: () => ({ show() { status.shown = true; }, set text(v) { status.text = v; }, get text() { return status.text; } }),
    showInformationMessage: async (m) => { shown.push(m); return undefined; },
    showWarningMessage: async () => "I understand",
    showErrorMessage: async (m) => shown.push("ERR " + m),
    showQuickPick: async (items) => items[1],
    showInputBox: async () => "sk-ant-test",
    withProgress: async (o, f) => f(),
    activeTextEditor: undefined,
  },
  workspace: {
    getConfiguration: () => ({ get: (k) => ({ model: "claude-sonnet-5-5", showStatusBar: true, claudeBackend: global.__backend || "apiKey" })[k] }),
    onDidChangeConfiguration: () => ({ dispose() {} }),
  },
  env: { openExternal: async (u) => shown.push("OPEN " + u.s), clipboard: { writeText: async (t) => shown.push("COPY " + t), readText: async () => "clipboard jd" } },
  Uri: { parse: (s) => ({ s }) },
  ViewColumn: { Active: 1, Beside: 2 }, StatusBarAlignment: { Left: 1 }, ProgressLocation: { Notification: 15 },
  TreeItem: class { constructor(label, state) { this.label = label; this.collapsibleState = state; } },
  TreeItemCollapsibleState: { None: 0, Collapsed: 1 },
  ThemeIcon: class { constructor(id, color) { this.id = id; this.color = color; } },
  ThemeColor: class { constructor(id) { this.id = id; } },
  EventEmitter,
};
const origLoad = Module._load;
Module._load = function (req, ...a) { return req === "vscode" ? vscodeMock : origLoad.call(this, req, ...a); };
const ext = require(path.join(ROOT, "extension.js"));

const store = new Map(), secrets = new Map(), secretListeners = [];
const context = {
  extensionPath: ROOT, subscriptions: [],
  globalState: { get: (k) => store.get(k), update: async (k, v) => void store.set(k, v) },
  secrets: { get: async (k) => secrets.get(k), store: async (k, v) => void secrets.set(k, v), delete: async (k) => void secrets.delete(k), onDidChange: (f) => (secretListeners.push(f), { dispose() {} }) },
};

(async () => {
  let n = 0; const ok = (name) => console.log("  ok " + ++n + " " + name);
  store.set("javaInterviewBank.consentDummy", 1);
  ext.activate(context);

  // 1. every contributed command and view has an implementation
  for (const c of pkg.contributes.commands) assert.ok(cmds[c.command], "missing command " + c.command);
  for (const v of pkg.contributes.views.javaInterviewBank) assert.ok(trees[v.id], "missing view " + v.id);
  for (const w of pkg.contributes.walkthroughs[0].steps) assert.ok(fs.existsSync(path.join(ROOT, w.media.markdown)), "walkthrough file " + w.media.markdown);
  assert.ok(fs.existsSync(path.join(ROOT, pkg.contributes.viewsContainers.activitybar[0].icon)));
  ok("all commands, views, walkthrough files and icon exist");

  // 2. study tree
  const root = trees["javaInterviewBank.study"].getChildren();
  assert.ok(root.length >= 24, "3 shortcuts + 21 topics, got " + root.length);
  const topic = root.find((r) => r.topicKey === "01");
  const kids = trees["javaInterviewBank.study"].getChildren(topic);
  assert.ok(kids.length >= 5 && kids[0].command.command === "javaInterviewBank.openQuestion");
  assert.ok(status.text.startsWith("$(book) 0/244"), status.text);
  ok("study tree and status bar show 244 questions, 0 nailed");

  // 3. open panel: CSP injected, ready handshake restores nothing, pending init delivered
  await cmds["javaInterviewBank.openQuestion"]("19-q1");
  assert.strictEqual(panelCount, 1);
  assert.ok(/Content-Security-Policy/.test(ext._test.pageHtml(context)));
  await recv({ type: "ready", data: {} });
  assert.deepStrictEqual(posted.pop(), { type: "init", action: "openQA", id: "19-q1" });
  ok("panel opens with CSP and delivers the open-question action");

  // 4. progress saved to VS Code state, tree and status update
  await recv({ type: "save", data: { qa: { "01-q1": 1, "01-q2": 0 } } });
  assert.ok(status.text.startsWith("$(book) 1/244"), status.text);
  const kids2 = trees["javaInterviewBank.study"].getChildren(topic);
  assert.strictEqual(kids2[0].iconPath.id, "pass-filled");
  assert.strictEqual(kids2[1].iconPath.id, "debug-restart");
  ok("progress persists to globalState and updates tree and status bar");

  // 5. re-open: host restores saved progress into the webview
  disposeCb(); await cmds["javaInterviewBank.open"](); await recv({ type: "ready", data: {} });
  assert.deepStrictEqual(posted.find((m) => m.type === "restore").data, { qa: { "01-q1": 1, "01-q2": 0 } });
  ok("saved progress is restored when the panel reopens");

  // 6. links and clipboard
  await recv({ type: "open", url: "https://onecompiler.com/java" });
  await recv({ type: "open", url: "https://evil.example/x" });
  await recv({ type: "open", url: "javascript:alert(1)" });
  assert.deepStrictEqual(shown.filter((s) => String(s).startsWith("OPEN ")), ["OPEN https://onecompiler.com/java"]);
  await recv({ type: "copy", text: "select 1" });
  assert.ok(shown.includes("COPY select 1"));
  ok("only allow-listed https links open; clipboard copy works");

  // 7. Claude requests: no key -> clear error; key -> text; 401 -> friendly error without the key
  let reply = await new Promise((res) => { posted.length = 0; recv({ type: "ai", id: 1, task: "explain", payload: { question: "q", modelAnswer: "a" } }); const t = setInterval(() => { const r = posted.find((m) => m.type === "aiResult"); if (r) { clearInterval(t); res(r); } }, 5); });
  assert.strictEqual(reply.ok, false); assert.ok(/API key/.test(reply.error));
  await cmds["javaInterviewBank.setApiKey"]();
  assert.strictEqual(secrets.get("javaInterviewBank.anthropicApiKey"), "sk-ant-test");
  let seen = null;
  global.fetch = async (url, init) => { seen = { url, init, body: JSON.parse(init.body) }; return { ok: true, status: 200, json: async () => ({ content: [{ type: "text", text: "Score: 8/10" }] }) }; };
  posted.length = 0; recv({ type: "ai", id: 2, task: "grade", payload: { question: "q", modelAnswer: "a", userAnswer: "mine" } });
  await new Promise((r) => setTimeout(r, 50));
  const good = posted.find((m) => m.type === "aiResult" && m.id === 2);
  assert.deepStrictEqual([good.ok, good.text], [true, "Score: 8/10"]);
  assert.strictEqual(seen.url, "https://api.anthropic.com/v1/messages");
  assert.strictEqual(seen.init.headers["x-api-key"], "sk-ant-test");
  assert.strictEqual(seen.body.model, "claude-sonnet-5-5");
  assert.ok(/mine/.test(seen.body.messages[0].content));
  global.fetch = async () => ({ ok: false, status: 401, json: async () => ({ error: { message: "invalid x-api-key sk-ant-test" } }) });
  posted.length = 0; recv({ type: "ai", id: 3, task: "explain", payload: { question: "q", modelAnswer: "a" } });
  await new Promise((r) => setTimeout(r, 50));
  const bad = posted.find((m) => m.id === 3);
  assert.strictEqual(bad.ok, false); assert.ok(!/sk-ant/.test(bad.error), "error must not leak the key");
  ok("Claude calls: missing key, success, and 401 without leaking the key");

  // 8. every task builds a valid request; mock interview always starts with a user turn
  for (const task of ["grade", "explain", "ask", "jdPlan", "jdGaps", "mock", "explainSelection", "review"]) {
    const r = ext._test.buildRequest(task, { question: "q", modelAnswer: "a", userAnswer: "u", followUp: "f", jd: "Java job", skills: [{ label: "Java", priority: "Must", gap: true }], history: [{ role: "assistant", content: "Q1?" }, { role: "user", content: "A1" }], text: "code", days: 5, items: [{ topic: "Java", level: "Mid", question: "q", answer: "a", score: 6, feedback: "f" }], topics: [{ topic: "Java", graded: 1, avg: 6, nailed: 0, attempted: 1 }], avg: 6, total: 244, nailed: 0, revisit: 1 });
    assert.ok(r.system && r.messages.length && r.maxTokens > 0, task);
    assert.strictEqual(r.messages[0].role, "user", task);
  }
  assert.throws(() => ext._test.buildRequest("nope", {}));
  ok("all Claude tasks build valid requests");

  // 9. Claude tree reflects the key; removing it refreshes
  let children = await trees["javaInterviewBank.claude"].getChildren();
  assert.strictEqual(children[0].label, "Connected");
  await cmds["javaInterviewBank.clearApiKey"]();
  children = await trees["javaInterviewBank.claude"].getChildren();
  assert.strictEqual(children[0].label, "Not connected");
  ok("Claude tree shows connection state");

  // 10. Claude Code backend (default): flags, prompt via stdin, errors, no API key needed
  const { EventEmitter } = require("events");
  const fake = (code, out, err) => (bin, args) => { const c = new EventEmitter(); c.stdout = new EventEmitter(); c.stderr = new EventEmitter(); let got = ""; c.stdin = { end: (t) => { got = t; setImmediate(() => { c.stdout.emit("data", out); c.stderr.emit("data", err || ""); c.emit("close", code); }); } }; c.args = args; c.got = () => got; fake.last = c; return c; };
  const req = ext._test.buildRequest("grade", { question: "Q?", modelAnswer: "A", userAnswer: "mine" });
  assert.strictEqual(await ext._test.callClaudeCode("claude", req, fake(0, " Score 9/10 \n")), "Score 9/10");
  assert.ok(fake.last.args.includes("-p") && fake.last.args.includes("--tools") && fake.last.args[fake.last.args.indexOf("--tools") + 1] === "", "tools must be disabled");
  assert.ok(/mine/.test(fake.last.got()));
  await assert.rejects(ext._test.callClaudeCode("claude", req, fake(1, "", "Not logged in")), /not signed in/);
  await assert.rejects(ext._test.callClaudeCode("claude", req, fake(1, "", "boom")), /Claude Code failed: boom/);
  assert.ok(/Candidate:/.test(ext._test.requestToPrompt({ messages: [{ role: "user", content: "a" }, { role: "assistant", content: "b" }] })));
  const bin = ext._test.findClaudeBinary();
  if (bin) {
    const live = await ext._test.callClaudeCode(bin, { system: "Reply with the single word OK.", messages: [{ role: "user", content: "ping" }] });
    assert.ok(/ok/i.test(live), "live Claude Code call: " + live);
    ok("Claude Code backend works end to end with " + bin.split("/").slice(-4, -3)[0]);
  } else ok("Claude Code backend (CLI not installed here, live call skipped)");
  global.__backend = "claudeCode";
  children = await trees["javaInterviewBank.claude"].getChildren();
  assert.ok(/Claude Code/.test(children[0].label));
  global.__backend = undefined;

  // 11. voice: opens an editor beside, mirrors its text live, finishes cleanly (no browser, no server)
  {
    const changeCbs = [], closeCbs = []; const execs = [];
    let text = "";
    const doc = { getText: () => text, positionAt: () => ({}) };
    vscodeMock.workspace.openTextDocument = async (o) => ((text = o.content), doc);
    vscodeMock.workspace.onDidChangeTextDocument = (f) => (changeCbs.push(f), { dispose() { changeCbs.length = 0; } });
    vscodeMock.workspace.onDidCloseTextDocument = (f) => (closeCbs.push(f), { dispose() { closeCbs.length = 0; } });
    vscodeMock.window.showTextDocument = async () => ({});
    vscodeMock.window.createStatusBarItem = () => ({ show() {}, dispose() {}, set text(v) {}, get text() { return ""; } });
    vscodeMock.commands.executeCommand = async (c) => { execs.push(c); };
    vscodeMock.extensions = { getExtension: (id) => (id === "ms-vscode.vscode-speech" ? {} : undefined) };
    posted.length = 0;
    await recv({ type: "voiceStart", base: "I think" });
    assert.ok(execs.includes("workbench.action.editorDictation.start"), "dictation started");
    assert.ok(execs.includes("setContext"));
    assert.ok(posted.some((m) => m.type === "voiceOpened" && m.dictating === true));
    text = "I think a hash map stores pairs"; changeCbs.forEach((f) => f({ document: doc }));
    assert.deepStrictEqual(posted.filter((m) => m.type === "voiceText").pop(), { type: "voiceText", text, done: false });
    await cmds["javaInterviewBank.finishVoice"]();
    assert.ok(posted.some((m) => m.type === "voiceText" && m.done === true && m.text === text));
    assert.ok(execs.includes("workbench.action.revertAndCloseActiveEditor"), "closes without a save prompt");
    ok("voice: answer editor opens beside, dictation starts, text mirrors live, finish closes it");
  }

  console.log("\nALL " + n + " CHECKS PASSED");
})().catch((e) => { console.error("FAIL:", e); process.exit(1); });

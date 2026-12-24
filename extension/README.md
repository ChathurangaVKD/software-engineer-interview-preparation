# Interview and Exam Prep: Java, Spring, AWS

Prepare for software engineering interviews, and for the AWS Certified Security - Specialty (SCS-C03) exam, inside VS Code.

- **Certification path**: a separate path for SCS-C03, from the big picture to each domain, with study notes in the official outline order and original practice questions. Open it from the Home page or the menu.

- **Interview Q&A**: short, A-to-Z ordered questions. Think, reveal a hint, then read an organised model answer. Rate yourself Nailed or Revisit.
- **Highlights**: select text in any model answer to highlight it in three colours. They are saved and listed in My answers.
- **Coding challenges**: 13 Java and 13 SQL problems with a built-in code editor and a **Run** button. Java runs on your JDK (11+), SQL on an in-memory SQLite database, and the output is checked against the expected result.
- **Job prep path**: paste a job description. The extension finds the skills it asks for, shows your gaps and builds a day-by-day plan from the question bank.
- **MCQ practice**: 1,200+ questions in Learn and Mock interview modes.
- **Your answers, tracked**: speak or type your answer, get a score, and see all answers, scores by topic and a Claude skill review in **My answers**.
- **Claude coach (optional)**: grade your own answer, ask for a different explanation, ask follow-ups, or run a mock interview.

Open it from the activity bar (book icon) or run **Interview and Exam Prep: Open**.

## Claude and privacy

The Claude coach runs through the **Claude Code extension** (`anthropic.claude-code`) that you already use, so there is no API key to paste. Sign in to Claude Code once, then run **Interview and Exam Prep: Test Claude Connection**.

- Text is sent only when you click a Claude button, after a one-time consent.
- Claude runs in print mode with all tools disabled, so it can only reply with text.
- Prefer the API? Set `javaInterviewBank.claudeBackend` to `apiKey` and run **Set Anthropic API Key**. The key is kept in VS Code SecretStorage and never logged.
- Voice answers on macOS: the microphone button uses Apple's speech recognition through a small helper app that the extension builds once on your Mac. macOS asks for Microphone and Speech Recognition permission for it. Apple recognises on-device when the Mac supports it. This extension never stores audio. On other systems the button uses VS Code dictation.
- Read aloud: Claude's reviews and answers are shown as text and can be spoken with the system voice (🔊 Listen / ⏹ Stop reading, plus an option to read new reviews automatically). Choose the voice and speed in settings (`speechVoice`, `speechRate`).
- Live conversation (macOS): press 🗣 Live conversation on an interview question for a hands-free voice call. Claude asks, you talk, it replies aloud when you pause, and you can keep going back and forth. End the call for a spoken verdict and a saved score. Calls are saved under My answers, My conversations.
- Gap tracker: the points you miss in graded answers and live conversations are tracked until you answer two check questions on each correctly. New questions are gated while 3 or more gaps are open (you can skip for 30 minutes).
- Voice only and automatic grading (macOS): you answer by talking, Claude grades each answer during the call, and every attempt feeds a confidence level per question (New, Shaky, Building, Confident, Mastered). Smart practice picks what to work on next.
- Progress dashboard: overall readiness, confidence breakdown, per-topic completion, gap closure and recent activity. New topics: AWS for Backend Engineers and AI and LLM Engineering.
- Study guides: every topic has a guide (what it covers, study order, key facts, key answers, and an optional Claude explanation per section) to read before the interview questions.
- Navigation: a top bar to jump between Home, Study guides, Practice, Progress, Gaps, My answers, Job prep and Browse, plus back and forward buttons (Alt+Left and Alt+Right).
- Nothing else leaves your machine. Progress is stored locally. Only onecompiler.com and sqliteonline.com can be opened from Run online.

## Settings

- `javaInterviewBank.claudeBackend`: `claudeCode` (default) or `apiKey`.
- `javaInterviewBank.claudePath`: optional path to the `claude` executable.
- `javaInterviewBank.model`: model id, only for the `apiKey` backend.
- `javaInterviewBank.showStatusBar`: show progress in the status bar.

## Source

https://github.com/ChathurangaVKD/software-engineering-interview-and-exam-prep (MIT)

Icons are VS Code Codicons by Microsoft, licensed CC BY 4.0 (https://github.com/microsoft/vscode-codicons).

# Java Interview Bank

Prepare for Java and backend interviews inside VS Code.

- **Interview Q&A**: short, A-to-Z ordered questions. Think, reveal a hint, then read an organised model answer. Rate yourself Nailed or Revisit.
- **Highlights**: select text in any model answer to highlight it in three colours. They are saved and listed in My answers.
- **Coding challenges**: 13 Java and 13 SQL problems with solution, real captured output and a Run online button.
- **Job prep path**: paste a job description. The extension finds the skills it asks for, shows your gaps and builds a day-by-day plan from the question bank.
- **MCQ practice**: 1,200+ questions in Learn and Mock interview modes.
- **Your answers, tracked**: speak or type your answer, get a score, and see all answers, scores by topic and a Claude skill review in **My answers**.
- **Claude coach (optional)**: grade your own answer, ask for a different explanation, ask follow-ups, or run a mock interview.

Open it from the activity bar (book icon) or run **Java Interview Bank: Open**.

## Claude and privacy

The Claude coach runs through the **Claude Code extension** (`anthropic.claude-code`) that you already use, so there is no API key to paste. Sign in to Claude Code once, then run **Java Interview Bank: Test Claude Connection**.

- Text is sent only when you click a Claude button, after a one-time consent.
- Claude runs in print mode with all tools disabled, so it can only reply with text.
- Prefer the API? Set `javaInterviewBank.claudeBackend` to `apiKey` and run **Set Anthropic API Key**. The key is kept in VS Code SecretStorage and never logged.
- Voice answers: Speak opens an editor beside the app and uses VS Code's own dictation (the VS Code Speech extension, installed only if you agree). This extension never handles audio.
- Nothing else leaves your machine. Progress is stored locally. Only onecompiler.com and sqliteonline.com can be opened from Run online.

## Settings

- `javaInterviewBank.claudeBackend`: `claudeCode` (default) or `apiKey`.
- `javaInterviewBank.claudePath`: optional path to the `claude` executable.
- `javaInterviewBank.model`: model id, only for the `apiKey` backend.
- `javaInterviewBank.showStatusBar`: show progress in the status bar.

## Source

https://github.com/ChathurangaVKD/software-engineer-interview-preparation (MIT)

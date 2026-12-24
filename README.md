# Software Engineering Interview and Exam Prep (VS Code extension)

![License](https://img.shields.io/badge/license-MIT-green)
[![CI](https://github.com/ChathurangaVKD/software-engineering-interview-and-exam-prep/actions/workflows/ci.yml/badge.svg)](https://github.com/ChathurangaVKD/software-engineering-interview-and-exam-prep/actions/workflows/ci.yml)

Prepare for software engineering interviews, and for the AWS Certified Security - Specialty exam, inside VS Code. It is a VS Code extension only; there is no website. The extension itself is called **Interview and Exam Prep** in the Extensions list.

## Screenshots

### Home
Your streak, readiness, the next best step, and a separate card for the certification path.

![Home](docs/screenshots/home.png)

### Study guides
Read a topic before you practise its questions.

![Study guides](docs/screenshots/study-guides.png)

### Practice with model answers
Think, reveal a hint, then read the model answer and rate yourself.

![Practice with a model answer](docs/screenshots/practice-answer.png)

### Certification path
The AWS Security Specialty exam in study order: the big picture first, then the six domains by weight, then a mock exam.

![Certification path](docs/screenshots/certification-path.png)

### Notes in the official exam outline order
Domain, then task, then each of the 70 skills, with what to know, key points, a watch-out and a quick check.

![AWS exam outline](docs/screenshots/aws-exam-outline.png)

### Diagrams
Lessons use Mermaid diagrams, drawn offline inside the extension.

![Mermaid diagram in a lesson](docs/screenshots/mermaid-diagram.png)

### Progress
Readiness by topic and your trend over time.

![Progress](docs/screenshots/progress.png)

## Two things in one extension

**1. Interview prep** for Java and backend roles: 18 topics from Java core to system design, AWS and AI.

- **279 interview Q&A** in A-to-Z course order. Think, reveal a hint, then read a detailed model answer: short answer, how it works, example, common mistakes, a 60-second spoken answer and follow-ups with answers. Rate yourself Nailed or Revisit.
- **26 coding challenges** (13 Java, 13 SQL) with a built-in code editor and a **Run** button. Java runs on your JDK (11+), SQL on an in-memory SQLite database, and the output is checked against the expected result.
- **Job prep path**: paste a job description and get matched skills, your gaps and a day-by-day plan built from the bank.
- **Your answers, tracked**: speak or type your answer and get a detailed Claude grade (score, what was covered, what is missing, what is wrong, an improved answer, a likely follow-up). **My answers** shows scores by topic, your trend and a Claude skill review.
- **Highlights**: select text almost anywhere to highlight it in three colours. Saved and listed in My answers.
- **Claude coach (optional)**: grade, explain differently, ask follow-ups, mock interview. It uses the Claude Code extension's login, so there is no API key to paste.
- **MCQs** in Learn and Mock interview modes, a progress dashboard, gap tracker and Smart practice.
- Pages use the full window width, and any answer can include a ```` ```mermaid ```` diagram.

**2. Exam course: AWS Certified Security - Specialty (SCS-C03)**, kept separate from the interview topics.

- A **big-picture overview** first: what the exam is, how it is scored, the six domains, the 16 sections, a service map and how to study.
- A **section lesson** for each of the 16 exam sections, in one shape: the idea in plain words, how it fits together (as a Mermaid diagram), a tiny example, key points, traps and a self-check.
- A **Certification path** screen and a Home card that keep the exam separate from interview prep and show your progress through it.
- **Study notes in the official outline order**: domain, then task, then each of the 70 skills, with what to know, key points, a watch-out and a quick check.
- **Question bank**: key facts and edge cases for each domain, and **363 original questions**, 44 of them edge cases and traps. Every one of the 70 skills in the official exam guide has at least 3 questions.
- A companion repository has the same material as plain files plus a skill-by-skill coverage map: [AWS-Certified-Security-Specialty-SCS-C03](https://github.com/ChathurangaVKD/AWS-Certified-Security-Specialty-SCS-C03).
- The questions are original, not real exam items. Not affiliated with or endorsed by AWS.

## Install

1. Download `java-interview-bank-<version>.vsix` from the [latest release](https://github.com/ChathurangaVKD/software-engineering-interview-and-exam-prep/releases/latest).
2. In VS Code open the Command Palette and run **Extensions: Install from VSIX…**, then pick the file. Or run `code --install-extension java-interview-bank-<version>.vsix`.
3. Click the book icon in the activity bar, or run **Interview and Exam Prep: Open**.

For Claude features, install the [Claude Code extension](https://marketplace.visualstudio.com/items?itemName=anthropic.claude-code) and sign in, then run **Interview and Exam Prep: Test Claude Connection**.

To speak your answers, press 🎤 under a question. VS Code's free "VS Code Speech" extension is offered for install the first time.

### Build from source

```bash
python3 tools/build.py          # validate data and regenerate extension/media
node extension/test/extension.test.js
python3 tools/package_vsix.py   # writes dist/java-interview-bank-<version>.vsix
```

> Status: early release (0.x). The logic is covered by tests against a mocked `vscode` API, and the webview was checked in headless Chrome. Voice dictation has not been verified on every platform. Please [open an issue](https://github.com/ChathurangaVKD/software-engineering-interview-and-exam-prep/issues) if something breaks.

## Claude and privacy

- The coach uses the Claude Code extension's CLI and your existing login. No API key is needed. An `apiKey` backend is available in settings.
- Question and answer text is sent only when you click a Claude button, after a one-time consent. Claude runs with all tools disabled.
- Progress is stored locally in VS Code. Only onecompiler.com and sqliteonline.com can be opened from Run online.

## Repository layout

| Path | What |
|---|---|
| `data/NN-*.txt` | MCQ source, one file per topic |
| `data-qa/NN-*.txt` | Interview Q&A source (topics 19-23 are Q&A only; 24-30 are the SCS-C03 course) |
| `tools/build.py` | Validates data, writes `extension/media/index.html` and `qa-index.json` |
| `tools/webview-template.html` | The single-file app shown in the webview |
| `tools/package_vsix.py` | Builds the `.vsix` with no npm tooling |
| `extension/` | Extension manifest, host code, tests, walkthrough |

Test: `node extension/test/extension.test.js` (no dependencies).

## Known limitations

- Version-specific facts (Java 21+, Spring Boot 3, Kafka 4) will age. Check release notes.
- In many MCQs the correct option is the longest one.

## License and originality

MIT. All content is original and written for learning, not taken from any employer's interview. Keep contributions original too.

See [CONTRIBUTING.md](CONTRIBUTING.md).

Icons are VS Code Codicons by Microsoft, licensed CC BY 4.0 (https://github.com/microsoft/vscode-codicons).


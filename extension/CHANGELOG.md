# Changelog

## 0.2.4
- Highlight model answers: select any text in an answer and pick yellow, green or pink. Highlights are saved, come back whenever you reopen the question, and can be removed by clicking them. **My answers** has a new "My highlights" list across all questions.

## 0.2.3
- Every model answer (218 of the 244; the 26 coding challenges already had full solutions) was rewritten in a richer, consistent shape: Short answer, How it works (cause and effect), Example, Common mistakes, a 60-second spoken answer, and follow-ups with their answers. Median answer length went from about 450 to about 3,700 characters. Some answers that had a stray section from an earlier split were corrected.
- Fix: bold text next to code containing `*` (such as `KEYS *`) rendered with raw asterisks.
- Speak your answer now stays inside VS Code: it opens a small editor beside the app and starts VS Code's own dictation there (Microsoft's free "VS Code Speech" extension, offered for install on first use). Your words appear in the answer box live. Press the check button in that editor when done. No browser tab and no local server.

## 0.2.2
- Much more detailed grading: score, speech-to-text corrections, Covered well, Missing (with why each point matters), Incorrect or unclear, an improved 60-second answer and a likely follow-up with its answer.
- Answers can show quote blocks and any heading level.

## 0.2.1
- Fix: the microphone is blocked inside VS Code webviews.

## 0.2.0
- Your answers are saved with Claude's score and feedback, and reappear when you reopen a question.
- New "My answers" screen: average score and trend, scores by topic, every answer you gave, and a one-click Claude skill review (level, strengths, weak topics with evidence, study plan, new practice questions).
- Speak your answers: a microphone button turns speech into the answer box (also in the mock interview). If your VS Code window blocks the microphone, use system dictation (macOS: Fn twice, Windows: Win+H).

## 0.1.1
- Fix: "Show full answer" and the answer section did nothing (a script error when the answer was revealed).
- The Claude coach now uses the Claude Code extension's CLI and your Claude login by default. No API key needed. The API-key backend is still available in settings.

## 0.1.0
- First release as a VS Code extension.
- 1,203 multiple-choice questions and 244 interview Q&A (hint, then a model answer) over 21 topics.
- Java and SQL coding challenges with a "Run online" button.
- Job-description prep path: paste a job ad, get matched skills, gaps and a day-by-day plan.
- Optional Claude coach (grade, explain, follow-up, mock interview) using your own Anthropic API key.

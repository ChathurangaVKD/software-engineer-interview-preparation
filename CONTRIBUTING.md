# Contributing

Thanks for helping other engineers learn. Every question lives in a plain text file under `data/`, one file per topic.

## Add or fix a question

```
# Subtopic name
Q: The question text. Use `backticks` for code.
= The correct option
- A plausible wrong option
- A plausible wrong option
- A plausible wrong option
? One or two sentences on why the answer is right.
```

Rules:

- The **first** option you write is not special: the build shuffles options, so list the correct one first for convenience.
- Use more than one `=` line for "choose N" questions.
- Make wrong options **plausible and similar in length** to the right one. Reviewers will ask you to lengthen short distractors.
- One clear correct answer. Avoid "all of the above" and trick wording.
- Explain *why*, so the question teaches even when answered wrong.
- Write original questions. Do not copy from employers, paid courses or real interview banks.

## Build and check

```bash
python3 tools/build.py
```

This validates every file (incomplete questions, duplicate text, duplicate options), regenerates `extension/media/index.html` and `qa-index.json`, and prints counts per topic. Commit the regenerated files. CI fails if they are out of date. Then run `node extension/test/extension.test.js`.

## Add an interview Q&A

Files live in `data-qa/NN-*.txt`. Entries are separated by a line containing only `---`.

```
Q: How does a request flow through Spring MVC?
L: Mid
H: One-line hint that nudges without giving the answer away.
R: java
A:
## Heading
- Markdown-lite body: headings, bullets, numbered lists, tables, fenced code.
F: A likely follow-up question
```

- `L:` is Junior, Mid or Senior. `R:` (java or sql) is optional and adds a Run online button.
- Keep questions short and one idea each. Minimum body length is 70 characters.
- Topics 19-21 (job skills, Java coding, SQL coding) are Q&A only. For code answers, compile and run the example and paste the real output.

## Report a mistake

Open an issue with the question text and what is wrong. Wrong answers are the most valuable bug reports.

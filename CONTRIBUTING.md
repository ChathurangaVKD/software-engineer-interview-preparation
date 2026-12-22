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

This validates every file (incomplete questions, duplicate text, duplicate options), regenerates `docs/questions.json` and `docs/index.html`, and prints counts per topic. Commit the regenerated files. CI fails if they are out of date.

## Report a mistake

Open an issue with the question text and what is wrong. Wrong answers are the most valuable bug reports.

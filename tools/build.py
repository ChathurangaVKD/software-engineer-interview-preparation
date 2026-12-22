#!/usr/bin/env python3
"""Build the question bank.

Reads data/*.txt (one file per topic), validates them, and writes
  - docs/questions.json  (all questions, options shuffled deterministically)
  - docs/index.html      (single-file web app with every question inlined)

Source format (blank line between questions):

  # Subtopic name            <- optional, applies to the questions below it
  Q: Question text
  = Correct option           <- first '=' line; repeat '=' for multiple-answer questions
  - Wrong option
  - Wrong option
  - Wrong option
  ? One or two sentences explaining why

Run: python3 tools/build.py
"""
import json
import random
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOPICS = {  # file prefix -> (title, area)
    "01": "Java Core",
    "02": "Collections and Generics",
    "03": "Concurrency",
    "04": "JVM and Memory",
    "05": "Modern Java (8 to 21)",
    "06": "Spring Core",
    "07": "Spring Boot",
    "08": "Spring Data and JPA",
    "09": "Spring Security and REST",
    "10": "Microservices and Messaging",
    "11": "SQL and Relational Databases",
    "12": "NoSQL and Caching",
    "13": "System Design",
    "14": "Design Patterns and SOLID",
    "15": "Data Structures and Algorithms",
    "16": "Testing",
    "17": "DevOps, Cloud and Git",
    "18": "Networking, OS and Web Basics",
}


def parse(path, topic_id):
    questions, sub, cur, errors = [], "General", None, []

    def flush():
        nonlocal cur
        if cur is None:
            return
        where = f"{path.name} #{len(questions) + 1}"
        if not cur["q"] or not cur["right"] or len(cur["wrong"]) < 1 or not cur["why"]:
            errors.append(f"{where}: incomplete question {cur['q'][:50]!r}")
        else:
            questions.append(cur)
        cur = None

    for n, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.rstrip()
        if not line:
            flush()
        elif line.startswith("# "):
            flush()
            sub = line[2:].strip()
        elif line.startswith("Q: "):
            flush()
            cur = {"q": line[3:].strip(), "right": [], "wrong": [], "why": "", "sub": sub}
        elif cur is None:
            errors.append(f"{path.name}:{n}: text outside a question: {line[:40]!r}")
        elif line.startswith("= "):
            cur["right"].append(line[2:].strip())
        elif line.startswith("- "):
            cur["wrong"].append(line[2:].strip())
        elif line.startswith("? "):
            cur["why"] = line[2:].strip()
        else:
            errors.append(f"{path.name}:{n}: unrecognised line: {line[:40]!r}")
    flush()
    return questions, errors


def main():
    all_q, errors, seen_text = [], [], set()
    for prefix, title in TOPICS.items():
        files = sorted((ROOT / "data").glob(f"{prefix}-*.txt"))
        if not files:
            errors.append(f"no data file for topic {prefix} ({title})")
            continue
        qs, errs = parse(files[0], prefix)
        errors += errs
        for i, q in enumerate(qs, 1):
            qid = f"{prefix}-{i:03d}"
            key = re.sub(r"\W+", " ", q["q"].lower()).strip()
            if key in seen_text:
                errors.append(f"{qid}: duplicate question text")
            seen_text.add(key)
            options = [(t, True) for t in q["right"]] + [(t, False) for t in q["wrong"]]
            if len({t.lower() for t, _ in options}) != len(options):
                errors.append(f"{qid}: duplicate options")
            random.Random(qid).shuffle(options)
            all_q.append({
                "id": qid, "topic": prefix, "sub": q["sub"], "question": q["q"],
                "options": [t for t, _ in options],
                "answer": [i for i, (_, ok) in enumerate(options) if ok],
                "why": q["why"],
            })
    if errors:
        print("\n".join(errors))
        sys.exit(1)
    payload = {"topics": TOPICS, "questions": all_q}
    (ROOT / "docs").mkdir(exist_ok=True)
    (ROOT / "docs/questions.json").write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    tpl = (ROOT / "tools/web-template.html").read_text(encoding="utf-8")
    data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    (ROOT / "docs/index.html").write_text(tpl.replace("/*DATA*/", data), encoding="utf-8")
    counts = {}
    for q in all_q:
        counts[q["topic"]] = counts.get(q["topic"], 0) + 1
    for k, v in counts.items():
        print(f"{k} {TOPICS[k]:<34}{v:>4}")
    print(f"TOTAL {len(all_q)} questions")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Build the question bank.

Reads data/*.txt (MCQs) and data-qa/*.txt (interview Q&A), validates them, and writes
  - extension/media/qa-index.json (id, topic, level, question: used by the sidebar tree)
  - extension/media/index.html  (the single-file view shown inside the VS Code extension,
                                 with every question inlined; MCQ options are shuffled
                                 deterministically per question id)

Source format (blank line between questions):

  # Subtopic name            <- optional, applies to the questions below it
  Q: Question text
  = Correct option           <- first '=' line; repeat '=' for multiple-answer questions
  - Wrong option
  - Wrong option
  - Wrong option
  ? One or two sentences explaining why

Interview Q&A lives in data-qa/*.txt (see parse_qa for the format).

Run: python3 tools/build.py
"""
import json
from collections import Counter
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
COURSE_SCS = {  # a separate course: AWS Certified Security - Specialty (SCS-C03); one topic per exam domain
    "24": "SCS-C03 Domain 1: Detection",
    "25": "SCS-C03 Domain 2: Incident Response",
    "26": "SCS-C03 Domain 3: Infrastructure Security",
    "27": "SCS-C03 Domain 4: Identity and Access Management",
    "28": "SCS-C03 Domain 5: Data Protection",
    "29": "SCS-C03 Domain 6: Governance and Foundations",
}
TOPICS.update(COURSE_SCS)
QA_ONLY = {  # topics that only have interview Q&A (data-qa/), no MCQs
    "19": "Job Skills: Tools and Platforms",
    "20": "Java Coding Challenges",
    "21": "SQL Coding Challenges",
    "22": "AWS for Backend Engineers",
    "23": "AI and LLM Engineering",
    "30": "SCS-C03 Start here: the big picture",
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


def parse_qa(path, prefix):
    """data-qa/*.txt: entries split by a line '---'. Fields: Q:, L: (level), H: (hint), R: (java or sql, adds a Run online button), A: (body follows), F: (follow-up)."""
    out, errors = [], []
    text = path.read_text(encoding="utf-8")
    for n, chunk in enumerate([c for c in re.split(r"(?m)^---\s*$", text) if c.strip()], 1):
        where = f"{path.name} #{n}"
        e = {"q": "", "level": "Mid", "hint": "", "run": "", "body": [], "follow": []}
        in_body, fence = False, False
        for line in chunk.strip("\n").splitlines():
            if line.startswith("```"):
                fence = not fence
            if in_body:
                if not fence and line.startswith("F: "):
                    e["follow"].append(line[3:].strip())
                else:
                    e["body"].append(line)
            elif line.startswith("Q: "):
                e["q"] = line[3:].strip()
            elif line.startswith("L: "):
                e["level"] = line[3:].strip()
            elif line.startswith("H: "):
                e["hint"] = line[3:].strip()
            elif line.startswith("R: "):
                e["run"] = line[3:].strip()
            elif line.strip() == "A:":
                in_body = True
            elif line.strip():
                errors.append(f"{where}: unrecognised line before A: {line[:40]!r}")
        body = "\n".join(e["body"]).strip()
        if e["level"] not in ("Junior", "Mid", "Senior"):
            errors.append(f"{where}: level must be Junior, Mid or Senior")
        if not e["q"] or not e["hint"] or len(body) < 70:
            errors.append(f"{where}: needs Q:, H: and a body of at least 70 characters ({e['q'][:40]!r})")
        if fence:
            errors.append(f"{where}: unclosed code fence")
        out.append({"id": f"{prefix}-q{n}", "topic": prefix, "level": e["level"], "question": e["q"],
                    "hint": e["hint"], "answer": body, "follow": e["follow"], "run": e["run"]})
    return out, errors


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
    qa = []
    for prefix in list(TOPICS) + list(QA_ONLY):
        for f in sorted((ROOT / "data-qa").glob(f"{prefix}-*.txt")):
            items, errs = parse_qa(f, prefix)
            qa += items
            errors += errs
    if errors:
        print("\n".join(errors))
        sys.exit(1)
    payload = {"topics": {**TOPICS, **QA_ONLY}, "questions": all_q, "qa": qa}
    media = ROOT / "extension" / "media"
    media.mkdir(parents=True, exist_ok=True)
    tpl = (ROOT / "tools/webview-template.html").read_text(encoding="utf-8")
    data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    (media / "index.html").write_text(tpl.replace("/*DATA*/", data), encoding="utf-8")
    index = {"topics": payload["topics"], "qa": [{"id": x["id"], "topic": x["topic"], "level": x["level"], "question": x["question"]} for x in qa]}
    (media / "qa-index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    counts = {}
    for q in all_q:
        counts[q["topic"]] = counts.get(q["topic"], 0) + 1
    for k, v in counts.items():
        print(f"{k} {TOPICS[k]:<34}{v:>4}")
    for k, v in sorted(Counter(x["topic"] for x in qa).items()):
        print(f"  Q&A {k} {({**TOPICS, **QA_ONLY})[k]:<34}{v:>4}")
    print(f"TOTAL {len(all_q)} questions, {len(qa)} interview Q&A")


if __name__ == "__main__":
    main()

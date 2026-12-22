# ☕ Java Interview Question Bank

![Questions](https://img.shields.io/badge/questions-1200%2B-orange)
![Topics](https://img.shields.io/badge/topics-18-blue)
![License](https://img.shields.io/badge/license-MIT-green)
[![CI](https://github.com/ChathurangaVKD/java-interview-question-bank/actions/workflows/ci.yml/badge.svg)](https://github.com/ChathurangaVKD/java-interview-question-bank/actions/workflows/ci.yml)

**1,200+ original multiple-choice questions for Java software engineers**, covering Java, Spring Boot, databases, system design and the engineering basics interviews ask about. Every answer has an explanation, so it works for learning as well as for testing yourself.

### 👉 [Open the web app](https://chathurangavkd.github.io/java-interview-question-bank/)

Free, no sign-up, works offline, and your progress stays in your own browser.

## Two ways to use it

| Mode | For | What happens |
|---|---|---|
| 📖 **Learn** | Studying a topic from scratch or revising | Answer one question, then read why. Bookmark ⭐ the ones you want to revisit |
| 🎯 **Mock interview** | Practising under pressure | Timed (1 minute per question), no hints, then a score by topic and a review of everything you missed |

Also in the app:

- **Full-width dashboard** with a topic sidebar, progress per topic, a daily goal and a day streak
- **Question navigator** to jump between questions, flag ⚑ ones for review and see right/wrong at a glance
- **Keyboard first**: `A`-`D` to answer, `Enter` to check or continue, `←` `→` to move, `S` to bookmark, `R` to flag, `Esc` to leave
- **Retry missed**, **new questions only**, **bookmarks**, and **search** across every question and explanation
- Light, dark or automatic theme, mobile-friendly layout, reduced-motion support, and a results screen with a score ring and a by-topic breakdown

## Topics

| # | Topic | Questions |
|---|---|---|
| 01 | Java Core | 73 |
| 02 | Collections and Generics | 73 |
| 03 | Concurrency | 76 |
| 04 | JVM and Memory | 65 |
| 05 | Modern Java (8 to 21) | 68 |
| 06 | Spring Core | 62 |
| 07 | Spring Boot | 66 |
| 08 | Spring Data and JPA | 65 |
| 09 | Spring Security and REST | 69 |
| 10 | Microservices and Messaging | 73 |
| 11 | SQL and Relational Databases | 74 |
| 12 | NoSQL and Caching | 55 |
| 13 | System Design | 69 |
| 14 | Design Patterns and SOLID | 63 |
| 15 | Data Structures and Algorithms | 62 |
| 16 | Testing | 59 |
| 17 | DevOps, Cloud and Git | 67 |
| 18 | Networking, OS and Web Basics | 64 |

## Suggested paths

**Learning Java and Spring from the beginning**
1. Java Core → Collections → Modern Java, in Learn mode, 20 questions at a time
2. Spring Core → Spring Boot → Spring Data and JPA
3. SQL, then Concurrency and JVM once the basics feel easy

**Interview in two weeks**
- Days 1-4: Java Core, Collections, Concurrency, JVM (Learn mode)
- Days 5-8: Spring Core, Boot, JPA, Security
- Days 9-11: SQL, NoSQL and Caching, Microservices, System Design
- Days 12-13: a Mock interview of 50 across all topics, then retry your misses
- Day 14: light review of bookmarks, then rest

**Senior or backend-lead roles**: spend extra time on Concurrency, JVM, Microservices, System Design and Design Patterns, and say each answer out loud as if explaining to an interviewer.

## Run it locally

```bash
git clone https://github.com/ChathurangaVKD/java-interview-question-bank.git
cd java-interview-question-bank
open docs/index.html        # macOS; on Linux use xdg-open
```

The page is a single self-contained file. To regenerate it after editing questions: `python3 tools/build.py` (Python 3, no packages).

## Contributing

Questions are plain text in [data/](data/), so fixing a mistake or adding a question is a small pull request. See [CONTRIBUTING.md](CONTRIBUTING.md) for the format. Wrong or ambiguous answers are the most useful reports.

## Known limitations

- In many questions the correct option is the longest one, which a test-wise reader can exploit. Lengthening the distractors is the most valuable contribution you can make; the build does not yet enforce it.
- Version-specific facts (Java 21, Spring Boot 3, Kafka 4) reflect late 2026 and will age. Check release notes before relying on a detail.
- Single-answer questions dominate; there are few multi-select questions.

## License and originality

MIT. The questions are original and were written for learning. They are not taken from any employer's or company's interview. Please keep contributions original too.

# Changelog

## 0.17.3
- The compact text layouts in the SCS-C03 lessons (service map, exam weights, the 16 sections, build and run controls, network layers, key and secrets choices) are now clear tables, and tables in general are roomier and easier to read.

## 0.17.2
- All the text diagrams in the SCS-C03 lessons (detection, logging, incident response, edge, identity, policy evaluation, encryption in transit, accounts, governance, exam tips and the study loop) are now Mermaid diagrams.

## 0.17.1
- Pages use the full window width on wide screens (Home, Certification path, Progress and the other single-column screens were capped before).

## 0.17.0
- Renamed to **Interview and Exam Prep** (it was Java Interview Bank), to match what it now covers. The extension id and your saved progress are unchanged.
- The Home page has a Certification card with progress and a Start or Continue button, kept separate from interview readiness.
- New Certification path screen (also in the menu and the side panel): the SCS-C03 exam in study order, the big picture first, then the domains by weight, then a mock exam, with progress for each step.
- Mermaid diagrams: a mermaid code block in any answer or lesson now renders as a diagram (Mermaid 13, MIT licence, bundled so it works offline). The SCS-C03 big-picture lessons use it.

## 0.16.6
- Outline rows have proper spacing: each skill is its own padded row with clear gaps between sections. Course pages say "What the exam looks for" and give an exam-style study order.

## 0.16.5
- The SCS-C03 outline headings use the 16 short section names (for example 1.1 Monitoring and alerting) with the official task wording beneath.

## 0.16.4
- The SCS-C03 study guides now show the official outline: lessons first, then each task with its skills as openable notes, in the order of the exam guide.

## 0.16.3
- SCS-C03 study notes rewritten to follow the official exam outline exactly: one note for each of the 70 skills, in the guide's order and wording, grouped by task. Each has what to know, key points, a watch-out and a quick check.

## 0.16.2
- Home and Progress now count only the Java interview questions, so the SCS-C03 course no longer inflates the totals.
- README rewritten with screenshots, the AWS exam course and the new repository name (software-engineering-interview-and-exam-prep).

## 0.16.1
- The SCS-C03 course now follows the official exam outline skill by skill: all 70 skills have at least 3 questions (39 new ones, including edge cases for inter-node encryption, SNS data protection, third-party WAF rules, EFS lifecycle and more).
- New "Start here: the big picture" topic at the top of the course: what the certification is, how the exam is scored, the six domains and weights, the 16 sections, a service map, decision patterns and how to study. Read it before any section.
- A section lesson for each of the 16 exam sections, in one shape: the idea in plain words, how it fits together, a tiny example, key points, traps and a self-check.

## 0.16.0
- New separate course: **AWS Certified Security - Specialty (SCS-C03)**. Six topics, one per exam domain, in their own group under Study guides, Practice and the side panel.
- 324 original MCQs (44 of them edge cases and traps), plus 41 study-note Q&A with key facts and edge cases for each domain. Every domain has a study guide.
- The course is kept out of the Java interview defaults and readiness score, so your Java numbers don't change.
- Not affiliated with AWS. The questions are original, not real exam items.

## 0.15.1
- Highlights now work on Claude's graded reviews and answers, the skill review, Browse options, and on every page (Home, Study guides, Progress, Gaps, My answers, Job prep). If a page's text changes later, a highlight finds its text again instead of drifting.

## 0.15.0
- Highlight any text you want to remember: select it in a question, hint, model answer, follow-ups, study guide facts, Claude explanations or an MCQ and its explanation, then pick a colour. Highlights are saved, can be removed with a click, and all show up under My answers.

## 0.14.4
- Fixed stray text (a coffee cup and quote marks) showing in the header, left over from the old favicon.

## 0.14.3
- A proper icon: the editor tab, the browser favicon and the extension itself now use a graduation-cap icon on an orange tile instead of the coffee-cup emoji.

## 0.14.2
- Home page title is no longer the generic "Java interview prep": it greets you with "Get interview-ready" the first time and "Welcome back" after that.

## 0.14.1
- The top menu is now a menu button in the top-right corner that opens a dropdown (arrow keys and Esc work). A badge on the button shows open gaps.

## 0.14.0
- Standard icon set: emoji replaced by VS Code Codicons (inline SVG) in the top bar, nav, home page, topic rows and the side panel. Icons follow the theme colours.

## 0.13.3
- Simpler side panel: progress line, Continue button, a plain list of screens with a Gaps badge, collapsible Topics, and one Claude status line with Test and Settings links.

## 0.13.2
- Rebuild of 0.13.1, no functional changes.

## 0.13.1
- Practice: the New / Revisit / Nailed filter is now a dropdown.

## 0.13.0
- New side panel in the activity bar: one "Interview Bank" view replaces the Study and Claude coach lists. It shows progress, a Continue button, quick links to every screen, topics grouped by area with counts, and Claude connection status with Test connection, Settings and Explain selected code.
- Practice: the left question column is wider.

## 0.12.0
- Release build bundling the redesigned home, page headers, grouped study guides, the simpler Practice screen and the left question column (0.11.0 to 0.11.5).

## 0.11.5
- Practice: the question list is now a left side column, grouped by topic with a nailed count per topic, five numbers per row, the current topic open, and a filter for New, Revisit and Nailed. It sits above the question on narrow panels.
- The MCQ session's question panel moved to the left to match.

## 0.11.4
- Practice: question numbers show five per row.

## 0.11.3
- Practice: the study-guide reminder is now one quiet line with a Skip link, the long "Answer by voice" explanation is gone, and the "Think first" box is replaced by Show hint / Show full answer buttons in the pinned bottom bar.

## 0.11.2
- Practice screen: Think / Hint / Answer steps, a pinned Back / Next bar, a question navigator you can filter by status (New, Revisit, Nailed) and topic, and a summary with next actions when you have rated every question in a set.

## 0.11.1
- Consistent page headers with a one-line description on Study guides, Progress, Gaps, My answers and Job prep (the nav bar replaces the "Home" buttons).
- Study guides grouped by area as compact rows; the next unread guide is highlighted.
- Pages share one readable width; the Q&A question navigator is more compact.

## 0.11.0
- Redesigned home page: one recommended next step (study guide, close gaps, refresh old answers, or continue), a readiness bar, Learn / Practise / Review lanes, topics grouped by area with per-topic readiness and Study / Practise buttons, and session options tucked into a collapsible section.

## 0.10.0
- Navigation bar on every screen: Home, Study guides, Practice, Progress, Gaps (with a count of open gaps), My answers, Job prep and Browse. The current section is highlighted, and the bar scrolls sideways on narrow panels.
- Back and forward, like a browser: ← and → buttons beside the logo, Alt+Left and Alt+Right, and the mouse back and forward buttons. Each screen you visit is remembered (up to 60). Going back to a question restores that exact question and whether its hint or answer was open. Going back and then opening something new drops the old forward history, as a browser does. Leaving a timed MCQ session still asks first.

## 0.9.0
- 📚 Study guides: learn each topic before the interview questions. Home has a Study guides card, and every topic row has a 📖 Study guide button. A guide shows what the topic covers, a suggested study order and what interviewers look for, then the study material section by section: the key facts (each question with its correct answer and why) and the key interview answers in short form with a link to the full answer. With Claude connected, 🤖 Explain this section writes a teaching explanation (plain-words idea, mental model, key points, traps, self-check questions) that is saved so you can reread it, listened to with Listen, or rewritten.
- Study first: a question from a topic you have not studied shows a banner with Open study guide or Already know it. Mark a topic as studied from its guide, and the Progress dashboard counts the guides you have read. All the practice questions are unchanged; the guide ends with buttons to start the interview questions or MCQs for that topic.

## 0.8.0
- AWS and AI interview preparation. Two new Q&A topics with full model answers (short answer, how it works, example, common mistakes, say it in an interview, follow-ups): **AWS for Backend Engineers** (20 questions: IAM evaluation, S3 classes, security groups vs NACLs, Lambda vs Fargate vs EKS, DynamoDB key design, RDS Multi-AZ vs replicas vs Aurora, SQS/SNS/EventBridge/Kinesis, API Gateway, KMS and secrets, Well-Architected, high availability and disaster recovery, infrastructure as code, securing a three-tier app, monitoring, cost control, load balancers and Route 53, CI/CD, Step Functions, CloudFront, Spring Boot on ECS Fargate) and **AI and LLM Engineering** (15 questions: how LLMs work, prompt engineering, RAG, embeddings and vector search, tool calling and agents, evaluation, prompting vs RAG vs fine-tuning, prompt injection and security, cost and latency, Amazon Bedrock, a document chatbot on AWS, AI APIs from Spring Boot, MLOps, ML basics, making LLM output reliable). The job-prep path now maps AWS and AI skills to these topics.
- 📊 Progress dashboard (Home, Progress button or the Ready tile): overall readiness percentage from the confidence of every question, a New to Mastered breakdown, what to do next, gap closure, the last 14 days of activity, a score trend, and a per-topic table with the weakest first and a Practise button.

## 0.7.0
- Voice only, graded automatically. On macOS the answer box and the Grade button are gone from the question coach. You answer by talking in a Live conversation, and Claude grades your answers in the background after every turn (a live "Score so far" and the number of missing areas show on the call). When the call ends you get the final grade, the missing areas go into the Gap tracker, and the full feedback is saved. Other systems keep typing and the Grade button.
- Confidence over repeated practice. Every graded attempt is kept (last 12 per question). Each question shows a level: New, Shaky, Building, Confident or Mastered. Mastered needs 3 or more attempts, the last two at 8 or more, and no open gaps. Open gaps cap a question at Building. The question page lists its attempts, recent scores and missing areas with a Train these gaps button.
- 🧠 Smart practice on Home picks what you most need next: questions with open gaps, shaky and new ones, and confident ones that are due for review after a few days. Home also shows how many questions are mastered, and My answers shows the confidence level next to every answer.
- The spoken verdict now announces the same score as the saved grade.

## 0.6.0
- Gap tracker. Every graded answer (the "Missing" and "Incorrect or unclear" points) and every live-conversation verdict now records what you missed. Open it from Home (🎯 Gaps) or My answers.
- Forced mastery: press Train my gaps and Claude writes a fresh check question for each gap. A gap closes only after you answer two different check questions correctly; a wrong answer resets it and you must retry with a new question (or study the full answer first).
- Starting new questions (Continue, Question of the day, topic start) is gated while you have 3 or more open gaps: train now, or skip for 30 minutes (skips are counted). Home shows a banner with the number of open gaps.

## 0.5.4
- Live conversations are saved. Every call is stored on your computer with the full transcript, the verdict and the score (saved after each reply, so nothing is lost if you close the call early). Open My answers, then My conversations, to read one back, listen to it again (Female / Male voice), practise the same question again, or delete it. The last 60 are kept.

## 0.5.3
- Fix: the answer box no longer starts filled with your previous answer. A question always opens with an empty box; the saved answer and its score stay available under "Your last answer", with an Edit button.

## 0.5.2
- The mock interview page no longer has a separate microphone button either.

## 0.5.1
- Live conversation is now the only voice mode in the question coach. The "Speak your answer" button is removed (typing and Grade still work).
- More accurate recognition: the technical terms of the question (HashMap, ConcurrentHashMap, String pool and so on) are passed to Apple's recogniser as hints, punctuation is switched on, and Claude is told to quietly correct speech-recognition slips such as "hash app" for HashMap instead of penalising them.
- Smarter pause detection: it waits about 2 seconds after a finished sentence, about 4 seconds when you stop on a word like "and" or "because", and about 2.8 seconds otherwise.

## 0.5.0
- Live conversation (macOS): a hands-free voice call like a voice chat. Press 🗣 Live conversation on an interview question. Claude reads the question aloud, you simply talk, and when you pause for about three seconds it answers aloud (a short reaction plus one follow-up question), then listens again. No typing, Submit, Review or Listen clicks. Say "end the call" or press End call & get verdict to hear a spoken verdict with a score, which is saved to My answers like a graded answer. The microphone is off while Claude speaks, so it never hears itself.

## 0.4.2
- Same changes as listed under 0.4.1 below, rebuilt as a clean new version so VS Code loads the latest code: read aloud (female default, Female / Male choice, slow and natural), voice answers keep earlier sentences, and late messages from an old voice session can no longer freeze the live text.

## 0.4.1
- Read aloud: every Claude answer (grade, explanation, follow-up, job plan and gaps, skill review, mock interviewer) shows as text and has a 🔊 Listen / ⏹ Stop reading button. A checkbox reads new reviews aloud automatically. It uses the system voice (`say` on macOS, PowerShell on Windows, espeak on Linux) and falls back to the browser voice. Code blocks are skipped and "7/10" is spoken as "7 out of 10". The default voice is a natural Indian-English voice (female: Tara, falling back to Veena, Isha or Samantha on macOS) at a slow 125 words per minute with short pauses between sentences. A Female / Male voice choice next to the Listen button is remembered, and the panel shows which voice is reading. Settings: `javaInterviewBank.speechVoice` and `javaInterviewBank.speechRate`.
- Fix: voice answers no longer drop sentences you already said. After a pause Apple's recogniser could start a new transcript and replace the old one. The helper now keeps what was heard, starts a fresh recognition after about 2.5 seconds of quiet, and the extension has a second guard. Verified on the live microphone with a pause between two sentences.

## 0.4.0
- Voice answers rebuilt for macOS. VS Code's own dictation started but never produced text on some machines, so the microphone button now uses Apple's speech recognition (on-device when your Mac supports it) through a small helper app, "Java Interview Bank Voice". The extension builds it once from `native/VoiceHelper.swift` (needs the Xcode command line tools). The first time, macOS asks to allow Microphone and Speech Recognition for that app. Press the button to start, press it again (Stop) to finish; your words appear in the answer box live.
- Other systems, or `javaInterviewBank.voiceEngine` set to `editor`, keep using VS Code dictation in a side editor.
- Verified by building the helper and transcribing real speech, both from an audio file and live through the microphone.

## 0.3.4
- Fix: text already in the answer box was doubled when you started voice dictation.
- The panel shows a live word count while you speak.
- Voice steps are now logged to the "Java Interview Bank" output channel (counts only, never your words), and a closed panel can no longer cause an unhandled error.

## 0.3.3
- New command **Java Interview Bank: Check Voice Setup** and an "Java Interview Bank" output channel that explain why dictation may not start (extension installed and active, command registered, editor focus, microphone permission).
- Removed an editor call that logged "Illegal argument: TextEditor" warnings on every voice attempt.
- The answer box now says how to dictate straight into it with system dictation (macOS Fn twice, Windows Win+H).

## 0.3.2
- Fix voice answers: dictation was started before the answer editor had keyboard focus, so it silently did nothing. The editor is now focused first and the start is retried. The extension waits for the VS Code Speech extension to finish installing and activates it.
- New mic buttons (top right of the answer editor and in the status bar) to start dictation again at any time.
- If dictation still cannot start, the app now says why and what to check (microphone permission for Visual Studio Code).

## 0.3.1
- Fix: the cursor in the code editor was invisible (wrong colour variable). The editor also had no working undo, because edits replaced the text directly.
- Editor upgrades: working Undo/Redo, auto-closing brackets and quotes (with skip-over, wrap-selection and pair delete), smart Enter between braces, Tab/Shift+Tab on several lines, Ctrl/Cmd+/ comment toggle, Alt+Up/Down move line, Shift+Alt+Up/Down copy line, smart Home, soft-tab backspace, current-line highlight, Ln/Col status bar, A-/A+ text size (remembered), Copy, Clear, a resizable editor and Esc to leave the editor with the keyboard.
- SQL: select part of the script and press Run to run only the selection.

## 0.3.0
- Coding challenges now have a real code editor with syntax colouring, line numbers, Tab indent, auto-indent, starter code, saved drafts and a **Run** button (Ctrl/Cmd+Enter). The problem and sample data are shown above the editor; the reference solution is revealed with the answer.
- Java runs on your JDK 11+ (found via the javaHome setting, JAVA_HOME, PATH or common install folders). SQL runs on a fresh in-memory SQLite database with the sample data loaded. 15 second limit, capped output, one-time consent, disabled in untrusted workspaces.
- The output panel says whether your result matches the expected output. All 26 reference solutions are run and checked by an automated test.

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

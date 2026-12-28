# My Euclid User Guide

> For students who are using or plan to use My Euclid to prepare for the Euclid Mathematics Contest. No programming knowledge needed: after reading this guide you'll be able to use every feature.

---

## 1. What My Euclid is

My Euclid is personal exam prep software that runs on a **Mac (with an Apple Silicon chip)**. What it does can be summed up in one sentence:

**It turns the contest materials you have (paper PDFs, scans, photos) into a private question bank you can train on, score and review again and again, with all data kept on your own computer.**

Its core features:

- **Saved locally**: the question bank, answers, scores and reports all live on your computer; no account needed, no server.
- **AI optional, enabled on demand**: only when you actively use AI features (automatic review, grading, explanations, question authoring) is the related text sent to the AI service you configured yourself. Without AI configured, the software can still do importing, OCR, handwritten answers, mock exams and manual scoring.
- **Traceable**: every question links back to a specific page of the original document; every AI score is first saved as a "draft", and enters the official report only after you confirm it.

---

## 2. Installing and launching

### 2.1 Installing (recommended)

1. Download the `.dmg` file from the [latest release](https://github.com/AngryKiwiWithLegs/my-euclid/releases/latest) and double-click to open it.
2. Drag the **My Euclid** icon into the **Applications** folder.
3. In an **administrator account**, open **My Euclid**. The software hasn't been notarized by Apple, so macOS blocks it the first time. Close the message.
4. Open **System Settings → Privacy & Security**, scroll down, click **Open Anyway** next to My Euclid, and confirm with the administrator password. You only do this once for each version; after that, every account on the Mac can open it.
   - If the icon keeps bouncing in the Dock and no password is asked for, you are in a standard account. Force quit My Euclid and repeat steps 3 and 4 in an administrator account.
5. After that you can open it like any normal app.

> System requirements: an Apple Silicon (M1 or later) Mac with macOS 12 or newer.

### 2.2 Where data is stored

All data is in this folder (you can go there in Finder with `Cmd+Shift+G`):

```
~/Library/Application Support/My Euclid/
├── my-euclid.sqlite    ← database of questions, answers, scores and reports
├── archive/            ← the original files you imported (originals kept permanently)
├── secure/             ← AI service keys (encrypted by the system)
└── ai-review.log       ← run log for AI automatic review
```

To wipe all data completely: quit the software and delete the whole "My Euclid" folder.

---

## 3. Getting to know the workbench

The sidebar on the left has six pages. You can also open them with ⌘1 to ⌘6 from the **View** menu:

| Page | Purpose |
| --- | --- |
| **Workbench** | Home overview: official papers, importing your own documents, and the training queue |
| **Question bank** | View the published official question bank; search, filter, and start explanations/variants/training |
| **Review workbench** | Revise OCR text, select areas for local recognition, split questions, publish to the question bank |
| **Training sessions** | Single-question training, full mock exams, IRT focused training |
| **Error evidence** | Manual scoring, AI grading, viewing each question's scoring rationale and error causes |
| **Reports & trajectory** | Long-term statistics such as score rate, module analysis and error cause distribution |

Click the gear at the bottom of the sidebar, or press ⌘,, to open **Settings**: language, appearance and AI services. Importing (⌘O) and backups are in the **File** menu. The name at the bottom of the sidebar is only a label on this Mac; click it to change it.

The interface is available in English and Chinese; it starts in the language of your Mac. Appearance can follow the Mac or stay light or dark. Contest questions stay in English and question papers stay white. With a Chinese interface, AI scoring and explanations are also written in Chinese.

---

## 4. Five-minute start: a real Euclid paper

1. On the **Workbench**, find **Past Euclid contests** and click **Add paper** under a year. The ten questions, their diagrams and (for most years) the official solutions are downloaded from the CEMC website straight into your question bank, with formulas typeset. No AI, no OCR and no review needed.
2. Click **Take the exam**. The questions appear when you start, together with the 150-minute clock.
3. After you hand in, open **Official solution** under each question, then record your score in "Error evidence".

Years available this way: 2012–2015 and 2018–2026 (2015 and 2020 come without solutions, because the CEMC has no web version of them). Other years exist only as PDF: download one from the [CEMC past contests page](https://cemc.uwaterloo.ca/resources/past-contests) and follow the steps below.

You can also save the web version of a paper or its solutions from the CEMC website yourself (a `.html` file) and add it with **Import documents**; import the paper before its solutions.

> The papers are © University of Waterloo, Centre for Education in Mathematics and Computing (CEMC), licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Don't charge anyone for access to them.

### Your own documents: from a PDF to a mock exam

1. **Import documents**: on the "Workbench", click **Import documents** → **Choose documents from this Mac**, and choose one or more PDF / image / text files (up to 100 MB per file).
2. **Wait for processing**: the software copies the originals into the local archive and extracts the text automatically (PDFs have their text layer extracted directly; images and scans are recognized with local OCR, no internet needed).
3. **AI automatic review (optional)**: if you've configured an AI service, "proofread OCR → split questions → complete tags → publish to the question bank" starts automatically after import, with nothing for you to do; if you haven't configured AI, that's fine too — you can do the same thing by hand in the "Review workbench" (see §5.3).
4. **Take a look at the question bank**: open "Question bank" and you'll see the published questions, each marked with its source file and page number.
5. **Assemble a mock exam**: go to "Training sessions" → "Mock exam", tick 10 questions (or click "Let AI choose 10" to pick them automatically), and start the timed exam.

---

## 5. Features in detail

### 5.1 Importing documents

Supported formats: **official Euclid web pages (HTML), PDF, PNG, JPG/JPEG, HEIC, TXT, MD**, up to 100 MB per file; you can choose several files at once.

- PDF: split into pages automatically; pages with a text layer are extracted directly, and scanned ones are rendered as page images for viewing and area recognition.
- Images: text recognized with local OCR.
- Text: used directly as one page of text.
- Importing "paper answers" differs from importing documents only in the category tag; the later flow is the same.

Import records appear in the "Archived real documents" list at the bottom of "Question bank".

### 5.2 OCR and manual revision (Review workbench)

Choose a document on the left; the middle shows the page preview, and below it is the editable OCR text:

- **Revise text**: correct recognition errors directly in the text box and click **Save this page's OCR**; the page is then marked "Reviewed".
- **Area recognition**: drag to select any area on the page image (such as a question or a formula), and the software runs a separate, finer OCR pass on that area, saving the result as separate evidence; clicking "Use text" appends it to the editing area.
- **Switching pages**: the P.1, P.2 tabs at the top switch pages, and each page saves its review state separately.

### 5.3 Splitting and publishing questions

The "Question and part split" panel on the right:

1. Click **Add question**, and fill in the question number, title and problem text for each main question (you can choose several source pages).
2. Click **Confirm and write to the question archive** to save the drafts.
3. Open **Manual publish options** and complete for each question: source name, main topic and question type (required), plus year, difficulty (1–5), estimated time, full marks, scoring points and so on (optional).
4. After publishing, the questions enter the official question bank.

> If you've turned on AI automatic review, the splitting and publishing above are done by AI automatically, and the manual publish panel is mainly for spot checks and corrections.

### 5.4 Question bank

- The search box at the top searches by question number, source, topic or method; the drop-down filters by main topic.
- Each question shows: source · year · question number, the original file and page number, number of parts, tags and difficulty.
- Three action buttons:
  - **Variant**: has AI generate a new question modeled on this question's type and difficulty, published to the question bank automatically (requires AI configured).
  - **Explain**: opens the AI interactive explanation panel (see §5.7).
  - **Train**: goes to the training page.

### 5.5 Three ways to answer (Training sessions)

- **Keyboard**: type directly, with room to write out your full reasoning. Leaving the input box saves a draft automatically; every save is a separate version and never overwrites another.
- **Handwriting**: write by hand with a trackpad or drawing tablet, with multiple layers and pen/eraser tools, saved as a timestamped handwriting record.
- **Paper**: choose photos or scans; the files are copied into the local archive and linked to this answer.

### 5.6 Full mock exams

- Tick **exactly 10** questions from the question bank, or use **Let AI choose 10** (AI automatically balances modules and difficulty following the structure of a real Euclid paper; when AI isn't available it falls back to a local balanced selection).
- The standard length is **150 minutes**; click "Start the exam" to begin the countdown.
- The answer screen switches question by question, and the left column shows each question's answer status (unanswered/draft/submitted).
- After you click **Hand in**, the paper is locked as "Submitted", and you then score and review it in "Error evidence" and "Reports & trajectory".
- Note: the timer counts from "the real time at the start", so **quitting the software midway doesn't pause the timer**; please finish in one go.

### 5.7 AI features (configure an AI service first)

#### First, configure: Settings

Open **Settings** (the gear in the sidebar, or ⌘,) and choose **AI services**, then:

1. Click **Add service** and fill in:
   - Service name: anything, such as "My AI service";
   - HTTPS API base address: something like `https://api.example.com/v1` (it must be an OpenAI-compatible interface, and must be HTTPS);
   - Model identifier: the model name the provider gives you;
   - API key: visible only while typing; after saving it's stored encrypted and never shown again in the interface or backup packages.
2. You can add several services and switch the default; "Test connection" checks connectivity and lists the available models.
3. The key is stored in macOS system-level encrypted storage, never written to the database or included in backup packages.

#### AI automatic review

Runs automatically after importing documents: proofread OCR errors page by page → split the whole document into questions and parts → complete tags such as source, topic and difficulty → publish to the question bank automatically. A single page or question failing doesn't affect the rest; pages that fail completely are archived with the whole page's text as a fallback, and can be revised by hand later. The toggle is in the top right of the "Review workbench" (**Auto-review after import: On/Off**).

#### AI grading (Error evidence page)

This is the feature with the strictest privacy controls, in three steps:

1. Choose a training session and answer version, and check the problem statement and full marks. For questions from the bank they are filled in for you, with the official solution when there is one; otherwise paste the problem statement;
2. Click "Review what will be sent", and the software **shows in full the problem statement and answer text that will be sent**, plus the service and model used;
3. It's actually sent only after you confirm. The score AI returns (total score, per-item scoring points and rationale, error cause categories, module breakdown) is saved only as a **draft awaiting review**, and enters the official report only after you check it and confirm it by hand.

#### AI interactive explanations (Question bank → Explain)

AI generates a structured explanation plan for the question: prerequisite knowledge → entry point → source of the idea → **at least three independent solutions** (each with key techniques and common pitfalls) → similar question types → variant follow-ups, ending with a Socratic question to keep you thinking. You can keep asking follow-ups in the panel, and AI gives hints rather than handing you the answer.

#### What gets sent to AI at a glance

| Feature | Sent | Never sent |
| --- | --- | --- |
| Automatic review | The documents' OCR text | Original images, PDF files |
| AI grading | The problem statement text you confirmed + that version's answer text | Paper attachments, scanned images, handwriting data |
| Interactive explanations | The published question's problem statement text | Originals, attachments, your other answers |
| Variants / exam assembly | Problem statement text / question bank list (question number, topic, difficulty) | Attachments and personal answers |

Every AI grading leaves an audit record in the local database (time, service, a character-count summary of what was sent, result status), which can be checked in the data file.

### 5.8 Manual scoring and error evidence

- **Create a score record**: choose a session and answer version, and enter the total score, a summary conclusion, per-item scoring rationale (scoring point + points + rationale + answer excerpt), error causes (8 categories such as concept/method/reasoning/completeness/calculation/expression/time × 3 levels: minor/moderate/severe) and the module breakdown. Before confirming, the software checks that "the points of all rationale items add up to the total score".
- **AI draft comparison**: drafts generated by AI grading are shown side by side with your score, with the differences highlighted for easy review.
- Only "Confirmed" scores enter the report statistics.

### 5.9 Reports & trajectory

Summarizes all confirmed scores: cumulative weighted score rate, most recent score rate, the trajectory of the last 30 scores, module score analysis and error cause distribution. When there's not enough data it shows an empty-state hint, never filling in fake data.

### 5.10 IRT focused training (advanced)

This is an adaptive training system that needs a little setup from you first:

1. In "Training sessions → IRT focused training", create **knowledge nodes** (such as "Complex numbers" or "Analytic geometry") and **prerequisites** (such as "Complex numbers is a prerequisite of complex analysis");
2. Set the three IRT parameters (difficulty, discrimination, guessing) for questions and map them to knowledge nodes;
3. After completing and confirming a number of scores, the system estimates your ability on each node and recommends questions with three strategies: "upstream remediation → consolidation at the current level → harder transfer".

> Ability estimates only use scores you've confirmed; when the sample is too small it clearly says it "shouldn't be treated as a personal ability conclusion", rather than making up a precise number.

### 5.11 Backup and restore

Choose **File → Back Up and Restore…**:

- **Export**: generates a `.myeuclid-backup.zip` containing the database, all original files and a per-file checksum list (manifest). Regular backups to an external drive or cloud storage are recommended.
- **Restore**: first "Choose a backup package and preflight it" (checks integrity and shows the document/answer/attachment counts, without writing anything yet); only after you confirm does it overwrite the current data. Before overwriting, the software automatically keeps a restore point of the existing data (stored under `recovery/` in the data directory), so mistakes can be recovered by hand.

---

## 6. Privacy checklist

- The software has no account system, no telemetry and no server; all data is local.
- AI requests only go to the service address **you entered yourself**; without AI configured, the software makes no network requests at all (except loading the interface fonts; see §9).
- Before every real grading/explanation, the interface notes the send scope; grading also requires confirmation each time.
- `ai-review.log` only records run events (which file, success/failure, warnings), never question content.

---

## 7. Frequently asked questions (FAQ)

**Q: No questions show up after importing?**
Without an AI service configured, nothing is split automatically. Go to the "Review workbench" to add questions by hand and publish them, or configure an AI service first and then click "Run AI review".

**Q: After importing, an error popped up saying "First choose an enabled default provider in Settings"?**
That means the automatic review toggle is on, but you haven't configured AI yet. You can go configure it, or turn off "Auto-review after import" in the top right of the "Review workbench".

**Q: OCR results are poor?**
Three options: ① use "Area recognition" to recognize key areas separately, which is usually more accurate; ② revise the text by hand directly; ③ make sure AI is configured and let automatic review proofread typos for you. Also note: the built-in OCR currently only supports **English** (the Euclid contest uses English papers, so that's just enough), and is basically useless on Chinese scans.

**Q: AI automatic review split the questions wrong?**
Revise the drafts in the review workbench, or edit directly in the question bank; running automatic review again only handles documents that haven't had questions published yet, and never overwrites questions you've already revised.

**Q: Can AI grading scores be used directly?**
They're an "estimated draft" and must be checked and confirmed by you before counting in the report. Treat AI scores as a review reference, and especially check item by item whether the "scoring rationale" matches your answer.

**Q: If I close the software in the middle of a mock exam, does the timer stop?**
No. The timer counts from the real time at the start, and reopening shows the real remaining time.

**Q: How do I migrate to a new computer?**
Export a backup package on the old computer → install the software on the new computer → Local backup → Choose a backup package and preflight it → confirm the restore.

**Q: Can handwritten content be exported?**
Handwriting and answers are saved in the database and backup packages; the current version has no separate image/CSV export (see §9).

---

## 8. Glossary

| Term | Meaning |
| --- | --- |
| OCR | Optical character recognition: turns the text in images into editable text |
| Draft / confirmed | Scores produced by AI or by you first exist as a "draft", and enter the official reports and statistics only after confirmation |
| IRT | Item response theory: an educational measurement model that uses answer records to estimate ability and question difficulty |
| reference key | The ownership number of each answer in the database, used to link answers, scores and reports together |

---

## 9. Known limits (read before use)

So as not to mislead you, here's what the current version **doesn't do yet**:

1. **Paper answers aren't recognized by AI automatically**: uploaded photos/scans are saved only as attachments; for AI grading you need to paste or enter your answer as text.
2. **The built-in OCR only supports English**.
3. **No batch folder import or link (URL) import**: these capabilities mentioned in the README aren't implemented yet; please multi-select files in the system file picker.
4. **No camera capture**: take a photo of paper answers first, then import it with "Upload paper answer".
5. **IRT parameters have to be entered by hand**: knowledge nodes, dependencies and question parameters all have to be created manually, and AI can't suggest them automatically yet; the focused training page is empty until there's data.
6. **Only macOS (Apple Silicon) is supported**, and the interface is designed for desktop sizes.
7. **Not notarized by Apple**: on first launch, allow it with the method in §2.1.
8. **Browser preview mode** (the web version developers start with `pnpm dev`) is only an interface demo and never reads or writes any local data; be sure to use the desktop version for real training.

---

*This guide was written against the state of the code on 2026-12-27 and checked item by item against the software's actual behavior. If later versions update features, go by the in-app hints and the project docs.*

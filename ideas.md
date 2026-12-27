# Euclid Prep Client: Interface Design Ideas

> **Current design (December 2026): a native Mac window.** The interface now uses the system font and colours, a translucent sidebar, a toolbar, the menu bar, standard controls, and light and dark appearances. Only the exam questions keep the paper look: white sheets and a serif face. The rules live at the top of `client/src/index.css`. The directions below are kept as history.

## Three possible directions

### Direction one: Proof studio
**Very Brief Intro:** Inspired by a researcher's desk and proof manuscripts, organizes questions, drafts and feedback into a quiet, focused mathematical workspace. Emphasizes order and patience during long stretches of thinking.  
**Probability:** 0.06

### Direction two: Contest command center
**Very Brief Intro:** Shapes a training console out of clear data density, timers and ability trajectories, emphasizing action, review and reaching goals. Overall it leans toward the rhythm of sports training.  
**Probability:** 0.08

### Direction three: Euclid Archive
**Very Brief Intro:** Drawing on academic archives, classical geometry atlases and modern editorial tools, treats every question as an archive item that can be traced, annotated and studied again. Overall restrained, tactile and suited to long-term use.  
**Probability:** 0.04

## Chosen direction: Euclid Archive

### Design Movement
**Neo-classical Editorial Design**. Borrows the sense of order of academic paper, archive labels and rigorous mathematical typesetting, re-expressed with the efficiency of modern desktop tools.

### Core Principles
1. **Questions first**: problem statements, formulas and chains of reasoning are always more prominent than decoration, and the reading space must be stable and generous.
2. **Traceability**: original documents, OCR results, tags, answers and scoring conclusions should all be traceable.
3. **Restrained hierarchy**: build hierarchy with paper color, thin rules, index color blocks and shadows, without relying on large gradients or flashy animation.
4. **Training as research**: statistics and AI feedback are presented as “evidence”, not gamified scores.

### Color Philosophy
A warm archive paper color is the base, reducing visual fatigue during long reading; graphite black carries body text and formulas; deep navy handles navigation and trustworthy system status; vermilion is reserved for key errors, unfinished items and scoring points that need attention. The goal of the overall palette isn't a “classical feel”, but a clear reading priority for information.

### Layout Paradigm
A three-column workbench of **archive index on the left + problem canvas in the center + evidence drawer on the right**. The home page isn't a traditional centered dashboard, but an asymmetric reading desk that extends from “today's training” to “ability trajectory”. In small windows the right drawer can collapse into a context panel.

### Signature Elements
1. A thin colored index bar on the left of question cards, showing source and training status.
2. Part numbers use classical serif numerals placed next to rounded archive labels.
3. Report pages use a fine coordinate grid, ruler ticks and traceable source footnotes.

### Interaction Philosophy
Interaction should feel like organizing documents and working through a proof: preview before importing, AI splits go into a “to review” queue, and scoring conclusions can be traced back to evidence. Key actions (submit, overwrite, export) must have a clear state and an undo path.

### Animation
Everyday navigation and list switching use a brisk 160–220ms ease-in-out; the right evidence drawer slides in from its trigger point; newly generated AI tags cascade in at about 40ms intervals. Keyboard actions have no animation; `prefers-reduced-motion` is respected. No meaningless continuous motion.

### Typography System
Interface titles use **DM Serif Display**, for question numbers, chapters and large numbers; body text and data use **IBM Plex Sans**; formulas are rendered with KaTeX's math fonts. Titles are compact and body text is loose, with `Noto Serif SC` and `Noto Sans SC` preferred as Chinese fallbacks.

### Brand Essence
**A personal math research desk that turns a contest question bank into traceable training evidence, serving long-term students aiming for a perfect Euclid score.**

Personality: **rigorous, calm, sharp**.

### Brand Voice
Titles, buttons and microcopy use a concise, research-like tone, without generic encouragement or empty slogans.

Examples:
> “Start from the evidence; find the next breakthrough.”

> “Keep the original; review the split; start the derivation.”

### Wordmark & Logo
The logo is an abstract “construction starting point” made of two intersecting arcs and a dot: it looks like both a compass trace and the locator mark on an archive card. The wordmark uses a small-caps serif style, never the default system font.

### Signature Brand Color
**Archive Navy**: `#163A5F`.

## Style Decisions

- Every page keeps the tone of a “paper workbench” rather than a sci-fi data wall.
- Prefer showing real status, sources and evidence; avoid decorating the interface with fictional user reviews, leaderboards or fake data.
- Write this direction's style comment at the top of every component file; when changing the interface, always check that it strengthens rather than dilutes the “Euclid Archive”.

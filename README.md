# Interview Practice

A phone-first site for practising interview answers aloud, about two minutes a day.

You get one question a day. You have 15 seconds to think and up to two minutes to speak. Then you listen once and answer three honest checks. Each question you have answered puts out a new shoot on a mango tree, whose three limbs are what every interviewer wants to know: can you do it, will you do it, and can we work with you?

There is no account. Recordings, scores and notes stay in the browser and are never uploaded. After the first visit the site also works without a connection.

## What is where

| Folder or file | What it holds |
|---|---|
| `content/` | Every question, topic, score example and daily line. Change the words here, not in the code. `topics.json` lists the topics. `guide.md` is the page “How to use this site”. |
| `js/views/` | One file for each page |
| `js/rules.js` | The rules: which question comes next, when the ladder moves, how scores add up |
| `js/recorder.js`, `js/player.js`, `js/wave.js` | Recording and playing back |
| `js/store.js` | What the browser remembers |
| `css/app.css` | The whole look, light and dark |
| `sw.js`, `manifest.webmanifest` | Offline use and adding to the Home Screen |
| `tests/` | Checks on the rules and the content |
| `tools/tree/` | The script that drew the trunk, limbs, roots and icon. The site does not need it to run. |

There is no build step. The files in this repo are the site.

## Change something

**Add a question:** add a line to `content/questions.json`. Give it a new `id`, one `tag` (`Q1`, `Q2`, `Q3` or `All`) and a `field` (`any`, or one from the list at the top). The daily drill follows the order in the file. The tree has room for five shoots for `All`, five for `Q1`, six for `Q2` and five for `Q3`. A question beyond that works everywhere, but gets no shoot.

**Add a topic:** no code changes. Use `content/topics/3.1-tell-me-about-yourself.md` as the model.

1. Write `content/topics/<id>-<short-name>.md`. The fields at the top:

   | Field | What it is |
   |---|---|
   | `id`, `title`, `summary`, `minutes` | The number in the outline, the title, one or two short sentences, the length of the drill |
   | `tag` | `Q1`, `Q2`, `Q3`, `All` or `Root` |
   | `area` | The heading it goes under on the Topics page, such as `HR round` or `Under pressure` |
   | `field` | `any`, or the id of a field in `content/questions.json` |
   | `ask` | The id of the question the drill asks, or `any` for one the user has answered least |
   | `steps` | One kind of step for each numbered line of the Drill section, in order |
   | `write`, `pick` | Only for a `write` step: the start of the sentence to finish, and, if wanted, how to choose the best ending |

   | Kind of step | What happens |
   |---|---|
   | `do` | The user reads the line and does it, with a timer |
   | `write` | The user finishes one sentence three times |
   | `phrases` | The user chooses one phrase for each part, from "Phrases to borrow" |
   | `take` | One spoken take, not recorded, with the chosen phrases on the screen |
   | `takes` | Two takes: one not recorded and without the phrases, then one recorded |
   | `record` | One recorded take |
   | `listen` | Playing back the recorded take, with the three self-checks |

   At most three spoken takes in all. The sections, with these headings: What the interviewer is trying to find out; The method; Phrases to borrow (only for a spoken answer: three phrases for each part, and one group or two); A weak answer and a strong answer; Common mistakes; Drill (numbered lines like `1. **2 minutes. Name.** What to do.`, then `**Stop here.**`, and `**Tomorrow:**` if useful); Self-check (three questions); Connected topics; Go deeper (if needed); Sources (with links).
2. Add it to `content/topics.json`, with the same title, summary, minutes, tag and area, and the date in `added`. Change `next` to what comes after it.
3. Add the questions it answers to `content/questions.json`, each with an `approach`. Questions already there get their `approach` now.
4. Add the file to `FILES` in `sw.js`.

**Add a daily line:** add it to `content/daily-lines.json` with a page where the wording can be checked.

**Publish a version:**

1. Raise the number in `js/version.js` and in `CACHE` in `sw.js`. They must match.
2. Run `node --test` (Node 22 or newer). It fails if the numbers differ, or if a new file is missing from the offline list.
3. Merge to `main`. GitHub Pages publishes it.

Phones pick up a new version by themselves, usually within ten minutes. They notice it by the version number, so do not skip step 1.

**Try it on a computer:** run `python3 -m http.server` in this folder and open http://localhost:8000. Browsers allow the microphone on `localhost` and on `https` addresses only.

## Rules

- This repo is public. Never add a real person's recording, score, introduction or notes.
- The six day 1 questions in `content/baseline.json` never appear anywhere else, even reworded. Practising them would spoil the day 30 comparison.
- Write in our own words, with invented people. Name the source of a borrowed idea, and say when something is only our own reasoning.
- Nothing here may feed someone answers during a real interview.
- No requests to other servers: no trackers, no fonts or scripts from elsewhere.

## Made with

[Anek Latin](https://github.com/EkType/Anek) and [Tiro Tamil](https://github.com/TiroTypeworks/Indigo), under the SIL Open Font License (see `fonts/`). [Marked](https://github.com/markedjs/marked) 18.1.0, under the MIT licence (see `js/vendor/`).

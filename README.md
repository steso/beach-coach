# Beach Coach

A lightweight beach volleyball planner for a coach running one or more courts. No build step, server account, or backend is required.

- **Library:** 120 exercises, text search, phase filters, favourites, and editable instructions. Eight new coaching adaptations include level, progression, and source links.
- **Plan:** create, duplicate and reorder sessions; adjust durations and court distribution; print a session with its instructions. Includes 90/120-minute templates, two notes-based sessions, and a 90-minute setting/play session.
- **Run:** a countdown with automatic block transitions, sound toggle, previous/next controls, and restart. Elapsed time catches up after backgrounding. Supported browsers request a screen wake lock while running. A started timer survives a reload or the phone closing the app (for up to 12 hours).
- **Player list (optional):** link a Google Sheet with sign-ups to see who is coming on the next date. Read only, and personal to each browser; see [Player list](#player-list-from-a-google-sheet).
- **Diagrams:** 94 figures drawn to scale on a 16 × 8 m court, matched to the drill they illustrate. Contacts are numbered in order, alternatives share a number, and each figure carries its own key in English or German. Drills played on one side are zoomed in. Only the stability circuit and the cool-down have no figure.

## Use locally or on GitHub Pages

Open `index.html` directly, or run `python3 -m http.server 8765` and visit `http://localhost:8765`.

For GitHub Pages, choose **Settings → Pages → Deploy from a branch → main / (root)**. The app will be at `https://steso.github.io/beach-coach/` once Pages is enabled. A home-screen shortcut can be added from a phone browser.

The full exercise library is embedded in the HTML so a downloaded copy works without network access. The hosted app also opens offline: after one online visit, `sw.js` keeps the last copy. Online, the network wins, so updates appear on the next load; after three seconds without an answer the saved copy opens instead. Google Fonts are optional; system fonts work offline. Phones may suspend background audio, and wake lock support depends on the browser; keep the Run view visible when audible transitions matter.

## Saved sessions and backups

Data is stored in this browser's `localStorage`; it does not sync between devices. Export JSON regularly and before clearing browser data. Import validates exercises, durations, IDs and session references before changing data. Existing exercise and session IDs merge; replacing a library that would orphan sessions is rejected. Exercises referenced by a session cannot be deleted until removed from that session.

The first content upgrade updates built-in fields only when they still match the previous version. It preserves personal edits and favourites, adds the new drills and valid templates once, and does not restore deleted original drills. Existing session durations remain unchanged. If storage is unavailable, edits last for this page only and a backup reminder appears.

## Player list from a Google Sheet

In **Plan**, tap **Link player list** and paste the sheet's link. The app shows who is coming, undecided or absent on the next date, and the names also appear in **Run**. Pick a later date from the menu, or tap **Use … players** to set the session size. When a new season brings a new sheet, tap **Change link**.

- **Personal:** the link and the names are kept in this browser only. They are not part of the app, of JSON exports or of printouts, and each device has to be linked once. Nobody else sees them. Do not commit a sheet link or real names to this repository.
- **Read only:** the app downloads the sheet as CSV without a Google sign-in, so it cannot change anything. **Open sheet** opens Google's view-only page.
- **Sharing:** the sheet must be viewable by anyone with the link. The app does not need edit access.
- **Offline:** the last list stays visible with its time. It refreshes when the app opens, when you return to it after five minutes, and with ↻.

Expected layout: one row with dates (`30.12.2026` or `2026-12-30`), and below it one row per person with the name before the first date and an answer under each date. `yes`/`ja` counts as coming, `no`/`nein`/`ausgesetzt` as absent, and `offen` or an empty cell as undecided. Rows below a `Coach` heading are listed separately until a `Spieler` or `Players` heading. Rows without answers, such as totals, are ignored.

## Develop and verify

Edit exercise content in `library.json`, then run:

```sh
python3 scripts/sync-library.py
node --test tests/app.test.cjs
```

The synchronizer refreshes the embedded exercises and extra plans. Content migrations are explicit in `CONTENT_PATCHES`; future content releases need a new versioned migration so existing users receive intentional changes. Tests use Node's built-in runner and a small DOM harness: no dependencies are needed. They check data consistency, imports, migrations, timer catch-up, pause/restart, timer recovery, snapshot isolation, court distribution and German coverage of the interface. They are logic tests, not browser layout or device-audio tests.

### Figures

Figures live in `FIGURES` in `index.html` as one line of text each, in metres from the left sideline and the net. For example, `S 2.6,8.9;R 2.6,-5.4;T 5.2,-1.2;serve S>R;ball R>T` is a serve, a reception and a pass to the target. The comment above `FIGURES` lists every element. Set an exercise's `diagram` to the figure's name. The tests check that players do not overlap, arrows start and end somewhere, and serves start behind the end line and cross the net.

## Coaching sources

New exercises are original coaching adaptations, not verbatim reproductions or endorsements:

- [FIVB Beach Volleyball Drill Book](https://www.fivb.com/wp-content/uploads/2024/03/FIVB_Beachvolley_Drill-Book_EN.pdf), section 4.7: setting from varied passes.
- [USA Volleyball lesson plans](https://usavolleyball.org/resources-for-coaches/lesson-plans/): game-based, connected-contact practice and player-tracked scoring.
- [FIVB official rules](https://www.fivb.com/beach-volleyball/the-game/official-rules-of-the-games/): court dimensions and overhand attack wording.

The existing Better at Beach/FIVB/notes exercise collections retain their IDs and existing attribution. Some games deliberately modify standard match scoring or contacts; their instructions specify the training constraint.

## Version 1.2.0

- **Updates on iOS:** the header shows the installed version. The single refresh-arrow button opens a fresh document URL without clearing browser storage. An older Home Screen copy needs one initial refresh or re-add before these controls appear. Changes to the app must update `APP_VERSION` and `version.json` together; the badge and title follow `APP_VERSION`.
- **Language:** choose English or Deutsch in the header. The choice stays on this device. Controls, generator stages and coaching guidance are localized; exercise names and instructions remain as saved, including personal edits. German skill search includes Annahme/Baggern, Zuspiel/Pritschen, Angriff, Block, Umschalten, Abwehr and Aufschlag. Use the exercise editor for German exercise wording.
- **Session generator:** choose a topic (reception, setting, attack, block, transition or defense), or let a mixed session choose a random focus. Choose 45/60/90/120 minutes. It creates a new editable plan with easy warm-up play, isolated technique, decisions, linked drills, a topic-based game, normal-rules play and a short cool-down. Drill pools are curated by stage, not free keyword matches. It requires at least four players and limits active courts to those supporting 2v2; extra pairs rotate. Missing required drills produce a message without changing existing plans. Generated stage guidance survives JSON export/import and appears in printouts and Run.

The generator is a starting point: adjust feeds, intensity, repetitions and court organization for your group. It uses your current saved versions of drills, so personal exercise edits also affect generated sessions.

## Version 1.2.1

Compact mobile header with EN/DE and one refresh arrow. The generator is collapsed initially. New sessions and built-in template defaults use 8 players and 1 court; saved session configurations are preserved.

## Version 1.2.2

The generator is a single compact row: choose a topic and duration, then tap the dice. Existing plans with the old 14-player/2-court default migrate to 8 players/1 court once; other configurations and subsequent changes are preserved.

Six new low-intensity warm-up games enter the library and generator: 3 m manchette lanes, full-court manchette, two one-handed touches plus a partner return, catch/move/set, self-bump plus a partner return, and passing with position changes. The modified contact rules are explicit training variations. These six games display in English or German; edited fields stay as saved. Existing browsers receive them once without overwriting personal edits or restoring them after deletion.

## Version 1.3.0

- **Offline:** the hosted app opens without a signal after one online visit.
- **Timer:** progress survives a reload. An idle Run view follows the selected session. The screen is only redrawn when the clock changes.
- **iPhone:** printing includes the session details, fields no longer zoom the page, and the header leaves room for the status bar.
- **German:** all controls, messages and phase names are translated. Names you type are never translated.
- **Library:** search matches several words in any order. The exercise editor opens as a dialog, so your place in the list is kept, and offers every diagram preset.
- **Exercises:** 120 drills, each on-court drill with its own figure.

For developers: views translate their own text with `t()`, and a test fails when a German entry is missing. Exercise details are rendered by one function, `exerciseBody`, in all three views.

### Exercise review

Every on-court drill now has a figure that matches its text. Setups that contradicted themselves were corrected (for example the handicap mini-sets, reaction pepper and serve targets), and distances are metric. Twelve drills were added in English and German: ten from personal training notes, an attack-coverage drill, and one adapted from [Smarter Volley](https://smartervolley.substack.com/p/beat-the-puller?s=w). Existing browsers receive the changes once; edited fields and deleted drills stay as they are.

## Version 1.4.0

- **Player list:** link a Google Sheet to see the names for the next training date. The link is a personal setting on each device and the sheet is only ever read.

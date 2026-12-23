# Questions and answers

**Status: all answered on 2026-12-23.** The answers below are binding for development. Change one any time by telling me in chat.

---

## A. The game itself

### Q1. What should the game be called?
"League" and "Legends" should not be in the public name.
- **Default: Sunderlight.** Fits the world, where the day has split in two. A quick web search found no game with exactly this name. That is not a trademark check.
- Alternatives: *The Broken Meridian*, *Seamfall*, or your own.

**Your answer:** Default. The game is called **Sunderlight**.

### Q2. Are you happy with an original map and setting instead of a Summoner's Rift look-alike?
Same structure you know: 3 lanes, jungle, river-like middle, towers, big neutral objectives. But its own layout, theme and creatures.
- **Default: yes, the dawn-versus-dusk map** in `docs/GAME_DESIGN.md` §4, where daylight moves as towers fall.
- Alternative: same structure, different theme. Tell me which mood you like.

**Your answer:** Default. Original dawn-versus-dusk map and setting.

### Q3. What do you love most about playing League?
This decides where I spend extra polish.
- **Default: combat feel first** (kiting, skillshots, combos), then laning, then teamfights, then macro.
- Alternative: your own order, plus the champion types or roles you play most.

**Your answer:** Default. Combat feel first, then laning, teamfights, macro.

### Q4. How long should a match last?
- **Default: 22–28 minutes**, a bit shorter than League, since single-player sessions should fit an evening break.
- Alternatives: 28–35 (closer to League), or 15–20 (fast).
- A second "Swift" mode with quicker gold can come later at low cost.

**Your answer:** Default. 22–28 minutes.

### Q5. Is the roster right?
20 champions, four per role, in `docs/CHAMPIONS.md`.
- **Default: build them as written.** The first two are **Juno Marrable** (ranged) and **Brannoch** (melee), because together they test nearly every system.
- Alternative: name any to drop, change or move up.

**Your answer:** Default. All 20 as written, starting with Juno Marrable and Brannoch.

### Q6. Which art direction?
Everything is made by scripts, so a strong style beats realism.
- **Default: painted storybook.** Chunky shapes, painted surfaces, dramatic low sun.
- Alternatives: darker and grittier, or brighter and more cartoon-like.
- You will see finished samples in M2, before I produce assets in bulk.

**Your answer:** Default. Painted storybook.

### Q7. How should bot difficulty work?
- **Default: four levels, all fair.** Novice, Adept, Veteran, Master differ in skill only, never in gold or stats. Adept is preselected.
- Alternative: add an "Unfair" level on top, where bots also get bonus gold.

**Your answer:** Default. Four fair levels, Adept preselected, no boosted level.

---

## B. Playing it

### Q8. Controls?
- **Default: classic.** Right-click to move, QWER abilities, D/F Talismans, 1–6 items, B recall, quick cast on, all keys rebindable.
- Alternative: additionally a WASD movement option.

**Your answer:** Default. Classic controls, fully rebindable.

### Q9. How should champion select work?
- **Default:** you choose any role and champion. Bots fill the rest with sensible team compositions. No bans, no duplicates.
- Alternatives: optional bans, a full draft, or choosing your bots yourself.

**Your answer:** Default. Free choice of role and champion, bots fill the rest, no bans, no duplicates.

### Q10. Unlocks and progression?
- **Default: everything unlocked from the start.** Mastery levels, match history and cosmetic borders only.
- Alternative: unlock champions by playing.

**Your answer:** Default. Everything unlocked.

### Q11. Voices and announcer?
I can create sound from code, but natural speech is the one thing that will not sound human that way.
- **Default:** short vocal barks in an invented language, plus an announcer made of text and musical signatures.
- Alternatives: the browser's built-in speech for the announcer (robotic, differs per device), or you provide recordings.

**Your answer:** Default. Vocal barks, and an announcer of text and musical signatures.

### Q12. Which languages?
- **Default: English**, with all text in one place so others can be added.
- Alternative: name languages to include in the first release.

**Your answer:** Default. English, all text in one table.

### Q13. How intense should it be?
- **Default: suitable for about age 12+.** Fantasy combat, no blood, no gore.

**Your answer:** Default. About age 12+, no blood.

### Q14. Single-player comforts?
- **Default:** pause any time, surrender from 10:00, a training ground, a guided first match. No slow motion in standard matches.

**Your answer:** Default. Pause, surrender from 10:00, training ground, guided first match.

---

## C. Technology

### Q15. What should it run on?
- **Default:** 60 fps at 1080p on a normal laptop from about 2021 with integrated graphics (Medium), higher settings for gaming PCs. Current Chrome, Edge, Firefox and Safari.
- Please tell me **your own computer and browser**, since that is what you will judge it on.

**Your answer:** Default. The user's own computer and browser are still unknown: read them from the dev overlay report at the M1 test.

### Q16. Phones and tablets?
- **Default: no**, desktop with mouse and keyboard only. Phones get a friendly notice.

**Your answer:** Default. Desktop only.

### Q17. Where should progress be saved?
- **Default: in the browser**, with export and import as a file. No accounts.
- Alternative: cloud saves with sign-in through Supabase. Also possible for free, but adds accounts and privacy duties.

**Your answer:** Default. Saved in the browser, with file export and import.

### Q18. Who is it for: you, friends or the public? Any plan to earn money?
- **Default: free and non-commercial, shareable by link.** Vercel Hobby only allows personal, non-commercial use, and its 100 GB per month covers about 4,000 first-time visitors.
- If it goes public, I recommend renaming the repository too, since "Clone-of-Legends" invites trouble that the game itself does not.

**Your answer:** Default. Free and non-commercial. Renaming the repository is the user's decision.

### Q19. How should code reach GitHub and Vercel?
- **Default:** I push to my working branch and open one pull request per milestone. You merge, and Vercel deploys `main`.
- **You would need to:** import this repository once in Vercel after M1 (framework: Vite, no other settings).
- Alternative: I may merge milestones myself once all checks pass.

**Your answer:** **Changed.** Push directly to `main`, no pull requests. The user handles everything on Vercel.

### Q20. Real online multiplayer one day?
- **Default: not planned.** The simulation is separate from the graphics, which keeps the door open. But it would need paid servers and a lot of extra work.

**Your answer:** Default. Not planned.

---

## D. Working together

### Q21. When should I stop and wait for you?
- **Default: after every milestone**, with a playable build, a summary and screenshots.
- Alternative: stop only after M2 (feel and look) and M6 (all champions), and continue on my own otherwise.

**Your answer:** Default. A short test break after every milestone.

### Q22. Can you play-test on your machine?
I can run the game here, take screenshots and simulate hundreds of bot matches. But this environment has no graphics card
or speakers, so I **cannot** judge real frame rate, mouse feel or sound by ear.
- **Default:** 10–15 minutes from you per milestone, with a short checklist from me.

**Your answer:** Yes. The user play-tests every milestone in their browser.

---

Anything I did not ask that matters to you?

**Your answer:** Nothing further.

@AGENTS.md

# Notes for Claude Code

- `AGENTS.md` holds the rules. This file only adds what is specific to Claude Code.
- **Browser**: Chromium and Playwright are preinstalled in the cloud container. Do not install them again. It renders in software (about 160 ms per frame for a simple scene at 720p), so use it to judge looks and behaviour, never frame rate.
- **Blender**: `python3 -m venv` outside the repo, then `pip install bpy` (needs Python 3.13, about 1 GB). Checked with 5.3.1.
- **Slow work**: run independent checks in parallel, spread headless matches over the cores, keep measuring scripts around a minute.
- **Pictures**: save test screenshots outside the repo unless they are reference images.
- After a milestone: update docs, commit, push to `main`, summarise with screenshots and a play-test checklist of 5–10 points, then stop for the user's test break (Q21, Q22).

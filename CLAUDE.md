@AGENTS.md

# Notes for Claude Code

- `AGENTS.md` holds the rules. This file only adds what is specific to Claude Code.
- **Browser**: Chromium and Playwright are preinstalled in the cloud container. Do not install them again. It renders in software (about 160 ms per frame for a simple scene at 720p), so use it to judge looks and behaviour, never frame rate.
- **Short effects** are missed at that speed. `pnpm film` moves the game clock step by step and makes a contact sheet. About half a second per picture, so 20 pictures per call.
- **Input delay**: replace the WebGL draw functions with empty ones, then the page runs at 60 fps and the performance panel shows the delay of our own pipeline.
- **Python for the forge**: `python3 -m venv` outside the repo, then `pip install -r tools/forge/requirements.txt` and set `FORGE_PYTHON`. `pnpm forge pictures` needs no Python.
- **Slow work**: run independent checks in parallel, spread headless matches over the cores, keep measuring scripts around a minute.
- **Pictures**: save test screenshots outside the repo unless they are reference images.
- After a milestone: update docs, commit, push to `main`, summarise with screenshots and a play-test checklist of 5–10 points, then stop for the user's test break (Q21, Q22).

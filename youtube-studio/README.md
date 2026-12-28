# Owl Flight Lab Video Studio

Turn the real bundled simulator into upload-ready YouTube Shorts. It records a fresh
browser session and runs the actual Python program. It does not connect to a real
aircraft, YouTube, a paid AI service or anyone's student account.

## First batch

- Take off, hover and land
- Move 1 meter forward and backward
- Turn right and left 90 degrees

Each completed episode includes:

- short.mp4 — a 1080 × 1920 vertical video with generated English narration.
- captions.srt — approximate timed captions, review and adjust before publishing.
- cover.png — a vertical cover/frame reference.
- main.py — the exact code played in the simulator.
- upload.txt — title, description, practice link and tags.
- flight-validation.json — the simulator console and final flight state.

The generator refuses to package a flight that errors, collides, or fails to finish
landed. Watch each finished clip before publishing. Narration is generated offline
by the Kokoro-82M neural speech model (Apache-2.0), using full-precision release assets
verified by SHA256. No paid API or music is used. The first run downloads the model
and voices. There is no fallback to the old robotic speech engine.

## Run on GitHub (recommended)

1. Open the repository's Actions tab.
2. Select **Owl Flight Lab | Video Studio**. Select **Run workflow**.
3. Choose the default branch and an episode, or **all** for the first batch. Choose the narrator (default: am_michael). Start the run.
4. When the run completes, open it and download **owl-flight-lab-youtube** under Artifacts.
5. Unzip the package and review the MP4, captions and upload text for each finished episode.

To compare the three narrators before producing videos, select the **voice-preview**
episode. It generates a WAV sample of the same script for each voice. Choose
**am_michael** (male), **am_fenrir** (male), or **af_heart** (female) on your final run.

Run the production workflow whenever you request it. A push to main that changes
the renderer, neural narrator, requirements, or workflow also automatically builds
the first batch and voice samples to verify the production pipeline. It never uploads
to YouTube, uses no
YouTube API credentials, and does not change the live simulator. GitHub hosted runner
availability and any applicable usage limits depend on your account.

## Create your dedicated channel

Open https://www.youtube.com/create_channel and sign in using an account you control.
Use Owl Flight Lab as the channel name. Choose an available handle, ideally
@OwlFlightLab. Add https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/
as a channel profile link. Suggested description:

> Practice drone flight and Python programming with Owl Flight Lab, an independent
> educational simulator created by robotics and drones educator Omar Cortez. Explore
> CoDrone EDU commands, flight challenges, sensors, swarm programming, and competition practice.

Upload in YouTube Studio (https://studio.youtube.com/). Select the MP4, copy the title
and description from upload.txt, review the audience designation for each video, and
add/review captions.srt. Start private if you want to check playback and captions.
Set visibility or schedule each reviewed video yourself. Shorts viewers should use
the channel profile's website link to reach Owl Flight Lab.

## Run locally (Linux)

From the repository root:

```bash
sudo apt-get install ffmpeg espeak-ng fonts-dejavu-core
python3 -m venv .venv
source .venv/bin/activate
pip install -r youtube-studio/requirements.txt
python -m playwright install --with-deps chromium
python youtube-studio/render.py --episode all --voice am_michael --site dist/flight-lab
```

To hear voice previews locally, run `python youtube-studio/render.py --episode voice-preview`.

Use a new output location for repeated runs (e.g.
`--output youtube-studio/output-round2`). Set an episode ID
instead of all to generate one video. The browser records a locally served copy
of the committed site, so student accounts and external URLs are not needed.

## Add new topics

Append a reviewed lesson to episodes.json with a unique ID, simulator deep link,
commands, hook, narration and practice challenge. Keep commands short enough to
fit the on-screen panel, and update the workflow's episode choices if needed.
Check that every command works in the current simulator and real-hardware claims
match the CoDrone EDU documentation. The narration and covers are generated from
reviewed episode scripts, not from hallucinated AI flight footage. A recurring
render schedule should be added only after the first batch has been reviewed;
otherwise it would regenerate duplicate videos.

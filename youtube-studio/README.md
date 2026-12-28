# Owl Flight Lab Video Studio

Turn the real bundled simulator into upload-ready YouTube Shorts. It records a fresh
browser session and runs the actual Python program. It does not connect to a real
aircraft, YouTube, a paid AI service or anyone's student account.

## Lesson library

- Take off, hover and land
- Move 1 meter forward and backward
- Turn right and left 90 degrees
- Fast Track autonomous: two red/blue arch runs, 25 points total

Each completed episode includes:

- short.mp4 — a 1080 × 1920 vertical video with generated English narration.
- captions.srt — approximate timed captions, review and adjust before publishing.
- cover.png — a vertical cover/frame reference.
- main.py — the exact code played in the simulator.
- upload.txt — title, description, practice link and tags.
- flight-validation.json — the simulator console and final flight state.
- approved-script.json — the exact episode script used to produce the video.

The generator refuses to package a flight that errors, collides, or fails to finish
landed. Watch each finished clip before publishing. Narration is generated offline
by the Kokoro-82M neural speech model (Apache-2.0), using full-precision release assets
verified by SHA256. No paid API or music is used. The first run downloads the model
and voices. There is no fallback to the old robotic speech engine.

## Plan and approve a video

Open the [Owl Flight Lab Video Planner](https://omcortez.github.io/omar-cortez-stem-portfolio/video-planner/).

1. Start a new draft, choose one of the four existing templates, or import episode JSON from ChatGPT. Use the built-in **Copy ChatGPT prompt** button to request a compatible script.
2. Edit the title, headline, narration, Python commands, practice task and YouTube description. Select a practice field.
3. Review the storyboard, exact spoken words and full flight commands in the editor. The duration is an estimate, not a rendered audio preview.
4. Save the draft or download its JSON if you want to review it later. Drafts are local to your browser, not synced to other devices.
5. Check the approval box. Editing the draft clears approval. Copy the approved script JSON.
6. Open the GitHub renderer from the planner. Select **Run workflow** on the main branch, choose **custom**, paste the copied JSON into **script_json**, choose a narrator, check **script_approved**, then run.
7. When the run succeeds, download **owl-flight-lab-youtube** under Artifacts. Review each finished MP4, captions, cover and upload text before uploading manually.

For an existing built-in episode, choose its ID (or **all**) after reviewing the
corresponding scripts in episodes.json, then check **script_approved**.
For narration-only samples, choose **voice-preview**; no video or approval is needed.
The available voices are **am_michael** (male), **am_fenrir** (male), or **af_heart** (female).

A push to main validates the scripts and layout but does not render new videos.
Every production run requires a manual approval. No YouTube API credentials or paid
narration API are needed. GitHub hosted runner availability and applicable usage
limits depend on your account. The repository and action logs are public; don't
include private student information in scripts.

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
python youtube-studio/render.py --episode all --approved --voice am_michael --site dist/flight-lab
```

To hear voice previews locally, run `python youtube-studio/render.py --episode voice-preview`.

Use a new output location for repeated runs (e.g.
`--output youtube-studio/output-round2`). Set an episode ID
instead of all to generate one video. The browser records a locally served copy
of the committed site, so student accounts and external URLs are not needed.

## Add new topics

Generate a custom script from the planner without modifying the repository.
For local runs, download the approved JSON and use:

```bash
python youtube-studio/render.py --episode custom --script-file my-topic-approved.json --validate-only
python youtube-studio/render.py --episode custom --script-file my-topic-approved.json --approved
```

Custom scripts use the four programming-practice fields or the fixed Fast Track 25-point route, up to 35 lines of
Python flight commands, and up to 140 spoken words. Include takeoff and landing;
the renderer adds the standard import, drone setup, pairing and close. Use
supported simulator methods, variables, conditional statements and bounded
for loops. Long code is shown as a labeled excerpt; all code is included in
main.py. Imports, while loops and arbitrary Python are intentionally excluded.
A flight that errors, collides, or fails to finish landed is rejected.
Check hardware claims against the CoDrone EDU documentation. The planner's
storyboard is not a simulator run; GitHub checks the exact layout and flight.

The **Fast Track 25-point route** uses the timed solo autonomous field, a legal
north-facing start (2.50 ft east, 0.40 ft north), and two runs of the same code.
It validates 15 then 25 cumulative points, both arches twice, one scoring takeoff,
zero collisions, and a completed landing after each run. The output adds
starting-position.png and scorecard.png. This profile is not designed for arbitrary
Fast Track tasks or alternate score goals.

To add permanent starter templates, append a reviewed lesson to episodes.json
with a unique ID, a supported map hash, the commands and all narration fields.
Keep the planner templates in sync if adding new built-in episodes.

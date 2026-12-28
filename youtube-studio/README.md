# Owl Flight Lab Video Studio

Turn the real bundled simulator into upload-ready YouTube Shorts. It records a fresh
browser session and runs the actual Python program. It does not connect to a real
aircraft, YouTube, or anyone's student account. Gemini narration is optional and must use a free-tier project.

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
landed. Watch each finished clip before publishing. Narration uses the selected expressive free-tier Gemini voice or the offline Kokoro-82M voice. The offline model assets are verified by SHA256. No paid fallback or music is used.

## Plan and approve a video

Open the [Owl Flight Lab Video Planner](https://omcortez.github.io/omar-cortez-stem-portfolio/video-planner/).

1. Start a new draft, choose one of the four existing templates, or import episode JSON from ChatGPT. Use the built-in **Copy ChatGPT prompt** button to request a compatible script.
2. Edit the title, headline, narration, Python commands, practice task and YouTube description. Select a practice field.
3. Review the storyboard, exact spoken words and full flight commands in the editor. The duration is an estimate, not a rendered audio preview.
4. Save the draft or download its JSON if you want to review it later. Drafts are local to your browser, not synced to other devices.
5. Check the approval box. Editing the draft clears approval. Copy the approved script JSON.
6. In Video Studio select **preview**, your episode or **custom** with the exact JSON, and the desired voice.
7. Listen to the narration artifact, then render using the same script, voice, preview run ID and both approval boxes.
8. Download **owl-flight-lab-youtube**, review the MP4 and captions, and upload manually.

Pushes only validate the scripts and layout. Review the public repository and
workflow artifact privacy implications before including personal information.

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
python youtube-studio/render.py --episode 01-first-flight --voice af_heart --preview-audio --output youtube-studio/preview
# Listen to preview/01-first-flight/preview.wav before the next command.
python youtube-studio/render.py --episode 01-first-flight --voice af_heart --approved --audio-approved --approved-audio-dir youtube-studio/preview --site dist/flight-lab
```

To hear voice previews locally, run `python youtube-studio/render.py --episode voice-preview --voice af_heart --preview-audio --output youtube-studio/preview`.

Use a new output location for repeated runs (e.g.
`--output youtube-studio/output-round2`). Set an episode ID
to generate one video. The browser records a locally served copy
of the committed site, so student accounts and external URLs are not needed.

## Add new topics

Generate a custom script from the planner without modifying the repository.
For local runs, download the approved JSON and use:

```bash
python youtube-studio/render.py --episode custom --script-file my-topic-approved.json --validate-only
python youtube-studio/render.py --episode custom --script-file my-topic-approved.json --voice af_heart --preview-audio --output youtube-studio/preview
# Listen to the preview first.
python youtube-studio/render.py --episode custom --script-file my-topic-approved.json --voice af_heart --approved --audio-approved --approved-audio-dir youtube-studio/preview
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


## Expressive narration and action-first videos

The default narrator is Gemini 3.8 Flash TTS using Puck (upbeat). Zephyr (bright)
and Kore (firm) are also available. Use a Google AI Studio free-tier project
without paid billing. In the repository, open **Settings → Secrets and variables
→ Actions → New repository secret**, name it `GEMINI_API_KEY`, and paste the key
there. Never enter a key in the script, planner, workflow input, or source code.
Google's free-tier limits and eligibility apply. Preview stops on a quota error;
it does not retry, enable billing, or switch to a paid service. Offline Kokoro
voices remain available without a key.

1. In Video Studio choose mode **preview**, one episode (or custom + exact
   script JSON), and your voice. Confirm free-tier status for Gemini. Run.
2. Download `owl-flight-lab-narration-preview` and listen to `preview.wav` inside
   the selected episode folder. For a generic audition select `voice-preview`.
   For the final video, preview the exact episode, not the generic audition.
3. Copy the numeric run ID from the Actions run URL. Run the studio again in
   **render** mode using the same episode, voice and JSON. Supply the preview run
   ID and check the script and audio approval boxes.
4. Download the finished video artifact. The renderer verifies the script,
   voice, delivery directions and each speech file's checksum. It reuses the
   exact reviewed WAV files, so no second speech request is made. Preview
   artifacts remain available for 14 days.

The first 3.2 seconds of each video display a genuine live flight recording from
its own simulator capture, before revealing the instructional layout. The audio
continues through the visual cut. Subsequent explanatory stills and flight clips
retain the existing lesson order. The cover remains a separate still image.

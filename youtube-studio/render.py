#!/usr/bin/env python3
"""Record the checked-out Owl Flight Lab and produce narrated vertical MP4s."""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
from pathlib import Path
from urllib.parse import urlencode

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
from narration import Narrator, VOICES, DEFAULT_VOICE, PREVIEW
from episode_validation import parse_custom, validate_episode

HERE = Path(__file__).resolve().parent
PUBLIC_SITE = "https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/"
W, H, FPS = 1080, 1920, 30
VIEWPORT = {"width": 1280, "height": 720}
PANEL = (48, 382, 984, 670)
BG, CARD, TEAL, WHITE, MUTED = "#0a1420", "#142639", "#42f2da", "#f0f7fe", "#b6cdde"
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")


def command(*args):
    subprocess.run([str(a) for a in args], check=True)


def ffmpeg(*args):
    command("ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args)


def duration(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries",
        "format=duration", "-of", "default=nw=1:nk=1", str(path)], text=True).strip())


def font(size, bold=False, mono=False):
    name = "DejaVuSansMono" if mono else "DejaVuSans"
    return ImageFont.truetype(str(FONT_DIR / (name + ("-Bold" if bold else "") + ".ttf")), size)


def lines(draw, text, f, width):
    out, line = [], ""
    for word in text.split():
        candidate = (line + " " + word).strip()
        if line and draw.textlength(candidate, font=f) > width:
            out.append(line)
            line = word
        else:
            line = candidate
    if line:
        out.append(line)
    return out


def wrapped(draw, xy, text, f, width, fill, leading):
    x, y = xy
    for line in lines(draw, text, f, width):
        draw.text((x, y), line, font=f, fill=fill)
        y += leading
    return y


def paste_fitted(image, shot):
    x, y, width, height = PANEL
    shot = Image.open(shot).convert("RGB")
    shot.thumbnail((width, height), Image.Resampling.LANCZOS)
    image.paste(shot, (x + (width - shot.width)//2, y + (height - shot.height)//2))


def source(episode):
    return "\n".join(["from codrone_edu.drone import *", "", "drone = Drone()", "drone.pair()",
        *episode["commands"], "drone.close()"]) + "\n"


def frame(episode, scene, path, screenshot=None):
    image = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((48, 64, 100, 116), 12, fill=TEAL)
    # Brand mark: an original owl-shaped emblem using the simulator colors.
    draw.polygon([(55,75),(74,84),(93,75),(89,99),(74,110),(59,99)], fill=BG)
    draw.ellipse((61,87,70,96), fill=TEAL)
    draw.ellipse((78,87,87,96), fill=TEAL)
    draw.text((122, 67), "OWL FLIGHT LAB", font=font(40, True), fill=WHITE)
    draw.text((48, 147), "CoDrone EDU  /  Python practice", font=font(34), fill=TEAL)
    y = wrapped(draw, (48, 208), episode["hook"], font(71, True), 984, WHITE, 82)
    if y > 374:
        raise ValueError("Hook title does not fit")
    draw.rounded_rectangle((48, 372, 1032, 1062), 20, fill="#050d15", outline="#30627a", width=3)
    if screenshot:
        paste_fitted(image, screenshot)
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((66, 395, 350, 441), 11, fill=BG)
    draw.text((81, 401), "SIMULATOR FOOTAGE", font=font(22, True), fill=TEAL)
    lesson_font = next((font(n, True) for n in range(37, 29, -1) if draw.textlength(episode["lesson"], font=font(n, True)) <= 984), None)
    if lesson_font is None:
        raise ValueError("Lesson takeaway is too wide for the Short.")
    draw.text((48, 1083), episode["lesson"], font=lesson_font, fill=WHITE)
    draw.rounded_rectangle((48, 1152, 1032, 1574), 22, fill=CARD, outline="#274457", width=2)
    code_lines = source(episode).splitlines()
    excerpt = len(code_lines) > 10 or any(draw.textlength(line, font=font(34, mono=True)) > 900 for line in code_lines)
    if excerpt:
        code_lines = episode["commands"][:10]
    f = font(29 if excerpt else 34, mono=True)
    draw.text((75, 1170), "main.py · excerpt" if excerpt else "main.py", font=font(32, True), fill=MUTED)
    for i, line in enumerate(code_lines):
        if draw.textlength(line, font=f) > 900:
            line = line[:max(1, int(900 / draw.textlength("M", font=f)) - 1)] + "…"
        color = TEAL if line.lstrip().startswith("drone.") and line not in ("drone.pair()", "drone.close()") else WHITE
        draw.text((78, 1220 + i*33), line, font=f, fill=color)
    label = {"intro": "YOUR MISSION", "demo": "WATCH THE FLIGHT", "outro": "YOUR TURN"}[scene]
    prompt = {"intro": episode["intro"], "demo": episode["lesson"], "outro": episode["practice"]}[scene]
    draw.text((48, 1602), label, font=font(31, True), fill=TEAL)
    bottom = wrapped(draw, (48, 1650), prompt, font(42, True), 984, WHITE, 52)
    if bottom > 1810:
        raise ValueError("Caption does not fit")
    draw.line((48, 1822, 1032, 1822), fill="#274457", width=2)
    draw.text((48, 1841), "Practice at Owl Flight Lab", font=font(33, True), fill=TEAL)
    draw.text((48, 1883), "Website link on our channel", font=font(23), fill=MUTED)
    image.save(path)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def capture(url, episode, temp):
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--disable-dev-shm-usage"])
        try:
            context = browser.new_context(viewport=VIEWPORT, device_scale_factor=1,
                record_video_dir=str(temp / "raw"), record_video_size=VIEWPORT,
                reduced_motion="reduce")
            try:
                page = context.new_page()
                video = page.video
                page.goto(url + episode["hash"], wait_until="load", timeout=60000)
                page.locator("#runCode").wait_for(state="visible", timeout=30000)
                page.wait_for_function("typeof replaceSource === 'function' && programMode")
                page.evaluate("(code) => replaceSource(code)", source(episode))
                if page.evaluate("sourceText()") != source(episode):
                    raise RuntimeError("Simulator did not load the requested code")
                page.locator("#audioToggle").click()
                stage = page.locator("#stage")
                stage.screenshot(path=str(temp / "before.png"), animations="disabled")
                box = stage.bounding_box()
                if not box or box["width"] < 250 or box["height"] < 200:
                    raise RuntimeError("Simulator viewport is not usable")
                page.locator("#runCode").click()
                page.wait_for_function("""() => {
                    const s = document.querySelector('#runStatus');
                    return s.textContent.startsWith('Running') || s.classList.contains('problem');
                }""", timeout=90000)
                running = time.monotonic()
                if page.locator("#runStatus").evaluate("(e) => e.classList.contains('problem')"):
                    raise RuntimeError(page.locator("#runLog").inner_text())
                page.wait_for_function("""() => {
                    const s = document.querySelector('#runStatus');
                    return /^(Finished|Lesson complete)/.test(s.textContent) || s.classList.contains('problem') || /Time expired|Stopped/.test(s.textContent);
                }""", timeout=90000)
                status = page.locator("#runStatus").inner_text()
                log = page.locator("#runLog").inner_text()
                if not re.match(r"^(Finished|Lesson complete)", status):
                    raise RuntimeError(f"Flight failed: {status}\n{log}")
                state = page.evaluate("({hits:sim.hits, stage:sim.stage, launches:sim.launches, landings:sim.landings})")
                if state["hits"] or state["stage"] != "ready" or not state["launches"] or not state["landings"]:
                    raise RuntimeError(f"Flight validation failed: {state}")
                stage.screenshot(path=str(temp / "after.png"), animations="disabled")
                page.wait_for_timeout(1500)
                elapsed = time.monotonic() - running
            finally:
                context.close()
            raw = Path(video.path())
            length = duration(raw)
            start = max(0, length - elapsed - 1.5)
            clip = temp / "flight.mp4"
            # Even dimensions are required by yuv420p.
            crop = [int(box[k]) // 2 * 2 for k in ("width", "height", "x", "y")]
            ffmpeg("-ss", f"{start:.3f}", "-i", raw, "-an", "-vf",
                   "crop=" + ":".join(map(str, crop)), "-c:v", "libx264", "-pix_fmt", "yuv420p",
                   "-preset", "fast", clip)
            return clip, {"status": status, "flight": state, "console": log}
        finally:
            browser.close()


def segment(background, audio, output, seconds, clip=None):
    inputs = ["-loop", "1", "-framerate", str(FPS), "-i", background]
    if clip:
        inputs += ["-i", clip]
    inputs += ["-i", audio]
    if clip:
        x, y, w, h = PANEL
        # Pad the actual recording without stretching it, preserving the simulator aspect ratio.
        vf = (f"[1:v]scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2,"
              f"pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:color=0x050d15,"
              f"setsar=1,fps={FPS},tpad=stop_mode=clone:stop_duration={seconds:.3f}[f];"
              f"[0:v][f]overlay={x}:{y}[v]")
        mapping = ["-filter_complex", vf, "-map", "[v]", "-map", "2:a"]
    else:
        mapping = ["-map", "0:v", "-map", "1:a"]
    ffmpeg(*inputs, *mapping, "-af", "apad", "-t", f"{seconds:.3f}", "-r", str(FPS),
           "-c:v", "libx264", "-threads", "2", "-preset", "fast", "-crf", "21", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "128k", output)


def timestamp(seconds):
    ms = round(seconds * 1000)
    return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}"


def compose(episode, clip, temp, output, narrator):
    parts = []
    subtitles = []
    t = 0.0
    for scene, narration, shot in [
        ("intro", episode["intro"], temp / "before.png"),
        ("demo", episode["narration"], temp / "before.png"),
        ("outro", episode["outro"], temp / "after.png")
    ]:
        bg, voice, part = (temp / f"{scene}.{ext}" for ext in ("png", "wav", "mp4"))
        frame(episode, scene, bg, shot)
        narrator.speak(narration, voice)
        audio_seconds = duration(voice)
        seconds = max(audio_seconds + 0.6, duration(clip) if scene == "demo" else 3.0)
        segment(bg, voice, part, seconds, clip if scene == "demo" else None)
        parts.append(part)
        # Break long narration into readable timed phrases with proportional timing.
        words = narration.split()
        blocks = [words[i:i+7] for i in range(0, len(words), 7)]
        for index, block in enumerate(blocks):
            a = t + audio_seconds * index / len(blocks)
            b = t + audio_seconds * (index+1) / len(blocks)
            subtitles.append(f"{len(subtitles)+1}\n{timestamp(a)} --> {timestamp(b)}\n{' '.join(block)}\n")
        t += duration(part)
    playlist = temp / "parts.txt"
    playlist.write_text("".join("file '" + f.name + "'\n" for f in parts), encoding="utf-8")
    output.mkdir(parents=True, exist_ok=True)
    ffmpeg("-f", "concat", "-safe", "0", "-i", playlist, "-c", "copy", "-movflags", "+faststart", output / "short.mp4")
    (output / "captions.srt").write_text("\n".join(subtitles), encoding="utf-8")
    shutil.copyfile(temp / "intro.png", output / "cover.png")
    (output / "main.py").write_text(source(episode), encoding="utf-8")
    (output / "approved-script.json").write_text(json.dumps(episode, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    track = urlencode({"utm_source":"youtube", "utm_medium":"video", "utm_campaign":"python-shorts",
                       "utm_content":episode["id"]})
    link = PUBLIC_SITE + "?" + track + episode["hash"]
    description = (episode["description"] + "\n\nPractice challenge: " + episode["practice"] +
        "\nOpen Owl Flight Lab: " + link + "\nWebsite link on our channel profile.\n\n"
        "Independent educational simulator. Not an official Robolink product. Sensor readings and flight "
        "behavior are simulated. Check current documentation and safety procedures before using physical drones.\n"
        "Narration uses a computer-generated neural voice.\n")
    (output / "upload.txt").write_text("TITLE\n" + episode["title"] + "\n\nDESCRIPTION\n" + description +
        "\nTAGS\nCoDrone EDU, Owl Flight Lab, drone programming, Python, robotics education\n\n"
        "Review before manually uploading. Choose the correct YouTube audience setting for this specific video. "
        "Check and adjust the captions in YouTube Studio before publishing.\n", encoding="utf-8")
    seconds = duration(output / "short.mp4")
    if seconds > 60:
        print(f"Episode is {seconds:.1f}s; review intended length.")
    print(f"Finished {episode['id']}: {seconds:.1f}s", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--episode", default="all")
    parser.add_argument("--script-file", type=Path, help="Custom JSON script, or set OWL_CUSTOM_EPISODE.")
    parser.add_argument("--approved", action="store_true", help="Confirm the exact script has been reviewed.")
    parser.add_argument("--validate-only", action="store_true", help="Check the selected script and frame layout without rendering.")
    parser.add_argument("--voice", choices=VOICES, default=DEFAULT_VOICE)
    parser.add_argument("--site", type=Path, default=HERE.parent / "dist" / "flight-lab")
    parser.add_argument("--output", type=Path, default=HERE / "output")
    args = parser.parse_args()
    if args.episode == "voice-preview":
        destination = args.output.resolve() / "voice-preview"
        destination.mkdir(parents=True, exist_ok=True)
        narrator = Narrator(args.voice)
        for voice in VOICES:
            print("Rendering narration preview:", voice, flush=True)
            narrator.speak(PREVIEW, destination / (voice + ".wav"), voice=voice)
        (destination / "preview-script.txt").write_text(PREVIEW + "\n", encoding="utf-8")
        return
    try:
        if args.episode == "custom":
            raw = args.script_file.read_text(encoding="utf-8") if args.script_file else os.environ.get("OWL_CUSTOM_EPISODE", "")
            selected = [parse_custom(raw)]
        else:
            episodes = json.loads((HERE / "episodes.json").read_text(encoding="utf-8"))
            selected = [validate_episode(e) for e in episodes if args.episode in ("all", e["id"])]
        if not selected:
            raise ValueError("Unknown episode id")
        with tempfile.TemporaryDirectory(prefix="owl-script-check-") as tmp:
            for e in selected:
                for scene in ("intro", "demo", "outro"):
                    frame(e, scene, Path(tmp) / (scene + ".png"))
                print("Script and layout validated:", e["id"], flush=True)
    except (ValueError, OSError, TypeError) as exc:
        parser.error(str(exc))
    if args.validate_only:
        return
    if not args.approved:
        parser.error("Review the script first, then check script_approved in GitHub or use --approved locally.")
    site = args.site.resolve()
    if not (site / "index.html").exists() or not (site / "lab-worker.js").exists():
        parser.error("Point --site at the built flight-lab folder with index.html and lab-worker.js")
    narrator = Narrator(args.voice)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(site)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        for episode in selected:
            destination = args.output.resolve() / episode["id"]
            if destination.exists():
                raise FileExistsError(f"Output already exists: {destination}. Choose a fresh output folder.")
            print("Recording", episode["id"], flush=True)
            with tempfile.TemporaryDirectory(prefix="owl-video-") as tmp:
                temp = Path(tmp)
                clip, validation = capture(f"http://127.0.0.1:{server.server_port}/", episode, temp)
                # No upload-ready output is created for a failed capture.
                staged = temp / "completed"
                compose(episode, clip, temp, staged, narrator)
                (staged / "flight-validation.json").write_text(json.dumps(validation, indent=2), encoding="utf-8")
                destination.parent.mkdir(parents=True, exist_ok=True)
                shutil.copytree(staged, destination)
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()

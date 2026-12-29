#!/usr/bin/env python3
"""Record the checked-out Owl Flight Lab and produce narrated vertical MP4s."""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import math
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
from voice_review import VOICES, DEFAULT_VOICE, PREVIEW_TEXT, ReviewedNarrator, create_bundle, create_continuous_bundle, GEMINI_VOICES
from episode_validation import parse_custom, validate_episode

HERE = Path(__file__).resolve().parent
PUBLIC_SITE = "https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/"
W, H, FPS = 1080, 1920, 30
VIEWPORT = {"width": 1280, "height": 720}
PANEL = (48, 382, 984, 670)
OPEN_PANEL = (24, 380, 1032, 1160)
OPEN_SECONDS = 3.2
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


def frame(episode, scene, path, screenshot=None, *, label_override=None, prompt_override=None, lesson_override=None):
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
    lesson_text = lesson_override or episode["lesson"]
    lesson_font = next((font(n, True) for n in range(37, 29, -1) if draw.textlength(lesson_text, font=font(n, True)) <= 984), None)
    if lesson_font is None:
        raise ValueError("Lesson takeaway is too wide for the Short.")
    draw.text((48, 1083), lesson_text, font=lesson_font, fill=WHITE)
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
    label = label_override or {"intro": "YOUR MISSION", "demo": "WATCH THE FLIGHT", "outro": "YOUR TURN"}[scene]
    prompt = prompt_override or {"intro": episode["intro"], "demo": episode["lesson"], "outro": episode["practice"]}[scene]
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
            start = max(0, length - elapsed)
            clip = temp / "flight.mp4"
            # Even dimensions are required by yuv420p.
            crop = [int(box[k]) // 2 * 2 for k in ("width", "height", "x", "y")]
            ffmpeg("-ss", f"{start:.3f}", "-i", raw, "-an", "-vf",
                   "crop=" + ":".join(map(str, crop)), "-c:v", "libx264", "-pix_fmt", "yuv420p",
                   "-preset", "fast", clip)
            return clip, {"status": status, "flight": state, "console": log}
        finally:
            browser.close()


# This lesson uses one official-format timed match, not two new matches.
# The slightly inset right-side position preserves the approved 4 s / 2 s
# program and keeps all four prop guards within the legal starting strip.
FAST_START = {"east_ft": 2.50, "north_ft": 0.40, "heading_deg": 0}

def capture_fast_track(url, episode, temp):
    snapshots, spans = [], []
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
                page.wait_for_function("typeof replaceSource === 'function' && programMode && sim.autonomous && sim.limit === 180")
                page.locator("#runCode").wait_for(state="visible")
                page.locator("#audioToggle").click()
                expected_code = source(episode)
                def place(shot):
                    page.locator("#placeDrone").click()
                    page.locator("#placeX").fill(str(FAST_START["east_ft"]))
                    page.locator("#placeY").fill(str(FAST_START["north_ft"]))
                    page.locator('[data-do="face-0"]').click()
                    if not page.evaluate("legalStrip(placementPoint()) && clearPlacement(placementPoint())"):
                        raise RuntimeError("The requested start is not a clear legal position.")
                    if shot:
                        page.locator("#dialog").screenshot(path=str(shot), animations="disabled")
                    page.locator("#confirmSpot").click()
                    placed = page.evaluate("({east:sim.p.x-SX,north:sim.p.y-SY,heading:degree(sim.p.yaw),legal:legalStrip(sim.p)})")
                    if not placed["legal"] or abs(placed["east"]-FAST_START["east_ft"]) > .001 or abs(placed["north"]-FAST_START["north_ft"]) > .001 or placed["heading"] != 0:
                        raise RuntimeError(f"Unexpected launch position: {placed}")
                    return placed

                place(temp / "setup.png")
                page.evaluate("(code) => replaceSource(code)", expected_code)
                page.evaluate("chooseView(3)")  # Wide follow camera for the full route.
                page.wait_for_timeout(300)
                stage = page.locator("#stage")
                box = stage.bounding_box()
                if not box or box["width"] < 250 or box["height"] < 200:
                    raise RuntimeError("Simulator viewport is not usable")
                for attempt, expected in enumerate((15,25), 1):
                    if attempt == 2:
                        place(temp / "reset.png")
                        if page.evaluate("sim.score") != 15:
                            raise RuntimeError("Reset did not preserve the first run's points.")
                    if page.evaluate("sourceText()") != expected_code:
                        raise RuntimeError("Simulator code changed before a run.")
                    page.locator("#runCode").click()
                    page.wait_for_function("""() => {
                        const s=document.querySelector('#runStatus');
                        return s.textContent.startsWith('Running') || s.classList.contains('problem');
                    }""", timeout=90000)
                    run_start = time.monotonic() - .20
                    if page.locator("#runStatus").evaluate("(e) => e.classList.contains('problem')"):
                        raise RuntimeError(page.locator("#runLog").inner_text())
                    page.wait_for_function("""() => {
                        const s=document.querySelector('#runStatus');
                        return /^(Finished|Lesson complete|Time expired|Stopped)/.test(s.textContent) || s.classList.contains('problem');
                    }""", timeout=90000)
                    status = page.locator("#runStatus").inner_text()
                    log = page.locator("#runLog").inner_text()
                    state = page.evaluate("""() => ({
                        score:sim.score, counts:{...sim.counts}, lifted:sim.lifted, hits:sim.hits,
                        stage:sim.stage, launches:sim.launches, landings:sim.landings,
                        eligible:sim.eligible, resets:sim.resets, landing:sim.landing,
                        clock:sim.time
                    })""")
                    expected_counts = {"red":attempt,"blue":attempt}
                    valid_counts = all(n == expected_counts.get(k,0) for k,n in state["counts"].items())
                    if (not status.startswith("Finished") or state["score"] != expected or not valid_counts
                            or not state["eligible"] or not state["lifted"] or state["hits"] != 0
                            or state["stage"] != "ready" or not state["launches"] or not state["landings"]
                            or state["landing"] != 0):
                        raise RuntimeError(f"Run {attempt} failed validation: {state}; {status}; {log}")
                    page.wait_for_timeout(950)
                    spans.append((run_start, time.monotonic()))
                    snapshots.append({"run":attempt,"status":status,"flight":state,"console":log})
                    stage.screenshot(path=str(temp / f"run{attempt}.png"), animations="disabled")
                    print(f"Run {attempt}: {state['score']} points, {state['hits']} hits", flush=True)
                page.locator("#endAuto").click()
                page.locator('[data-do="acceptAuto"]').click()
                page.wait_for_function("sim.done && sim.score === 25")
                page.locator("#dialog").screenshot(path=str(temp / "scorecard.png"), animations="disabled")
                capture_end = time.monotonic()
            finally:
                context.close()
            raw=Path(video.path())
            length=duration(raw)
            crop=[int(box[k])//2*2 for k in ("width","height","x","y")]
            clips=[]
            for n,(start,end) in enumerate(spans,1):
                clip=temp/f"flight{n}.mp4"
                offset=max(0,length-(capture_end-start))
                seconds=min(length-offset,end-start)
                if seconds < 6:
                    raise RuntimeError("Flight recording is unexpectedly short.")
                ffmpeg("-ss",f"{offset:.3f}","-i",raw,"-an","-t",f"{seconds:.3f}",
                       "-vf","crop="+":".join(map(str,crop)),"-c:v","libx264","-pix_fmt","yuv420p","-preset","fast",clip)
                clips.append(clip)
            return clips, {"start":FAST_START,"runs":snapshots,"score":25,"hits":0,"mode":"one timed autonomous match"}
        finally:
            browser.close()


def fast_track_narration(episode):
    # The approved episode's cue points synchronize the exact narration to the
    # map, each run, and the final scorecard. Other reviewed scripts may use
    # different wording; group complete sentences without changing any words.
    text=episode["narration"]
    a=text.find("Take off,")
    b=text.find("Reset your drone",a+1)
    if 0<a<b:
        return [episode["intro"]+" "+text[:a].strip(),text[a:b].strip(),text[b:].strip(),episode["outro"]]
    sentences=re.split(r"(?<=[.!?])\s+",text)
    if len(sentences)<3:
        return [episode["intro"],text,"",episode["outro"]]
    a=max(1,len(sentences)//3);b=max(a+1,2*len(sentences)//3)
    return [episode["intro"]+" "+" ".join(sentences[:a])," ".join(sentences[a:b])," ".join(sentences[b:]),episode["outro"]]


def scenes_for(episode, temp, clip):
    if episode["hash"] != "#skills-auto":
        return [("intro",episode["intro"],temp/"before.png",None,{}),
                ("demo",episode["narration"],temp/"before.png",clip,{}),
                ("outro",episode["outro"],temp/"after.png",None,{})]
    n=fast_track_narration(episode)
    return [
        ("intro",n[0],temp/"setup.png",None,dict(label_override="START ON THE RIGHT",
            prompt_override="2.50 ft east, 0.40 ft north. Face north (000°).",lesson_override="Set your starting position")),
        ("demo",n[1],temp/"run1.png",clip[0],dict(label_override="RUN 1 · TAKEOFF + BOTH ARCHES",
            prompt_override="5 + 5 + 5 = 15 points",lesson_override="First run: 15 points")),
        ("demo",n[2],temp/"run2.png",clip[1],dict(label_override="RUN 2 · RESET AND REPEAT",
            prompt_override="Both arches again: +10 points",lesson_override="Same code. Same starting position.")),
        ("outro",n[3],temp/"scorecard.png",None,dict(label_override="25 POINTS · ZERO COLLISIONS",
            prompt_override=episode["practice"],lesson_override="15 + 10 = 25 points")),
    ]


def opening_frame(title, path):
    """Action-first hook: title, enlarged genuine footage and a small brand line."""
    image=Image.new("RGB",(W,H),BG)
    draw=ImageDraw.Draw(image)
    draw.text((48,55),"OWL FLIGHT LAB",font=font(38,True),fill=TEAL)
    size=76
    while len(lines(draw,title,font(size,True),984))* (size+8)>236 and size>44:
        size-=2
    wrapped(draw,(48,134),title,font(size,True),984,WHITE,size+8)
    x,y,w,h=OPEN_PANEL
    draw.rectangle((x,y,x+w,y+h),fill="#050d15")
    draw.text((48,1605),"REAL SIMULATOR FOOTAGE",font=font(32,True),fill=TEAL)
    draw.text((48,1704),"Practice at Owl Flight Lab",font=font(48,True),fill=WHITE)
    image.save(path)


def action_opening(background, opening_bg, audio, output, seconds, clip, *, lead_in=.65):
    """Play genuine flight from frame zero, then reveal the instructional still.
    The audio is continuous; only the visual composition changes at OPEN_SECONDS.
    """
    if not clip or duration(clip)<1.0:
        raise ValueError("A real moving flight recording is required for the opening.")
    x,y,w,h=OPEN_PANEL
    show=min(OPEN_SECONDS,seconds)
    # Skip a fraction of a second of recording lead-in without skipping the takeoff.
    offset=min(lead_in,max(0,duration(clip)-show))
    # With portrait output, fit the entire live simulator stage without cropping the flight path.
    filters=(f"[2:v]scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2,"
             f"pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:color=0x050d15,setsar=1,fps={FPS},"
             f"tpad=stop_mode=clone:stop_duration={show:.3f}[footage];"
             f"[1:v][footage]overlay={x}:{y}[action];"
             f"[0:v][action]overlay=0:0:enable='lt(t,{show:.3f})'[v]")
    ffmpeg("-loop","1","-framerate",str(FPS),"-i",background,
           "-loop","1","-framerate",str(FPS),"-i",opening_bg,
           "-ss",f"{offset:.3f}","-i",clip,"-i",audio,
           "-filter_complex",filters,"-map","[v]","-map","3:a","-af","apad",
           "-t",f"{seconds:.3f}","-r",str(FPS),"-c:v","libx264","-threads","2",
           "-preset","fast","-crf","21","-pix_fmt","yuv420p","-c:a","aac",
           "-ar","48000","-ac","2","-b:a","128k",output)


def narration_scenes(episode):
    items=scenes_for(episode,Path("."),[None,None] if episode["hash"]=="#skills-auto" else None)
    return [(narration,"hook" if i==0 else "closing" if i==len(items)-1 else "explain")
            for i,(_,narration,shot,footage,options) in enumerate(items)]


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


def continuous_visual_durations(scenes, narrator):
    """Fit complete real flight clips by borrowing a little visual time from later stills.
    The approved continuous speech track is not retimed or edited.
    """
    planned=[(b-a)/24000 for a,b in zip(narrator.boundaries,narrator.boundaries[1:])]
    minimum=[duration(scene[3]) if scene[3] else 2.2 for scene in scenes]
    for i,scene in enumerate(scenes):
        if not scene[3] or planned[i]>=minimum[i]:
            continue
        gap=minimum[i]-planned[i]
        # Keep landing and score visible. Borrow from non-flight scenes only.
        for j in list(range(i+1,len(scenes)))+list(range(i-1,-1,-1)):
            if scenes[j][3]:
                continue
            available=max(0,planned[j]-minimum[j])
            borrow=min(available,gap)
            planned[j]-=borrow;planned[i]+=borrow;gap-=borrow
            if gap<.001:
                break
        if gap>0:
            planned[i]+=gap
    return [math.ceil(sec*FPS)/FPS for sec in planned]


def compose(episode, clip, temp, output, narrator):
    parts = []
    subtitles = []
    t = 0.0
    scenes=scenes_for(episode,temp,clip)
    continuous=narrator.continuous
    visual_durations=continuous_visual_durations(scenes,narrator) if continuous else None
    for index, (scene, narration, shot, footage, frame_options) in enumerate(scenes):
        bg, voice, part = (temp / f"scene-{index}.{ext}" for ext in ("png", "wav", "mp4"))
        frame(episode, scene, bg, shot, **frame_options)
        if narration:
            narrator.speak(narration, voice)
            audio_seconds = duration(voice)
        else:
            ffmpeg("-f","lavfi","-i","anullsrc=r=48000:cl=mono","-t","0.5",voice)
            audio_seconds = 0
        seconds = visual_durations[index] if continuous else max(audio_seconds + 0.6, duration(footage) if footage else 3.0)
        if index==0:
            opening=temp/"action-open.png"
            opening_frame(episode["hook"],opening)
            action_opening(bg,opening,voice,part,seconds,clip[0] if isinstance(clip,list) else clip,
                           lead_in=2.0 if episode["hash"]=="#skills-auto" else .65)
        else:
            segment(bg, voice, part, seconds, footage)
        parts.append(part)
        # Break long narration into readable timed phrases with proportional timing.
        words = narration.split()
        blocks = [words[i:i+7] for i in range(0, len(words), 7)]
        speech_t=narrator.boundaries[index]/24000 if continuous else t
        for block_index, block in enumerate(blocks):
            a = speech_t + audio_seconds * block_index / len(blocks)
            b = speech_t + audio_seconds * (block_index+1) / len(blocks)
            subtitles.append(f"{len(subtitles)+1}\n{timestamp(a)} --> {timestamp(b)}\n{' '.join(block)}\n")
        t += duration(part)
    playlist = temp / "parts.txt"
    playlist.write_text("".join("file '" + f.name + "'\n" for f in parts), encoding="utf-8")
    output.mkdir(parents=True, exist_ok=True)
    if continuous:
        montage=temp/"montage.mp4"
        ffmpeg("-f","concat","-safe","0","-i",playlist,"-c","copy",montage)
        ffmpeg("-i",montage,"-i",narrator.continuous_path,"-map","0:v","-map","1:a",
               "-c:v","copy","-c:a","aac","-ar","48000","-ac","2","-b:a","128k",
               "-movflags","+faststart",output/"short.mp4")
    else:
        ffmpeg("-f", "concat", "-safe", "0", "-i", playlist, "-c", "copy", "-movflags", "+faststart", output / "short.mp4")
    narrator.finish()
    (output / "narration-approval.json").write_text(json.dumps({"voice":narrator.voice,"preview_signature":narrator.signature,"audio_review":getattr(narrator,"review_mode","approved")},indent=2))
    (output / "captions.srt").write_text("\n".join(subtitles), encoding="utf-8")
    shutil.copyfile(temp / "scene-0.png", output / "cover.png")
    if episode["hash"] == "#skills-auto":
        shutil.copyfile(temp / "setup.png", output / "starting-position.png")
        shutil.copyfile(temp / "scorecard.png", output / "scorecard.png")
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
    parser.add_argument("--preview-audio", action="store_true", help="Generate reviewable narration only.")
    parser.add_argument("--approved-audio-dir", type=Path, help="Directory of the reviewed preview artifact.")
    parser.add_argument("--skip-audio-review", action="store_true", help="Render automatically using generated narration without human audio review.")
    parser.add_argument("--audio-approved", action="store_true", help="Confirm the exact generated narration was reviewed.")
    parser.add_argument("--site", type=Path, default=HERE.parent / "dist" / "flight-lab")
    parser.add_argument("--output", type=Path, default=HERE / "output")
    args = parser.parse_args()
    if args.episode in ("05-adc-promo", "06-teacher-promo", "07-quick-start", "08-headless", "09-swarm-showcase"):
        import promo
        promo.run(args)
        return
    if args.episode == "voice-preview":
        if args.validate_only:
            return
        if not args.preview_audio:
            parser.error("Choose preview mode to audition a voice.")
        create_bundle({"id":"voice-preview","title":"Narrator audition"},[(PREVIEW_TEXT,"hook")],
                      args.voice,args.output.resolve()/"voice-preview")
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
                for index,(scene, _, _, _, opts) in enumerate(scenes_for(e, Path(tmp), [None,None] if e["hash"] == "#skills-auto" else None)):
                    frame(e, scene, Path(tmp) / f"scene-{index}.png", **opts)
                print("Script and layout validated:", e["id"], flush=True)
    except (ValueError, OSError, TypeError) as exc:
        parser.error(str(exc))
    if args.validate_only:
        return
    if len(selected)!=1:
        parser.error("Select one episode for narration review or video rendering.")
    if args.preview_audio:
        episode=selected[0]
        creator=create_continuous_bundle if episode["id"]=="04-fast-track-25" and args.voice in GEMINI_VOICES else create_bundle
        creator(episode,narration_scenes(episode),args.voice,args.output.resolve()/episode["id"])
        return
    if not (args.approved and (args.audio_approved or args.skip_audio_review) and args.approved_audio_dir):
        parser.error("Approve both the script and the narration preview. Provide the exact reviewed audio bundle.")
    site = args.site.resolve()
    if not (site / "index.html").exists() or not (site / "lab-worker.js").exists():
        parser.error("Point --site at the built flight-lab folder with index.html and lab-worker.js")
    narrator = ReviewedNarrator(selected[0],narration_scenes(selected[0]),args.voice,args.approved_audio_dir / selected[0]["id"])
    narrator.review_mode = "skipped-by-request" if args.skip_audio_review else "approved"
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
                capture_fn = capture_fast_track if episode["hash"] == "#skills-auto" else capture
                clip, validation = capture_fn(f"http://127.0.0.1:{server.server_port}/", episode, temp)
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

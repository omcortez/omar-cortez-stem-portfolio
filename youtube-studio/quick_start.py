"""Record the two legal Quick Start demonstrations from the actual simulator."""
import math
import os
import time
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from render import VIEWPORT, BG, CARD, TEAL, WHITE, MUTED, duration, ffmpeg, font, wrapped


def _record_clip(ctx, page, target, start, end, box=None):
    video = page.video
    captured = time.monotonic()
    ctx.close()
    raw = Path(video.path())
    offset = max(0, duration(raw) - (captured - start))
    span = min(duration(raw) - offset, end - start)
    if span < 1:
        raise RuntimeError("Missing moving simulator footage: " + target.name)
    filt = []
    if box:
        crop = [int(box[k]) // 2 * 2 for k in ("width", "height", "x", "y")]
        filt = ["-vf", "crop=" + ":".join(map(str, crop))]
    ffmpeg("-ss", f"{offset:.3f}", "-i", raw, "-an", "-t", f"{span:.3f}",
           *filt, "-r", "30", "-c:v", "libx264", "-preset", "fast",
           "-pix_fmt", "yuv420p", target)


def _diagram(temp, motor_shot):
    # Original, deliberately schematic joystick illustration, not a recreation of the proprietary controller.
    folder = temp / "sticks-frames"
    folder.mkdir()
    image = Image.open(motor_shot).convert("RGB")
    image.thumbnail((920, 240))
    for i in range(60):
        im = Image.new("RGB", (984, 670), BG)
        d = ImageDraw.Draw(im)
        d.text((492, 34), "DOWN AND INWARD", anchor="ma", font=font(46, True), fill=WHITE)
        for x, direction in [(285, 1), (699, -1)]:
            y = 214
            d.ellipse((x-123, y-123, x+123, y+123), fill=CARD, outline="#58748b", width=5)
            d.line((x-94, y, x+94, y), fill="#30536d", width=3)
            d.line((x, y-94, x, y+94), fill="#30536d", width=3)
            u = min(1, max(0, (i-7)/22))
            u = u*u*(3-2*u)
            dx, dy = 72*direction, 72
            d.line((x, y, x+dx, y+dy), fill=TEAL, width=11)
            d.ellipse((x+dx*u-33, y+dy*u-33, x+dx*u+33, y+dy*u+33), fill=TEAL, outline=WHITE, width=3)
        d.text((492, 354), "LEFT STICK + RIGHT STICK", anchor="ma", font=font(28, True), fill=MUTED)
        d.text((492, 399), "MOTORS SPIN. DRONE STAYS DOWN.", anchor="ma", font=font(34, True), fill=TEAL)
        im.paste(image, ((984-image.width)//2, 440+(230-image.height)//2))
        im.save(folder / f"{i:03}.png")
        if i == 59:
            im.save(temp / "sticks.png")
    ffmpeg("-framerate", "20", "-i", folder / "%03d.png", "-r", "30",
           "-c:v", "libx264", "-preset", "fast", "-pix_fmt", "yuv420p", temp / "sticks.mp4")


def _rules(temp):
    im = Image.new("RGB", (984, 670), BG)
    d = ImageDraw.Draw(im)
    d.text((48, 40), "FAST TRACK GAME MANUAL", font=font(40, True), fill=TEAL)
    for top, name, rule in [(120, "PILOTING SKILLS", "3.2.2"), (290, "TEAMWORK", "5.2.2")]:
        d.rounded_rectangle((38, top, 946, top+138), 22, fill=CARD)
        d.text((68, top+20), name, font=font(44, True), fill=WHITE)
        d.text((68, top+77), "Rule " + rule, font=font(30, True), fill=TEAL)
        d.text((915, top+49), "LEGAL", anchor="ra", font=font(38, True), fill=TEAL)
    wrapped(d, (48, 476), "Spin propellers before the match. Keep the drone grounded until the start.", font(38, True), 890, WHITE, 51)
    d.text((48, 630), "games.recf.org/adc/2.0  ·  Paraphrased", font=font(25), fill=MUTED)
    im.save(temp / "rules.png")


def _compare(temp):
    # Stack the two synchronized recordings so each stays legible in a portrait short.
    # Both runs remain at recorded speed, and no real hardware timing is claimed.
    filters = (
        "[0:v]fps=30,scale=984:480:force_original_aspect_ratio=decrease:force_divisible_by=2,"
        "pad=984:480:(ow-iw)/2:(oh-ih)/2:color=0x07121d,setsar=1,tpad=stop_mode=clone:stop_duration=3,"
        "pad=984:540:0:60:color=0x142638,drawtext=text='STANDARD TAKEOFF':font='DejaVu Sans':fontsize=36:fontcolor=white:x=28:y=12[a];"
        "[1:v]fps=30,scale=984:480:force_original_aspect_ratio=decrease:force_divisible_by=2,"
        "pad=984:480:(ow-iw)/2:(oh-ih)/2:color=0x07121d,setsar=1,tpad=stop_mode=clone:stop_duration=3,"
        "pad=984:540:0:60:color=0x142638,drawtext=text='QUICK START':font='DejaVu Sans':fontsize=36:fontcolor=0x37eada:x=28:y=12[b];"
        "[a][b]vstack=inputs=2[v]"
    )
    ffmpeg("-i", temp/"normal.mp4", "-i", temp/"quick.mp4", "-filter_complex", filters,
           "-map", "[v]", "-t", "4.5", "-c:v", "libx264", "-preset", "fast",
           "-pix_fmt", "yuv420p", temp/"compare.mp4")
    ffmpeg("-ss", "1.4", "-i", temp/"compare.mp4", "-frames:v", "1", temp/"compare.png")


def capture_quick_start(url, temp):
    checks = {}
    with sync_playwright() as p:
        options = {"headless": True, "args": ["--disable-dev-shm-usage"]}
        if os.environ.get("OWL_CHROMIUM"):
            options["executable_path"] = os.environ["OWL_CHROMIUM"]
        browser = p.chromium.launch(**options)
        def make():
            ctx = browser.new_context(viewport=VIEWPORT, device_scale_factor=1,
                record_video_dir=str(temp/"raw"), record_video_size=VIEWPORT)
            return ctx, ctx.new_page()
        def skills():
            ctx, page = make()
            page.goto(url+"#skills-run", wait_until="load", timeout=60000)
            page.wait_for_function("sim.skills && !programMode && sim.limit===60")
            page.evaluate("startChoices[1]={slot:2,startDegrees:0};goField(4,'timed');chooseView(0)")
            if page.evaluate("sim.stage==='locked'"):
                page.keyboard.press("p")
            page.wait_for_function("sim.stage==='ready' && !sim.armed")
            page.wait_for_timeout(500)
            return ctx, page
        try:
            # Identical position, camera and normal-speed input for each demonstration.
            for quick in (False, True):
                ctx, page = skills()
                stage = page.locator("#stage")
                box = stage.bounding_box()
                z0 = page.evaluate("sim.p.z")
                if quick:
                    page.keyboard.press("q")
                    page.wait_for_function("sim.armed && !sim.active")
                    page.wait_for_timeout(650)
                    before = page.evaluate("({armed:sim.armed,active:sim.active,z:sim.p.z,started:sim.started,score:sim.score})")
                    assert before["armed"] and not before["active"] and not before["started"] and abs(before["z"]-z0)<.01
                    checks["skills_prelaunch"] = before
                    page.screenshot(path=str(temp/"armed.png"))
                start = time.monotonic()
                if quick:
                    page.keyboard.down("w")
                    page.wait_for_timeout(800)
                    page.keyboard.up("w")
                else:
                    page.keyboard.press("t")
                    page.wait_for_timeout(800)
                page.wait_for_timeout(750)
                page.keyboard.down("ArrowUp")
                page.wait_for_timeout(950)
                page.keyboard.up("ArrowUp")
                page.wait_for_timeout(2000)
                end = time.monotonic()
                state = page.evaluate("({stage:sim.stage,score:sim.score,z:sim.p.z,armed:sim.armed,hits:sim.hits,started:sim.started})")
                assert state["started"] and state["stage"] in ("flying", "lifting") and state["z"] > z0 + .1
                checks["skills_quick" if quick else "skills_standard"] = state
                if quick:
                    stage.screenshot(path=str(temp/"quick.png"))
                _record_clip(ctx, page, temp/("quick.mp4" if quick else "normal.mp4"), start, end, box)
            # Teamwork: preflight, actual 3-2-1 countdown, then legal throttle.
            ctx, page = make()
            page.goto(url+"teamwork/", wait_until="load", timeout=60000)
            page.locator('[data-do="crew-2"]').wait_for(state="visible")
            page.locator('[data-do="timed"]').click()
            page.wait_for_function("game.state==='preflight' && game.robot===1")
            page.locator("#quick").click()
            page.wait_for_function("sim.armed && !sim.active")
            z0 = page.evaluate("sim.p.z")
            start = time.monotonic()
            page.wait_for_timeout(500)
            page.locator("#startTimer").click()
            page.wait_for_function("game.state==='countdown'")
            page.wait_for_timeout(600)
            state = page.evaluate("({state:game.state,armed:sim.armed,active:sim.active,z:sim.p.z,elapsed:game.elapsed})")
            assert state["armed"] and not state["active"] and abs(state["z"]-z0)<.01 and state["elapsed"]==0
            checks["teamwork_countdown"] = state
            page.wait_for_function("game.state==='live'", timeout=15000)
            page.keyboard.down("w")
            page.wait_for_timeout(900)
            page.keyboard.up("w")
            page.wait_for_timeout(800)
            page.keyboard.down("ArrowUp")
            page.wait_for_timeout(950)
            page.keyboard.up("ArrowUp")
            page.wait_for_timeout(1200)
            end = time.monotonic()
            state = page.evaluate("({state:game.state,armed:sim.armed,stage:sim.stage,z:sim.p.z,elapsed:game.elapsed})")
            assert state["state"]=="live" and state["stage"] in ("flying","lifting") and state["z"]>z0+.1
            checks["teamwork_launch"] = state
            page.screenshot(path=str(temp/"team-quick.png"))
            _record_clip(ctx, page, temp/"team-quick.mp4", start, end)
        finally:
            browser.close()
    _compare(temp)
    _diagram(temp, temp/"armed.png")
    _rules(temp)
    print("Verified grounded Quick Start before timer and both launches:", checks, flush=True)
    return checks

"""Render the approved ADC promotional video with genuine simulator footage."""
import functools
import http.server
import json
import math
import shutil
import tempfile
import threading
import time
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from render import (HERE, PUBLIC_SITE, W, H, PANEL, BG, CARD, TEAL, WHITE, MUTED,
                    VIEWPORT, QuietHandler, font, wrapped, lines, source, opening_frame, action_opening,
                    duration, ffmpeg, timestamp, segment)
from voice_review import create_bundle, create_continuous_bundle, GEMINI_VOICES, ReviewedNarrator

SCRIPTS = {"05-adc-promo": HERE / "promo.json", "06-teacher-promo": HERE / "teacher-promo.json", "07-quick-start": HERE / "quick-start.json", "08-headless": HERE / "headless.json", "09-swarm-showcase": HERE / "swarm-showcase.json"}
ID = "05-adc-promo"


def frame(scene, out, shot=None):
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((48, 48, 1032, 140), radius=25, fill=CARD)
    d.text((78, 66), "OWL FLIGHT LAB", fill=TEAL, font=font(39, True))
    d.text((790, 79), "ADC", fill=MUTED, font=font(28, True))
    title = wrapped(d, (48, 185), scene["headline"], font(76, True), 984, WHITE, 85)
    if title > PANEL[1]-12:
        raise ValueError("Promotional title does not fit")
    x,y,w,h = PANEL
    d.rounded_rectangle((x-7,y-7,x+w+7,y+h+7),radius=24,fill="#284960")
    d.rectangle((x,y,x+w,y+h),fill="#050d15")
    if shot:
        pic=Image.open(shot).convert("RGB")
        pic.thumbnail((w,h),Image.Resampling.LANCZOS)
        # Upscale small genuine UI captures to the available panel.
        scale=min(w/pic.width,h/pic.height)
        if scale>1.02:
            pic=pic.resize((round(pic.width*scale),round(pic.height*scale)),Image.Resampling.LANCZOS)
        im.paste(pic,(x+(w-pic.width)//2,y+(h-pic.height)//2))
    d.rounded_rectangle((48,1125,1032,1450),radius=30,fill=CARD)
    bottom=wrapped(d,(82,1170),scene["detail"],font(52,True),916,WHITE,65)
    if bottom>1430:
        raise ValueError("Promotional detail does not fit")
    if scene.get("cta"):
        d.rounded_rectangle((48,1500,1032,1670),radius=26,fill=TEAL)
        d.text((540,1535),"PRACTICE FOR FREE",anchor="ma",font=font(51,True),fill=BG)
        d.text((540,1600),"Website link in description",anchor="ma",font=font(31,True),fill=BG)
    else:
        d.text((48,1525),"PRACTICE ANYWHERE",font=font(39,True),fill=TEAL)
    d.text((48,1715),"omcortez.github.io/",font=font(39,True),fill=WHITE)
    d.text((48,1770),"omar-cortez-stem-portfolio/flight-lab/",font=font(34),fill=MUTED)
    im.save(out)


def validate(episode_id=ID):
    data=json.loads(SCRIPTS[episode_id].read_text(encoding="utf-8"))
    assert data["id"]==episode_id and data["scenes"] and all(s["speech"].strip() for s in data["scenes"])
    with tempfile.TemporaryDirectory() as tmp:
        for i,s in enumerate(data["scenes"]):
            frame(s,Path(tmp)/f"{i}.png")
    print(f"Promo script and frame layout validated: {episode_id}",flush=True)
    return data


def capture(url, temp, *, teaching=False):
    checks={}
    example=next(e for e in json.loads((HERE/"episodes.json").read_text()) if e["id"]=="04-fast-track-25")
    code=source(example)
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=["--disable-dev-shm-usage"])
        def make():
            ctx=browser.new_context(viewport=VIEWPORT,device_scale_factor=1,accept_downloads=True,
                record_video_dir=str(temp/"raw"),record_video_size=VIEWPORT,reduced_motion="reduce")
            return ctx,ctx.new_page()
        def shot(page,name,locator=None):
            target=page.locator(locator) if locator else page
            target.screenshot(path=str(temp/(name+".png")),animations="disabled")
        def clip(ctx,page,name,start,end,box=None):
            video=page.video
            captured=time.monotonic()
            ctx.close()
            raw=Path(video.path())
            length=duration(raw)
            offset=max(0,length-(captured-start))
            span=min(length-offset,end-start)
            if span<1:
                raise RuntimeError("Missing genuine recorded footage: "+name)
            args=[]
            if box:
                crop=[int(box[k])//2*2 for k in ("width","height","x","y")]
                args=["-vf","crop="+":".join(map(str,crop))]
            ffmpeg("-ss",f"{offset:.3f}","-i",raw,"-an","-t",f"{span:.3f}",*args,
                   "-c:v","libx264","-preset","fast","-pix_fmt","yuv420p",temp/(name+".mp4"))
        try:
            ctx,page=make()
            page.goto(url+"#skills-run",wait_until="load",timeout=60000)
            page.wait_for_function("sim.skills && !programMode && sim.limit === 60")
            page.evaluate("startChoices[1]={slot:2,startDegrees:0};goField(4,'timed');chooseView(3)")
            page.wait_for_timeout(500)
            shot(page,"field","#stage")
            if teaching:
                page.locator('[data-do="lessons"]').first.click()
                page.locator("#dialog").wait_for(state="visible")
                shot(page,"lessons","#dialog")
                checks["guided_lessons"]=True
                page.locator('#dialog [data-do="close"]').first.click()
            page.locator('[data-do="skills"]').first.click()
            shot(page,"skills","#dialog")
            page.locator('#dialog [data-do="close"]').first.click()
            stage=page.locator("#stage")
            box=stage.bounding_box()
            start=time.monotonic()
            if page.evaluate("sim.stage==='locked'"):
                page.locator("#go").click()
                page.wait_for_timeout(250)
            page.locator("#go").click()
            page.wait_for_timeout(1500)
            page.keyboard.down("ArrowUp")
            page.wait_for_timeout(1100)
            page.keyboard.up("ArrowUp")
            page.wait_for_timeout(1100)
            end=time.monotonic()
            shot(page,"pilot","#stage")
            checks["piloting"]=page.evaluate("({limit:sim.limit,score:sim.score,hits:sim.hits,stage:sim.stage})")
            page.locator('[data-do="controls"]').first.click()
            shot(page,"controls","#dialog")
            clip(ctx,page,"pilot",start,end,box)
            print("Captured piloting and controls:",checks["piloting"],flush=True)

            ctx,page=make()
            page.goto(url+"#skills-auto",wait_until="load",timeout=60000)
            page.wait_for_function("typeof replaceSource === 'function' && programMode && sim.autonomous && sim.limit === 180")
            page.locator("#placeDrone").click()
            page.locator("#placeX").fill("2.50")
            page.locator("#placeY").fill("0.40")
            page.locator('[data-do="face-0"]').click()
            assert page.evaluate("legalStrip(placementPoint()) && clearPlacement(placementPoint())")
            page.locator("#confirmSpot").click()
            page.evaluate("(code) => replaceSource(code)",code)
            page.evaluate("chooseView(3)")
            page.wait_for_timeout(400)
            shot(page,"code")
            page.locator("#runCode").click()
            page.wait_for_function("document.querySelector('#runStatus').textContent.startsWith('Running') || document.querySelector('#runStatus').classList.contains('problem')",timeout=90000)
            start=time.monotonic()-.2
            page.wait_for_function("document.querySelector('#runStatus').textContent.startsWith('Finished') || document.querySelector('#runStatus').classList.contains('problem')",timeout=90000)
            page.wait_for_timeout(600)
            end=time.monotonic()
            checks["autonomous"]=page.evaluate("({limit:sim.limit,score:sim.score,hits:sim.hits,stage:sim.stage,eligible:sim.eligible})")
            if checks["autonomous"]["score"]!=15 or checks["autonomous"]["hits"]!=0 or checks["autonomous"]["stage"]!="ready":
                raise RuntimeError("Autonomous demonstration did not complete cleanly: "+str(checks["autonomous"]))
            page.locator("#dataTab").click()
            shot(page,"sensors","#dataPane")
            page.locator("#autoCard").click()
            shot(page,"scorecard","#dialog")
            page.locator('#dialog [data-do="close"]').first.click()
            page.locator("#codeTab").click()
            shot(page,"export")
            with page.expect_download(timeout=10000) as info:
                page.locator("#programFiles").select_option("save")
            info.value.save_as(temp/"demo.py")
            checks["python_export"]=((temp/"demo.py").read_text().strip()==code.strip())
            if not checks["python_export"]:
                raise RuntimeError("Downloaded code did not match editor")
            clip(ctx,page,"auto",start,end)
            print("Captured autonomous, sensors, scorecard and verified Python download:",checks["autonomous"],flush=True)

            ctx,page=make()
            page.goto(url+"teamwork/",wait_until="load",timeout=60000)
            page.locator('[data-do="crew-2"]').wait_for(state="visible")
            shot(page,"teamwork")
            checks["online_lobby"]=page.locator("#join").is_visible()
            page.locator('[data-do="practice"]').click()
            page.locator("#startTimer").wait_for(state="visible",timeout=15000)
            page.locator("#startTimer").click()
            page.wait_for_function("game.state === 'live' && game.robot === 1",timeout=15000)
            page.locator("#lift").wait_for(state="visible",timeout=10000)
            start=time.monotonic()
            page.keyboard.press("t")
            page.wait_for_timeout(4500)
            end=time.monotonic()
            shot(page,"team-practice")
            checks["teamwork_ai_practice"]=page.evaluate("({state:game.state,robot:game.robot,pilots:game.pilots.map(p=>p.stage)})")
            clip(ctx,page,"team",start,end)
            print("Captured AI teamwork practice and multiplayer lobby",flush=True)
        finally:
            browser.close()
    # Combine genuine sensors and scorecard into a single readable image.
    panels=[Image.open(temp/(n+".png")).convert("RGB") for n in ("sensors","scorecard")]
    combined=Image.new("RGB",(984,670),"#050d15")
    for i,im in enumerate(panels):
        im.thumbnail((480,650),Image.Resampling.LANCZOS)
        combined.paste(im,(i*492+(492-im.width)//2,(670-im.height)//2))
    combined.save(temp/"metrics.png")
    return checks


def compose(data,temp,dest,narrator,checks):
    dest.mkdir()
    parts=[]
    captions=[]
    t=0.
    for i,scene in enumerate(data["scenes"]):
        bg,voice,part=(temp/f"scene-{i}.{ext}" for ext in ("png","wav","mp4"))
        frame(scene,bg,temp/(scene["shot"]+".png"))
        narrator.speak(scene["speech"],voice)
        seconds=duration(voice)
        footage=temp/(scene["clip"]+".mp4") if scene.get("clip") else None
        # Make the online room options visible at the start of the teamwork scene,
        # then cut to the actual practice footage.
        if scene.get("clip")=="team":
            still=temp/"team-intro.mp4"
            ffmpeg("-loop","1","-i",temp/"teamwork.png","-t","2.2","-r","30","-c:v","libx264","-pix_fmt","yuv420p",still)
            footage=temp/"team-montage.mp4"
            ffmpeg("-i",still,"-i",temp/"team.mp4","-filter_complex",
                   "[0:v]fps=30,scale=1280:720,setsar=1[a];[1:v]fps=30,scale=1280:720,setsar=1[b];[a][b]concat=n=2:v=1:a=0[v]",
                   "-map","[v]","-c:v","libx264","-pix_fmt","yuv420p",footage)
        scene_seconds=math.ceil(seconds*30)/30 if narrator.continuous else max(2.0,seconds+.22)
        if i==0:
            opening=temp/"action-open.png"
            opening_frame(scene["headline"],opening)
            action_opening(bg,opening,voice,part,scene_seconds,temp/("wave.mp4" if data["id"]=="09-swarm-showcase" else "compare.mp4" if data["id"] in ("07-quick-start","08-headless") else "pilot.mp4"), lead_in=0 if data["id"] in ("07-quick-start","08-headless","09-swarm-showcase") else .65)
        else:
            segment(bg,voice,part,scene_seconds,footage)
        parts.append(part)
        words=scene["speech"].split()
        clusters=[words[j:j+7] for j in range(0,len(words),7)]
        for j,cluster in enumerate(clusters):
            a=t+seconds*j/len(clusters);b=t+seconds*(j+1)/len(clusters)
            captions.append(f"{len(captions)+1}\n{timestamp(a)} --> {timestamp(b)}\n{' '.join(cluster)}\n")
        t+=duration(part)
        print(f"Rendered promo scene {i+1}: {duration(part):.1f}s",flush=True)
    playlist=temp/"parts.txt"
    playlist.write_text("".join("file '"+p.name+"'\n" for p in parts))
    if narrator.continuous:
        montage=temp/"montage.mp4"
        ffmpeg("-f","concat","-safe","0","-i",playlist,"-c","copy",montage)
        # Use the original, approved whole WAV, not the individual timing slices.
        ffmpeg("-i",montage,"-i",narrator.continuous_path,"-map","0:v","-map","1:a",
               "-c:v","copy","-c:a","aac","-ar","48000","-ac","2","-b:a","128k",
               "-movflags","+faststart",dest/"short.mp4")
    else:
        ffmpeg("-f","concat","-safe","0","-i",playlist,"-c","copy","-movflags","+faststart",dest/"short.mp4")
    narrator.finish()
    (dest/"narration-approval.json").write_text(json.dumps({"voice":narrator.voice,"preview_signature":narrator.signature,"audio_review":getattr(narrator,"review_mode","approved")},indent=2))
    (dest/"captions.srt").write_text("\n".join(captions))
    shutil.copyfile(temp/"scene-0.png",dest/"cover.png")
    if (temp/"demo.py").is_file():
        shutil.copyfile(temp/"demo.py",dest/"demo.py")
    shutil.copyfile(SCRIPTS[data["id"]],dest/"approved-script.json")
    (dest/"capture-validation.json").write_text(json.dumps(checks,indent=2))
    description=data.get("description","Practice for the Aerial Drone Competition from home! Owl Flight Lab is a free independent educational simulator.")
    (dest/"upload.txt").write_text("TITLE\n"+data["title"]+"\n\nDESCRIPTION\n"+description+" "
        "Train for piloting, autonomous and teamwork challenges, experiment with simulated sensors, and export your Python code. "
        "Online rooms are in beta. Test compatible code on physical hardware before competing.\n\n"
        "Try Owl Flight Lab: "+PUBLIC_SITE+"\nPython for Robolink: https://codrone.robolink.com/edu/python/\n\n"
        "Narration: computer-generated neural voice. Not affiliated with Robolink or the REC Foundation.\n\n"
        "TAGS\nAerial Drone Competition, ADC, CoDrone EDU, Fast Track, Python, Owl Flight Lab, drone teachers, STEM education\n")
    if data["id"]=="07-quick-start":
        (dest/"upload.txt").write_text("TITLE\n"+data["title"]+"\n\nDESCRIPTION\n"+description+
            "\n\nPractice for free: "+PUBLIC_SITE+
            "\nIn Pilot mode: Q to arm, W to lift after the start.\n"
            "Robolink support: https://help.robolink.com/article/x56jsrb18d-my-co-drone-edu-controller-screen-says-motion-calibrating-when-i-try-to-take-off\n"
            "Narration: computer-generated neural voice. Independent educational simulator, not affiliated with Robolink or RECF.\n\n"
            "TAGS\nAerial Drone Competition, ADC, CoDrone EDU, Fast Track, Quick Start, piloting skills, teamwork, Owl Flight Lab\n")
    if data["id"]=="08-headless":
        (dest/"upload.txt").write_text("TITLE\n"+data["title"]+"\n\nDESCRIPTION\n"+description+
            "\n\nPractice for free: "+PUBLIC_SITE+
            "\nNarration: computer-generated neural voice. Independent educational simulator, not affiliated with Robolink or RECF.\n\n"
            "TAGS\nAerial Drone Competition, ADC, CoDrone EDU, Headless Mode, Fast Track, piloting skills, teamwork, Owl Flight Lab\n")
    if data["id"]=="09-swarm-showcase":
        (dest/"upload.txt").write_text("TITLE\n"+data["title"]+"\n\nDESCRIPTION\n"+description+
            "\n\nTry Swarm Lab for free: "+PUBLIC_SITE+"#swarm"+
            "\nNarration: computer-generated neural voice.\n\nTAGS\nCoDrone EDU, drone swarm, drone light show, Python programming, STEM education, Owl Flight Lab\n")
    print(f"Finished {data['id']}: {duration(dest/'short.mp4'):.1f}s, voice={narrator.voice}",flush=True)


def run(args):
    data=validate(args.episode)
    episode_id=data["id"]
    if args.validate_only:
        return
    speeches=[(s["speech"],"hook" if i==0 else "closing" if i==len(data["scenes"])-1 else "explain")
              for i,s in enumerate(data["scenes"])]
    if args.preview_audio:
        creator=create_continuous_bundle if args.voice in GEMINI_VOICES else create_bundle
        creator(data,speeches,args.voice,args.output.resolve()/episode_id)
        return
    if not (args.approved and (args.audio_approved or args.skip_audio_review) and args.approved_audio_dir):
        raise ValueError("Approve the exact script and narration preview before rendering.")
    narrator=ReviewedNarrator(data,speeches,args.voice,args.approved_audio_dir/episode_id)
    narrator.review_mode="skipped-by-request" if args.skip_audio_review else "approved"
    site=args.site.resolve()
    dest=args.output.resolve()/episode_id
    if dest.exists():
        raise FileExistsError(dest)
    if not (site/"teamwork"/"index.html").is_file():
        raise FileNotFoundError("Teamwork site missing from build")
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(QuietHandler,directory=str(site)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with tempfile.TemporaryDirectory(prefix="owl-promo-") as tmp:
            temp=Path(tmp)
            if episode_id=="07-quick-start":
                from quick_start import capture_quick_start
                checks=capture_quick_start(f"http://127.0.0.1:{server.server_port}/",temp)
            elif episode_id=="08-headless":
                from headless import capture_headless
                checks=capture_headless(f"http://127.0.0.1:{server.server_port}/",temp)
            elif episode_id=="09-swarm-showcase":
                from swarm_showcase import capture_swarm_showcase
                checks=capture_swarm_showcase(f"http://127.0.0.1:{server.server_port}/",temp)
            else:
                checks=capture(f"http://127.0.0.1:{server.server_port}/",temp,teaching=episode_id=="06-teacher-promo")
            staging=temp/"completed"
            compose(data,temp,staging,narrator,checks)
            dest.parent.mkdir(parents=True,exist_ok=True)
            shutil.copytree(staging,dest)
    finally:
        server.shutdown()
        server.server_close()

"""Record matching manual steering inputs and verify their observed travel direction."""
import math
import time
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from quick_start import _record_clip
from render import VIEWPORT, BG, CARD, WHITE, TEAL, MUTED, font, ffmpeg


def _comparison(temp, checks):
    # Both recordings are unchanged-speed genuine footage. Their labels follow measured travel.
    f = (
        "[0:v]fps=30,scale=984:470:force_original_aspect_ratio=decrease:force_divisible_by=2,"
        "pad=984:470:(ow-iw)/2:(oh-ih)/2:color=0x07121d,setsar=1,tpad=stop_mode=clone:stop_duration=4,"
        "pad=984:540:0:70:color=0x142638,drawtext=text='NORMAL  |  FORWARD = EAST':font='DejaVu Sans':fontsize=31:fontcolor=white:x=24:y=18[a];"
        "[1:v]fps=30,scale=984:470:force_original_aspect_ratio=decrease:force_divisible_by=2,"
        "pad=984:470:(ow-iw)/2:(oh-ih)/2:color=0x07121d,setsar=1,tpad=stop_mode=clone:stop_duration=4,"
        "pad=984:540:0:70:color=0x142638,drawtext=text='HEADLESS  |  FORWARD = NORTH':font='DejaVu Sans':fontsize=31:fontcolor=0x42f2da:x=24:y=18[b];"
        "[a][b]vstack=inputs=2[v]"
    )
    ffmpeg("-i",temp/"normal.mp4","-i",temp/"headless.mp4","-filter_complex",f,
           "-map","[v]","-t","4.5","-c:v","libx264","-preset","fast","-pix_fmt","yuv420p",temp/"compare.mp4")
    # A map from the actual measured displacement, with an identical north-up reference.
    img=Image.new("RGB",(984,670),BG); d=ImageDraw.Draw(img)
    d.text((492,24),"SAME STICK INPUT: FORWARD",anchor="ma",font=font(40,True),fill=WHITE)
    for j,(key,label,color) in enumerate((("normal","NORMAL",WHITE),("headless","HEADLESS",TEAL))):
        x=25+j*480
        d.rounded_rectangle((x,104,x+454,641),22,fill=CARD)
        d.text((x+227,124),label,anchor="ma",font=font(36,True),fill=color)
        ox,oy=x+177,443
        for k in range(-2,3):
            d.line((ox+k*56,210,ox+k*56,545),fill="#30485c",width=2)
            d.line((x+42,oy+k*56,x+416,oy+k*56),fill="#30485c",width=2)
        d.text((ox,193),"N",anchor="ma",font=font(30,True),fill=MUTED)
        d.text((x+408,oy-13),"E",anchor="ma",font=font(30,True),fill=MUTED)
        # Real observed delta, scaled equally between runs.
        dx,dy=checks[key]["dx"],checks[key]["dy"]
        scale=min(62,157/max(abs(checks["normal"]["dx"]),abs(checks["headless"]["dy"]),1))
        ex,ey=ox+dx*scale,oy-dy*scale
        d.line((ox,oy,ex,ey),fill=color,width=12)
        angle=math.atan2(ey-oy,ex-ox)
        d.polygon([(ex,ey),(ex-33*math.cos(angle-.47),ey-33*math.sin(angle-.47)),(ex-33*math.cos(angle+.47),ey-33*math.sin(angle+.47))],fill=color)
        # Nose marker points east at the origin and endpoint.
        for px,py in ((ox,oy),(ex,ey)):
            d.ellipse((px-15,py-15,px+15,py+15),fill=BG,outline=color,width=4)
            d.polygon([(px+22,py),(px+5,py-8),(px+5,py+8)],fill="#ffbd68")
        d.text((x+227,574),"NOSE FACES EAST",anchor="ma",font=font(26,True),fill="#ffbd68")
        d.text((x+227,609),("TRAVEL EAST" if key=="normal" else "TRAVEL NORTH"),anchor="ma",font=font(25,True),fill=color)
    img.save(temp/"compare.png")


def capture_headless(url,temp):
    checks={}
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=["--disable-dev-shm-usage"])
        def make():
            ctx=browser.new_context(viewport=VIEWPORT,device_scale_factor=1,
                record_video_dir=str(temp/"raw"),record_video_size=VIEWPORT)
            return ctx,ctx.new_page()
        def east(page):
            page.keyboard.down("d")
            try:
                page.wait_for_function("sim.p.yaw > 1.34 && sim.p.yaw < 2",timeout=15000)
            finally:
                page.keyboard.up("d")
            page.wait_for_timeout(500)
            yaw=page.evaluate("sim.p.yaw*180/Math.PI")
            if not 72 < yaw < 110:
                raise AssertionError("Unexpected yaw: "+str(yaw))
            return yaw
        def forward(page,hold=1100):
            start=page.evaluate("({x:sim.p.x,y:sim.p.y,z:sim.p.z,heading:sim.p.yaw*180/Math.PI,headless:sim.headless})")
            page.keyboard.down("ArrowUp")
            page.wait_for_timeout(hold)
            page.keyboard.up("ArrowUp")
            page.wait_for_timeout(650)
            end=page.evaluate("({x:sim.p.x,y:sim.p.y,z:sim.p.z,heading:sim.p.yaw*180/Math.PI,headless:sim.headless,hits:sim.hits,stage:sim.stage,reference:sim.launchHeading*180/Math.PI})")
            return {**end,"dx":end["x"]-start["x"],"dy":end["y"]-start["y"],"start":start}
        def confirm(row,headless):
            assert row["headless"]==headless and row["stage"]=="flying" and row["hits"]==0, row
            assert abs(row["reference"])<5 and 72<row["heading"]<110, row
            if headless:
                assert row["dy"]>1 and abs(row["dx"])<.40*row["dy"], row
            else:
                assert row["dx"]>1 and abs(row["dy"])<.50*row["dx"], row
        try:
            # Actual Fast Track field, same north-facing start, speed and yaw for each run.
            for headless in (False,True):
                name="headless" if headless else "normal"
                ctx,page=make()
                page.goto(url+"#skills-run",wait_until="load",timeout=60000)
                page.wait_for_function("sim.skills && !programMode")
                page.evaluate("startChoices[1]={slot:1,startDegrees:0};goField(4,'timed');chooseView(5);sim.setSpeed(2)")
                if page.evaluate("sim.stage==='locked'"):
                    page.keyboard.press("p")
                page.wait_for_function("sim.stage==='ready'")
                if headless:
                    page.locator('[data-do="gear"]').first.click()
                    page.locator('#dialog [data-do="headless"]').click()
                    page.wait_for_function("sim.headless")
                    page.locator("#dialog").screenshot(path=str(temp/"settings.png"))
                    page.locator('#dialog [data-do="close"]').first.click()
                page.wait_for_timeout(350)
                page.keyboard.press("t")
                page.wait_for_function("sim.stage==='flying'",timeout=15000)
                page.wait_for_timeout(300)
                east(page)
                stage=page.locator("#stage")
                box=stage.bounding_box()
                start=time.monotonic()
                row=forward(page,1100)
                confirm(row,headless)
                checks[name]=row
                page.wait_for_timeout(2300)
                end=time.monotonic()
                stage.screenshot(path=str(temp/(name+".png")))
                _record_clip(ctx,page,temp/(name+".mp4"),start,end,box)
            # Teamwork preflight toggle and movement, demonstrating the same fixed reference.
            ctx,page=make()
            page.goto(url+"teamwork/",wait_until="load",timeout=60000)
            page.locator('[data-do="crew-2"]').wait_for(state="visible")
            page.locator('[data-do="practice"]').click()
            page.wait_for_function("game.state==='preflight' && game.robot===1")
            page.locator("#compass").click()
            page.wait_for_function("sim.headless")
            page.screenshot(path=str(temp/"team.png"))
            page.locator("#startTimer").click()
            page.wait_for_function("game.state==='live'",timeout=15000)
            start=time.monotonic()
            page.keyboard.press("t")
            page.wait_for_function("sim.stage==='flying'",timeout=15000)
            east(page)
            row=forward(page,650)
            confirm(row,True)
            checks["teamwork"]=row
            page.wait_for_timeout(1200)
            end=time.monotonic()
            _record_clip(ctx,page,temp/"team-headless.mp4",start,end)
            # Built-in lesson, using the user-facing lesson's real heading and instructions.
            ctx,page=make()
            page.goto(url,wait_until="load",timeout=60000)
            page.wait_for_function("typeof goField==='function'")
            page.evaluate("let i=lessons.findIndex(l=>l.name==='Headless piloting');if(i<0)throw Error('Missing headless lesson');goField(lessons[i].field,'practice',i);chooseView(3)")
            page.wait_for_function("sim.guide && sim.guide.name==='Headless piloting' && sim.headless")
            page.screenshot(path=str(temp/"lesson.png"))
            box=page.locator("#stage").bounding_box()
            start=time.monotonic()
            page.keyboard.press("t")
            page.wait_for_function("sim.stage==='flying'",timeout=15000)
            east(page)
            row=forward(page,900)
            # School units are meters; confirm actual positive northward displacement.
            confirm(row,True)
            checks["lesson"]=row
            page.wait_for_timeout(1200)
            end=time.monotonic()
            _record_clip(ctx,page,temp/"lesson.mp4",start,end,box)
        finally:
            browser.close()
    _comparison(temp,checks)
    print("Verified headless directional tests:",checks,flush=True)
    return checks

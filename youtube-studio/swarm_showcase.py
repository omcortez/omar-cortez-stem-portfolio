"""Capture real multi-drone Python examples from the Swarm Lab website."""
import time
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright
from quick_start import _record_clip
from render import VIEWPORT, ffmpeg


def _montage(temp, names, output, spans=None):
    spans=spans or [None]*len(names)
    args=[]
    filters=[]
    for i,(name,span) in enumerate(zip(names,spans)):
        args+=["-i",temp/(name+".mp4")]
        f=f"[{i}:v]fps=30,scale=1280:720:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=0x050d15,setsar=1"
        if span: f+=f",trim=duration={span},setpts=PTS-STARTPTS"
        filters.append(f+f"[v{i}]")
    filters.append("".join(f"[v{i}]" for i in range(len(names)))+f"concat=n={len(names)}:v=1:a=0[v]")
    ffmpeg(*args,"-filter_complex",";".join(filters),"-map","[v]","-c:v","libx264","-preset","fast","-pix_fmt","yuv420p",temp/(output+".mp4"))


def capture_swarm_showcase(url,temp):
    checks={}
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=["--disable-dev-shm-usage"])
        def make():
            ctx=browser.new_context(viewport=VIEWPORT,device_scale_factor=1,accept_downloads=True,
                record_video_dir=str(temp/"raw"),record_video_size=VIEWPORT)
            return ctx,ctx.new_page()
        def setup(page,shape="ring",record_ui=False):
            page.goto(url+"#swarm",wait_until="load",timeout=60000)
            page.locator('#dialog [data-do="count-10"]').wait_for(state="visible",timeout=15000)
            page.locator('#dialog [data-do="count-10"]').click()
            assert page.evaluate("swDraft.length===10")
            if record_ui:
                page.locator("#dialog").screenshot(path=str(temp/"count.png"))
            page.locator('#dialog [data-do="arrange"]').click()
            page.locator('#dialog [data-do="shape-ring"]').wait_for(state="visible")
            if record_ui:
                start=time.monotonic()
                box=page.locator("#dialog").bounding_box()
                presets={}
                for mode in ("line","grid","vee","ring"):
                    page.locator('#dialog [data-do="shape-'+mode+'"]').click()
                    page.wait_for_timeout(650)
                    presets[mode]=page.evaluate("({pads:swDraft.map(p=>[...p]),problem:swarmProblem(swDraft)})")
                    assert len(presets[mode]["pads"])==10 and not presets[mode]["problem"]
                checks["formations"]=presets
                page.wait_for_timeout(650)
                end=time.monotonic()
                page.locator("#dialog").screenshot(path=str(temp/"formation.png"))
                return start,end,box
            page.locator('#dialog [data-do="shape-'+shape+'"]').click()
            assert page.evaluate("!swarmProblem(swDraft) && swDraft.length===10")
            page.locator('#dialog [data-do="swLaunch"]').click()
            page.wait_for_function("programMode && sim.swarm && sim.fleet.length===10",timeout=15000)
            assert page.evaluate("sim.fleet.every(d=>d.light.rgb.every(v=>v===255))")
        def state(page):
            return page.evaluate('''({time:sim.time,airborne:sim.fleet.filter(d=>d.active).length,
                heights:sim.fleet.map(d=>d.p.z),colors:sim.fleet.map(d=>d.light.rgb),
                positions:sim.fleet.map(d=>({x:d.p.x,y:d.p.y,z:d.p.z})),
                hits:sim.fleet.map(d=>d.hits),overlap:sim.near||[],
                status:document.querySelector("#runStatus").textContent})''')
        def finished(page):
            page.wait_for_function("document.querySelector('#runStatus').textContent.startsWith('Finished') || document.querySelector('#runStatus').classList.contains('problem')",timeout=90000)
            v=state(page)
            if not v["status"].startswith("Finished") or v["airborne"]!=0:
                raise AssertionError("Swarm program failed: "+str(v)+" "+page.locator("#runLog").inner_text())
            if any(v["hits"]) or v["overlap"]:
                raise AssertionError("Unexpected swarm contact: "+str(v))
            return v
        try:
            ctx,page=make()
            start,end,box=setup(page,record_ui=True)
            _record_clip(ctx,page,temp/"formation.mp4",start,end,box)
            # Every example is executed through the site's own Python worker and checked at runtime.
            for name,sample,shape,condition,span in (
                ("wave",3,"ring","sim.fleet.some(d=>d.light.rgb.some(v=>v!==255)) && Math.max(...sim.fleet.map(d=>d.p.z))-Math.min(...sim.fleet.map(d=>d.p.z))>.07",5.3),
                ("color",2,"grid","new Set(sim.fleet.map(d=>d.light.rgb.join(','))).size>1",5.0),
                ("stair",5,"line","Math.max(...sim.fleet.map(d=>d.p.z))-Math.min(...sim.fleet.map(d=>d.p.z))>.14",4.6),
                ("two-teams",7,"vee","new Set(sim.fleet.map(d=>d.light.rgb.join(','))).size>1",4.6),
            ):
                ctx,page=make()
                setup(page,shape=shape)
                page.locator("#samples").select_option(str(sample))
                page.wait_for_function("sourceText().includes('swarm.takeoff()')")
                if name=="wave":
                    # Genuine editor content from the selected built-in Python program.
                    page.evaluate("if(editor){editor.scrollIntoView({line:10,ch:0},50);editor.refresh()}")
                    page.locator("#editorMount").screenshot(path=str(temp/"code.png"))
                page.locator("#showStage").click()
                page.wait_for_function("document.body.classList.contains('showStage')")
                page.locator("#stageRun").click()
                page.wait_for_function("document.querySelector('#runStatus').textContent.startsWith('Running') || document.querySelector('#runStatus').classList.contains('problem')",timeout=90000)
                if page.locator("#runStatus").evaluate("n=>n.classList.contains('problem')"):
                    raise AssertionError("Python startup failed: "+page.locator("#runLog").inner_text())
                page.wait_for_function("("+condition+") && sim.fleet.filter(d=>d.active).length===10 || document.querySelector('#runStatus').classList.contains('problem')",timeout=90000)
                before=state(page)
                assert before["airborne"]==10 and not any(before["hits"]), before
                start=time.monotonic()
                page.wait_for_timeout(700)
                mid=state(page)
                page.locator("#stage").screenshot(path=str(temp/(name+".png")))
                page.wait_for_timeout(max(0,(span-.7)*1000))
                end=time.monotonic()
                after=finished(page)
                checks[name]={"sample":sample,"shape":shape,"flight":before,"mid":mid,"finished":after}
                print(name,"10 drones flew; program completed:",after["status"],flush=True)
                box=page.locator("#stage").bounding_box()
                _record_clip(ctx,page,temp/(name+".mp4"),start,end,box)
        finally:
            browser.close()
    # A montage of unaltered-speed actual examples, using only the recorded clips.
    _montage(temp,["color","wave","stair"],"effects")
    _montage(temp,["two-teams","wave","color"],"finale")
    print("Verified four completed ten-drone Python examples and four formation presets.",flush=True)
    return checks

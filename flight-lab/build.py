"""Build a static site. No network or npm needed. See the published python/NOTICE.txt."""
from pathlib import Path
import json
folder=Path(__file__).resolve().parent
dist=folder/"dist" if (folder/"dist").is_dir() else folder.parent/"dist"/"flight-lab"
dist.mkdir(exist_ok=True,parents=True)
def read(file):
    return (folder/file).read_text(encoding="utf-8")
def scripts(names):
    return "\n".join(read(name+".js") for name in names.split())
common="flight school skills edu swarm-core pick-core "
worker='"use strict";\n'+scripts(common+"link swarm-radio")+"\n"
for variable,src in [("API_SOURCE","edu_api.py"),("PID_SOURCE",dist/"python/pid.py")]:
    worker+="const "+variable+"="+json.dumps(read(src)+("\n"+read("swarm_api.py") if variable=="API_SOURCE" else ""))+";\n"
(dist/"lab-worker.js").write_text(worker+read("pyworker.js"),encoding="utf-8")
js=scripts(common+"camera hall drone skills-view icons input hud launch curriculum menus examples program color-ui studio playback match swarm-samples swarm-view swarm-ui skills-clock skills-replay review-ui skills-review pick-view pick-ui main")
assert "function initStudio()" in js and "function playTimeline(" in js and "function updateSensors()" in js
html=read("layout.html").replace("<!--REVIEW-->",read("review.html")).replace("/*STYLES*/",read("style.css")+"\n"+read("program.css")+"\n"+read("swarm.css")+"\n"+read("skills-round.css")+"\n"+read("review.css")+"\n"+read("pick.css")).replace("/*CODE*/",js)
(dist/"index.html").write_text(html,encoding="utf-8")

# Independent Teamwork route keeps Python, the editor and Swarm Lab out of the
# classroom match. PeerJS is bundled locally and only loaded by room participants.
team=dist/"teamwork"
team.mkdir(exist_ok=True)
teamcode=scripts("flight skills edu camera hall drone skills-view icons input team-core team-ai team-view team-room team-replay team-ui review-ui team-review")
teamhtml=read("teamwork.html").replace("<!--REVIEW-->",read("review.html")).replace("/*STYLES*/",read("teamwork.css")+read("review.css")).replace("/*CODE*/",teamcode)
(team/"index.html").write_text(teamhtml,encoding="utf-8")

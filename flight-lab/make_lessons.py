"""Regenerate the printed and fillable lessons with ReportLab and Node.js."""
from pathlib import Path
import json, os, math, subprocess
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF
from reportlab.graphics.barcode.qr import QrCodeWidget
from lesson_text import logs
folder=Path(__file__).parent.resolve()
os.chdir(folder)
info=json.loads(subprocess.check_output(["node","-e",'''const fs=require("fs");eval(["flight","school"].map(f=>fs.readFileSync(f+".js","utf8")).join("\\n")+"\\nconsole.log(JSON.stringify(syllabus.map(id=>({id,unit:lessonGroups.find(g=>g[1].includes(id))[0],...lessons[id-1]}))))")''']))
dist=folder/"dist" if (folder/"dist").is_dir() else folder.parent/"dist"/"flight-lab"
out=dist/"lessons"
out.mkdir(exist_ok=True,parents=True)
assert len(info)==len(logs)
url=os.getenv("FLIGHT_URL","https://omcortez.github.io/omar-cortez-stem-portfolio/flight-lab/").rstrip('/')+'/'
for name,w in [('R','400Regular'),('B','700Bold')]:
    path=Path(os.getenv("INTER_DIR","/usr/share/fonts/truetype/artifacts/inter"))/("Inter_"+w+".ttf")
    if path.exists():fm.registerFont(TTFont(name,str(path)))
if 'R' not in fm.getRegisteredFontNames():
    fm.registerFontFamily("Helvetica",normal="Helvetica",bold="Helvetica-Bold")
    fm.registerFont(fm.Font("R","Helvetica","WinAnsiEncoding"))
    fm.registerFont(fm.Font("B","Helvetica-Bold","WinAnsiEncoding"))
ink="#102A43";sub="#3F5A70";teal="#006D68";mint="#6BF1D2";mist="#EBF5F6";pale="#F4F7FA";rule="#BDCFCF";white="#FFFFFF";red="#C63943";blue="#215DA8";amber="#965304"
C=HexColor
def text(x,y,msg,size=10,b=False,col=ink,align="left"):
    font="B" if b else "R"
    c.setFillColor(C(col));c.setFont(font,size)
    getattr(c,{'left':'drawString','right':'drawRightString','center':'drawCentredString'}[align])(x,y,msg)
def wrap(x,y,msg,width,size=10.8,gap=15,col=ink,limit=2,b=False):
    rows=simpleSplit(msg,"B" if b else "R",size,width)
    assert len(rows)<=limit, (msg,rows)
    for j,v in enumerate(rows):text(x,y-gap*j,v,size,b,col)
    return y-len(rows)*gap
def rect(x,y,w,h,col,r=0):
    c.setFillColor(C(col));c.roundRect(x,y,w,h,r,fill=1,stroke=0)
def line(x,y,a,b,col=rule,w=.7):
    c.setStrokeColor(C(col));c.setLineWidth(w);c.line(x,y,a,b)
def dot(x,y,r,col):
    c.setFillColor(C(col));c.circle(x,y,r,fill=1,stroke=0)
def field(key,x,y,w,h=20,multi=False):
    c.acroForm.textfield(name=tag+"_"+key,tooltip=key.replace("_"," "),x=x,y=y,width=w,height=h,borderWidth=0,fillColor=C(pale),textColor=C(ink),fontSize=10,maxlen=int(w/6)*(max(1,int(h/14)) if multi else 1),fieldFlags="multiline" if multi else "")
    line(x,y,x+w,y)
def head(title,category,path,ref):
    global tag
    tag=ref
    c.bookmarkPage(ref);c.addOutlineEntry(title,ref)
    rect(0,715,612,77,ink)
    text(38,763,"OWL FLIGHT LAB    /    "+category,9,True,mint)
    text(37,731,title,23,True,white)
    qr=QrCodeWidget(url+path,barWidth=61,barHeight=61,barBorder=3)
    d=Drawing(61,61);d.add(qr)
    rect(513,723,61,61,white,3);renderPDF.draw(d,c,513,723)
    c.linkURL(url+path,(512,722,575,785),relative=0)
    text(38,689,"PILOT",8.5,True,sub);field("pilot",74,683,184)
    text(275,689,"DATE",8.5,True,sub);field("date",308,683,101)
    rect(431,682,143,23,teal,5);text(502,689,"Open in Flight Lab",10,True,white,"center")
    c.linkURL(url+path,(431,682,574,705),relative=0)
def footer(caption):
    line(38,42,574,42)
    text(38,25,"OWL FLIGHT LAB    /    "+caption,8.2,True,teal)
    text(574,25,"Scan the code or tap Open in Flight Lab.",8.4,False,sub,"right")
    c.showPage()
def heading(y,title):
    text(38,y,title,13,True);line(38+fm.stringWidth(title,"B",13)+14,y+4,574,y+4)
def trials(y,cols,widths,n=3):
    start=y-27;rect(38,start,536,22,ink,3)
    x=38
    for j,(name,w) in enumerate(zip(cols,widths)):
        text(x+7,start+7,name,9,True,white)
        for i in range(n):
            h=start-27*(i+1)
            if not j:text(x+10,h+8,str(i+1),10,True,teal)
            else:field(name.replace(" ","_")+str(i+1),x+2,h+1,w-5,23)
        x+=w
def arrow(x,y,u,v,col=teal):
    line(x,y,u,v,col,1.8);a=math.atan2(v-y,u-x)
    for t in [a-.55,a+.55]:line(u,v,u-6*math.cos(t),v-6*math.sin(t),col,1.6)
def sketch(i,x,y):
    if i>=24:
        colors=[red,"#077B56",blue]
        if i==24:
            for j,col in enumerate(colors):
                u=x+17+39*j
                dot(u,y+35,15,col)
                text(u,y+31,"RGB"[j],10,True,white,"center")
                text(u,y+8,["Red","Green","Blue"][j],8,True,ink,"center")
        else:
            for j,col in enumerate(colors):
                u=x+16+40*j
                dot(u,y+52,10,col)
                text(u,y+49,("ABC"[j] if i==26 else ["A","C","H"][j]),9,True,white,"center")
                if i==26:
                    rect(u-9,y+15,18,18,col,3)
                    text(u,y+21,str(j+1),8.5,True,white,"center")
                else:text(u,y+26,["Land","Deliver","Stay"][j],8,True,ink,"center")
            rect(x+44,y-5,24,14,ink,4)
            text(x+56,y-1,"H",8,True,white,"center")
        return
    # Small route diagrams use normalized coordinates, separate from the measured field plan.
    tracks={1:[(.15,.22),(.15,.8),(.82,.8),(.82,.22)],2:[(.1,.55),(.51,.55),(.9,.55)],
        3:[(.25,.2),(.5,.85),(.75,.2)],4:[(.12,.23),(.5,.88),(.89,.45)],5:[(.1,.25),(.85,.25)],
        6:[(.15,.37),(.5,.83),(.85,.37)],7:[(.5,.12),(.13,.85),(.5,.35),(.87,.85),(.5,.12)],
        8:[(.5,.08),(.12,.45),(.33,.91),(.67,.91),(.88,.45)],9:[(.15,.6),(.85,.6),(.15,.32)],
        10:[(.25,.2),(.25,.83)],11:[(.08,.5),(.46,.5),(.9,.5)],12:[(.05,.5),(.24,.5),(.43,.5),(.62,.5),(.81,.5),(.99,.5)],
        13:[(.03,.2),(.24,.2),(.51,.7),(.71,.9),(.97,.36)],14:[(.5,.03),(.13,.31),(.87,.93),(.13,.93),(.87,.31),(.5,.03)],
        15:[(.5,.08),(.1,.5),(.5,.92),(.9,.5),(.5,.08)],16:[(.22,.11),(.22,.9),(.78,.9),(.78,.11),(.22,.11)],
        17:[(.08,.82),(.92,.82),(.08,.5),(.92,.2)],18:[(.43,.06),(.43,.24),(.43,.48),(.84,.7),(.3,.96),(.03,.71),(.03,.28),(.43,.06)]}
    pts=tracks.get(i,[(.08,.22),(.23,.22),(.43,.82),(.8,.82),(.93,.22)])
    marks={1:['H','N','F','D'],2:['1','2','3'],3:['T','3s','L'],4:['H','12','5'],5:['H','A'],6:['N','E','N'],9:['H','R','H'],10:['H','A'],17:['H','A','H','A']}
    ls=marks.get(i,["H"]+[str(j) for j in range(1,len(pts))]) if i<=18 else ["H","P","+","F","D"]
    if i>=19:
        pts=[(.04,.18),(.27,.18),(.56,.83),(.91,.18)]
        ls=["H","Pick","Up","Drop"]
    if pts[-1]==pts[0]:ls[-1]="H"
    def loc(p):return x+112*p[0],y+59*p[1]
    for a,b in zip(pts[:-1],pts[1:]):
        u,v=loc(a);w,z=loc(b);ang=math.atan2(z-v,w-u)
        arrow(u,v,w-9*math.cos(ang),z-9*math.sin(ang))
    for j,(p,label) in enumerate(zip(pts,ls)):
        u,v=loc(p);dot(u,v,11 if i>=19 else 8,ink if j==0 or label=="H" else teal)
        text(u,v-2.5,label,7.3,True,white,"center")
def logpage(i):
    obj=info[i-1];cue,steps,goal,prompt=logs[i-1]
    head(obj["name"],"LOG %02d     /     "%i+obj["unit"].upper(),"#lesson-"+str(obj["id"]),"lesson%02d"%i)
    rect(38,558,536,110,mist,9)
    text(53,646,["FLIGHT HANGAR","SUNSET RIDGE","FREIGHT YARD","PILOT SCHOOL"][obj["field"]],9,True,teal)
    wrap(53,626,obj["info"],344,12.3,16,ink,2,True)
    text(53,578,cue,10.4,True,teal)
    text(53,594,"PILOT CONTROLS" if i>=24 else "KEYBOARD",7.8,True,sub)
    line(407,571,407,655,rule)
    sketch(i,435,588)
    caption={24:"RGB CHANNELS",25:"DECISIONS",26:"LOADS AND PADS"}.get(i,"CONTROL CHECK" if i<3 else "PICKUP TO DROP" if i>=19 else "FLIGHT SKETCH")
    text(491,568,caption,7.5,True,sub,"center")
    heading(533,"Fly the mission")
    for j,a in enumerate(steps):
        y=506-40*j;dot(50,y+2,10,teal);text(50,y-1.5,str(j+1),9.5,True,white,"center")
        wrap(71,y,a,498,10.8,14)
    rect(38,368,536,32,mist,5);text(50,380,"PASS",9,True,teal)
    wrap(97,380,goal,468,10.5,14,ink,1,True)
    heading(342,"Log three flights")
    if i>=24:
        cols={24:["Run","Front on H","LED","Saved","RGB on H"],25:["Run","Launch","Predict","Action","Correct branch?"],26:["Run","Front","Back","Load to pad","Y shift in meters"]}[i]
        trials(335,cols,[42,102,107,120,165])
    else:trials(335,["Run","Time","Hits","Points" if i in [18,23] else "Goal met?","One change for the next flight"],[41,74,58,86,277])
    heading(191,"Review the evidence")
    wrap(38,168,prompt,534,10.8,14)
    field("Reflection",38,76,536,69,True)
    if i>=24:
        rect(38,49,147,21,teal,4)
        text(111,56,"Open Python starter",9,True,white,"center")
        c.linkURL(url+"#program-lesson-"+str(i),(38,49,185,70),relative=0)
        text(196,56,"New tile changes the input. Run tests the same code again.",9,False,sub)
    else:text(38,56,"T take off     /     L land     /     C camera     /     N map     /     Esc pause     /     ? controller guide",9,False,sub)
    footer("FLIGHT LOG %02d"%i)
def index():
    head("Student flight book","PILOT SCHOOL    /    COURSE GUIDE","#lessons","guide")
    text(38,657,"Choose a flight below to open its worksheet in this packet.",11,True)
    text(38,638,"Use each worksheet’s link or QR code to launch the matching simulator activity.",10,False,sub)
    for i,item in enumerate(info):
        y=607-17.5*i
        if not i%2:rect(38,y-5,536,17.5,mist,2)
        text(46,y,"%02d"%(i+1),9,True,teal)
        text(79,y,item["name"],10,True)
        text(298,y,item["unit"],9.3,False,sub)
        text(564,y,"p. "+str(i+2),9,True,teal,"right")
        c.linkRect("",'lesson%02d'%(i+1),(38,y-5,574,y+12.5),relative=0,thickness=0)
    rect(38,106,536,42,ink,6)
    text(49,130,"Fast Track     /     Piloting and autonomous",11,True,mint)
    text(49,115,"Field measurements and two printable skills scorecards",9,False,white)
    text(563,122,f"pp. {len(info)+2}-{len(info)+4}",10,True,white,"right")
    c.linkRect("","measure",(38,106,574,148),relative=0,thickness=0)
    wrap(38,83,"Write on paper or type in the PDF and save your own copy. Switch pilot and observer after each run. Compare hits and time before changing your route.",536,10.4,14,sub)
    footer("COURSE GUIDE")
def measure():
    head("Fast Track field plan","SOLO SKILLS    /    FIELD GUIDE","#skills-practice","measure")
    text(38,655,"Face the drone east. Roll left to travel north along the long mat.",11,True,ink)
    rect(38,294,263,345,mist,6)
    z=16.65;X=lambda x:102+z*x;Y=lambda y:326+z*y
    rect(X(-2),Y(0),2*z,16*z,"#C1DEFE")
    c.saveState();c.translate(X(-.8),Y(8));c.rotate(90);text(0,0,"PILOT WALKING AREA",8.4,True,ink,"center");c.restoreState()
    arrow(X(-1.64),Y(.5),X(-1.64),Y(12.95),blue)
    dot(X(-1.64),Y(.5),3,blue)
    rect(X(0),Y(0),3.5*z,16*z,"#CCDEE4")
    rect(X(3.5),Y(12.5),8*z,3.5*z,"#CCDEE4")
    rect(X(0),Y(0),3.5*z,z,"#70C8A9")
    arrow(X(.95),Y(.5),X(2.55),Y(.5),ink)
    for y in range(17):line(X(0),Y(y),X(.22),Y(y),sub)
    line(X(0),Y(8),X(3.5),Y(8),sub)
    for x in [0,3.5,11.5]:line(X(x),Y(16),X(x),Y(16.4),sub)
    line(X(0),Y(16.3),X(11.5),Y(16.3),sub)
    text(X(5.0),Y(16.65),"11 ft 6 in span",8.5,True,teal)
    line(55,Y(0),55,Y(16),sub)
    for y in (0,16):line(51,Y(y),60,Y(y),sub)
    c.saveState();c.translate(50,Y(8));c.rotate(90);text(0,0,"16 ft",9,True,teal,"center");c.restoreState()
    for r,col in [(1.25,red),(.86,white),(5/12,red)]:dot(X(1.75),Y(3.25),r*z,col)
    for x,y,x2,y2,col in [(-2.5,2,6,2,red),(4.5,10,4.5,18.5,blue),(.75,6,3.25,6,teal),(5.75,14.5,8.25,14.5,amber),(2.15,14,3.85,14,ink),(2,14.15,2,15.85,ink),(.15,14,1.85,14,ink)]:
        line(X(x),Y(y),X(x2),Y(y2),col,3)
    arrow(X(7),Y(13.7),X(7),Y(15.42),ink)
    dot(X(10),Y(14.5),16.6,ink);dot(X(10),Y(14.5),14,white)
    rect(X(9.5),Y(14),17,17,blue)
    rect(X(1.75-8.5/12),Y(8),17*z/12,17*z/12,red)
    for x,y in [(2,6),(2,14),(8.5,14.5)]:dot(X(x),Y(y),2.5,ink)
    for x,y,title,color in [(3.85,.35,"Start zone",teal),(6.35,1.8,"Red arch",red),(3.9,3.15,"Landing pad",red),(3.7,5.85,"Green",teal),(3.72,8.42,"Large cube",ink),(4.9,10.3,"Blue arch",blue),(6.11,13.03,"Yellow",ink),(9.42,12.8,"Tube",ink),(-1.93,14.17,"Spiral",ink)]:
        text(X(x),Y(y),title,8.4,True,color)
    arrow(259,400,259,445);text(259,449,"N",9,True,teal,"center")
    text(167,305,"TOP VIEW     /     1 tick = 1 foot",8.2,True,sub,"center")
    for j,(title,body) in enumerate([
        ("Three mats","Each mat measures 96 × 42 in. Two form the 16 ft lane. One extends 8 ft to the right. Launch in the first foot."),
        ("Opening lane","Place red 2 ft from the start. The pad touches its wire on the far side. Green’s post sits 6 ft up and 2 ft in. The large cube starts at the 8 ft mark."),
        ("Corner spiral","Set the pole 2 ft from both outside edges. Fit three brackets at 24, 34 and 44 in. Rotate each by 90° from the previous one."),
        ("Short lane","From the far end, set blue at 7 ft and the shared post at 3 ft, 2 ft in. Align yellow west of the tunnel on the same line. Center the small cube under the tube, 12 in from the end.")]):
        y=624-85*j;text(317,y,title,11.3,True,teal);wrap(317,y-16,body,255,9.8,12.7,ink,5)
    heading(269,"Dimensions in inches")
    for j,(obj,size) in enumerate([("Arches","102 wide × 74 high outside. Opening about 60 wide × 63 high."),("Keyholes","30 outside, 24 inside. Bottoms at 42 for green and 19 for yellow."),("Tunnel","23.5 diameter × 19 tall. Bottom at 29, top at 48."),("Cubes","Large 17 × 17 × 20. Small 12 × 12 × 13."),("Pad","30 across. Bullseye 10 across.")]):
        y=244-21*j;text(39,y,obj,10,True,teal);text(127,y,size,10)
    wrap(38,130,"The pilot walks along the blue strip at a 5 ft eye height. The CoDrone EDU measures 5.46 × 5.45 × 1.37 in with guards. The simulator estimates an 18 in mini hoop opening, bracket offsets and rounded guard clearances. Cube gaps run to the near edge.",535,9.7,13,sub,3)
    text(38,75,"RECF  /  Mission 2027 Fast Track v1.2, November 10, 2026",9.5,True,teal)
    for x,name,slug in [(38,"Build Instructions, pp. 6–12","363bc0cb-d15f-4bd8-af97-d104a021efc8"),(214,"Game Manual, pp. 13 and 22–32","fe2d3cdb-f7b8-4527-a93b-e3577c4d79af")]:
        text(x,57,name,9,True,blue)
        c.linkURL("https://games.recf.org/manuals/uploads/"+slug+".pdf",(x,50,x+172,70),relative=0)
    text(405,57,"CoDrone EDU specs, p. 2",9,True,blue)
    c.linkURL("https://docs.robolink.com/assets/files/cde_technical_specifications_v_1_1-f30e6119adce4bd8ca75457bc7515ce9.pdf#page=2",(405,50,567,70),relative=0)
    footer("INDEPENDENT PRACTICE FIELD")
def card():
    head("Solo piloting scorecard","FAST TRACK    /    60 SECONDS","#skills","scorecard")
    wrap(38,655,"Choose Start challenge, then Start setup. Pick a lane and heading. The clock starts at takeoff. Track each phase and the points you earn.",535,10.7,14)
    heading(604,"Fly in order")
    steps=[("Lift off","5","Press T, or try Quick Start. Move both sticks down and inward, then raise the left stick. On a keyboard, press Q then hold W. Score once per run."),
    ("1   Opening","5","Face north and pitch forward, or face east and roll left under red. Climb to 4.75 ft for green. Cross the large cube at 0.8 ft. Exit another side."),
    ("2   Spiral","10","Cross mini 1 north, mini 2 west and mini 3 south. Aim for 2.0, 2.8 and 3.7 ft. Tap M or L1 until S1 for precision."),
    ("3   Loop","15","Go east under blue. Fly north through yellow, south over its top, then north through again. Move east, drop down the tunnel and return west under blue."),
    ("4   Spiral","10","Repeat the spiral. Phase 1 reopens. Fly south over red at 6.8 ft, then north under red. Keep your score and remaining time."),
    ("Final landing","5–15","Choose the pad for 5, either cube for 10 or a full bullseye landing for 15. Stay down before time expires. A relaunch clears the landing points.")]
    for i,(title,pts,body) in enumerate(steps):
        y=576-i*47
        if not i%2:rect(38,y-29,536,44,mist,4)
        text(46,y,title,10.2,True);text(46,y-15,pts+" pts",9.6,True,teal)
        wrap(145,y,body,420,10.1,13,ink,3)
    rect(38,271,536,31,ink,5);text(52,282,"One lap + bullseye",10.5,True,white)
    text(561,282,"5 + 5 + 10 + 15 + 10 + 15 = 60 points",10.5,True,mint,"right")
    wrap(38,251,"Only complete phases earn points. Go back for missed steps. Hits carry no point penalty. Enter the points earned in each column, including repeats.",536,10.1,13)
    trials(225,["Run","Lift","P1","P2","P3","P4","Land","Total","Next focus"],[37,46,46,46,46,46,52,53,164])
    text(38,88,"When should you break off the route to secure landing points? Explain your choice.",10.1,True)
    field("Landing_plan",38,51,536,29,True)
    footer("RECF GAME MANUAL V1.2   /   SECTION 3")
def autocard():
    head("Autonomous scorecard","FAST TRACK    /    3 MINUTES","#skills-auto","auto")
    wrap(38,655,"Press Run to start the clock. Fly tasks in any order. Enter points for each completed pass. Score each task up to twice, except takeoff and the final landing.",536,10.7,14)
    rect(38,600,536,25,ink,4)
    for x,label in [(47,"Task"),(181,"Flight path"),(346,"Points"),(407,"First"),(464,"Second"),(528,"Total")]:
        text(x,609,label,9.4,True,white)
    rows=[
        ("Takeoff","Lift off once","5"),("Red arch","North","5"),("Blue arch","East or west","5"),
        ("Green keyhole","North","10"),("Yellow keyhole","North, one pass","20"),
        ("Large cube","Exit a different side","25"),("Mini 1","North, low","15"),
        ("Mini 2","West, middle","15"),("Mini 3","South, high","15"),
        ("Spiral bonus","1, 2, 3 uninterrupted","10"),("Tunnel","Top to bottom","15"),
        ("Final landing","Pad, cube or bullseye","5/10/15")]
    for i,(title,route,pts) in enumerate(rows):
        y=581-i*25
        if i%2==0:rect(38,y-7,536,24,mist,3)
        text(47,y,title,10.1,True)
        text(181,y,route,9.5,False,sub)
        text(346,y,pts,9.8,True,teal)
        for kind,x in [("first",400),("second",460),("total",520)]:
            if kind=="second" and i in (0,11):
                text(x+22,y,"-",10,True,sub,"center")
            else:field(title.replace(" ","_")+"_"+kind,x,y-5,44,18)
    rect(38,258,536,32,ink,5)
    text(49,270,"Total points",10.5,True,white)
    field("final_score",129,264,58)
    text(198,270,"out of 290",10.4,True,mint)
    text(451,270,"Resets",10.5,True,white)
    field("reset_count",500,264,64)
    heading(233,"Reset and run again")
    wrap(38,211,"Choose Reset drone as often as needed. The clock keeps running while you change code or adjust the start. Completed tasks carry over. A reset clears landing points and interrupts a spiral.",536,10.4,14,ink,3)
    wrap(38,164,"For a match, place the drone on the green strip and choose its heading. For practice, tap any clear spot on the map. Select Place drone, edit your code and press Run again.",536,10.4,14,ink,3)
    text(38,115,"Which task earned the most points for the time you spent? What will you change?",10.2,True)
    field("strategy",38,60,536,43,True)
    footer("RECF GAME MANUAL V1.2   /   SECTION 4")
def make(name,pages):
    global c
    c=canvas.Canvas(str(out/(name+".pdf")),pagesize=(612,792),pageCompression=1,invariant=1)
    c.setTitle(name.replace('-',' '));c.setAuthor("Owl Flight Lab")
    for f in pages:f()
    c.save()
pages=[lambda i=i:logpage(i) for i in range(1,len(info)+1)]
for i,f in enumerate(pages,1):make("flight-%02d"%i,[f])
make("Fast-Track-Skills",[measure,card,autocard])
make("Owl-Flight-Lab-Lessons",[index,*pages,measure,card,autocard])
print("Generated",len(pages),"student flight logs, a skills guide and a combined packet.")

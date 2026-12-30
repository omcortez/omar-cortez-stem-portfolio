function sheet(file,text,title){
 return '<a class="sheet" href="lessons/'+file+'.pdf" target="_blank" rel="noopener" aria-label="'+title+' PDF, opens a new tab">'+I("book")+text+'</a>'
}
const lessonPDF=i=>sheet("flight-"+numbered(flightNumber(i)),"PDF",lessons[i].name);
const packet=()=>sheet("Owl-Flight-Lab-Lessons","Full packet","All lessons and skills");
const skillSheet=()=>sheet("Fast-Track-Skills","Skills PDF","Field dimensions and both skills scorecards");
function lessonMenu(){
 let complete=lessons.filter((l,i)=>best("lesson"+i)!=null).length;
 let rows=lessonGroups.map(([name,ids])=>'<div class="eyebrow" id="unit'+ids[0]+'">'+name+'</div>'+list(ids.map(n=>{
   let i=n-1,l=lessons[i],ok=best("lesson"+i)!=null;
   return '<div class="flightrow">'+button("lesson-"+i,'<span class="num">'+numbered(flightNumber(i))+'</span><span class="copy"><b>'+l.name+'</b><small>'+l.info+'</small></span>'+(ok?I("check"):"")+'<span class="flytxt">'+(programMode?"Code":"Fly")+'</span>'+I("next"),"choice"+(ok?" on":""))+lessonPDF(i)+'</div>'
 }))).join("");
 const shortcuts='<div class="unitLinks">'+[["Magnet",7],["Motorized hook",8],["Color sensors",24]].map(([title,id])=>button("unit-"+id,title,"")).join("")+'</div>';
 frame(programMode?"Python lessons":"Flight lessons",'<div class="lessonSummary"><span>'+complete+' / '+lessons.length+' complete on this device</span>'+packet()+'</div><p>'+(programMode?"Start with a paired drone. Choose one task in Examples or write your own code. Open Guide for coordinates. PDFs cover flight goals and practice logs.":"Select a flight to start. Open its PDF for instructions, a mission log and a reflection question.")+'</p>'+shortcuts+rows+
 box("Competition practice")+actions(button("skills","Fast Track solo skills","primary"),skillSheet()));
}
function skillsMenu(auto=programMode){
 page="skills";
 const tabs='<div class="otherPick">'+button("pick-skills","Pick &amp; Drop · Skills")+button("pick-teamwork","Pick &amp; Drop · Teamwork")+'</div><div class="missionTabs">'+options([["showPilot","Pilot · 1:00",!auto],["showAuto","Program · 3:00",auto],["teamwork","Teamwork · 1:30",false]])+'</div>';
 const n=saved[auto?"py.autonomous4":"timed4"],top=Number.isFinite(n)?n:null,s=new SkillsFlight("timed",1,startChoices[1]);
 if(sim.skills)s.setStation(sim.stationMode);
 if(auto){
   frame("Fast Track",tabs+'<div class="brief"><canvas id="fieldPlan" width="640" height="600" aria-label="Fast Track skills field"></canvas><div>'+
     box("Autonomous · Python")+'<p>Run your code for up to 3 minutes. Score tasks in any order, twice each. One pass through yellow counts. Fly mini 1, 2 and 3 in order without interruption for the spiral bonus.</p>'+
     '<p>The countdown runs once, before your first program. Reset as often as you like. The clock keeps running while you edit code. Restart inside the green strip for a match score. Choose any other clear spot for practice.</p>'+
     '<b>'+(top==null?"Maximum · "+autoMax+" pts":"Best on this device · "+top+" pts")+'</b></div></div>'+
     actions(button("startAuto","Start challenge","primary"),button("practiceAuto","Untimed practice"),skillSheet())+replayLink(true)+
     box("Autonomous scoring")+autoTable()+
     '<p class="soft">Takeoff and the final landing count once. Only completed tasks carry through a reset. See <a href="https://games.recf.org/adc/1.2" target="_blank" rel="noopener">Fast Track v1.2, section 4</a>.</p>');
   skillsMap($("fieldPlan"),new AutonomousFlight("timed",1,startChoices[1]),true);return
 }
 const rows=["Red arch, green ring, large cube","Mini hoops 1, 2, 3 from low to high","East under blue, north through yellow, loop over, repeat, tunnel down, west under blue","Repeat the spiral in the same order"];
 frame("Fast Track",tabs+'<div class="brief"><canvas id="fieldPlan" width="640" height="600" aria-label="Top view of the L-shaped solo field"></canvas><div>'+box("Solo piloting · 60 seconds")+'<p>Use Start setup to choose a lane and heading. Face north to pitch straight under red, or east to roll left. Takeoff earns 5 points. Finish phases 1–4 in order for 5, 10, 15 and 10 points. After Phase 4, the lap number goes up and the four checkmarks clear. Your points carry over. Fly over red toward the start, then back under it.</p><p>Land on the pad for 5, either cube for 10 or the bullseye for 15. Only the final landing counts.</p><b>'+(top!=null?"Best on this device · "+top+" pts":"One lap + bullseye · 60 pts")+'</b></div></div>'+
 actions(button("startPilot","Start challenge","primary"),button("practicePilot","Practice field"),skillSheet())+replayLink(false)+
 '<p class="soft">Pilot view follows the drone along the blue strip. Choose a fixed spot under Pilot or press C for Chase. Select Headless in Settings to keep forward aligned with launch. Press Q for Quick Start, then hold W to lift. Tap M to cycle speeds. Hold throttle through GO for Quick Start. The first takeoff starts a 3, 2, 1 countdown. The clock starts on GO. Practice has no time limit.</p>'+
 box("Practice a section")+list(rows.map((d,i)=>choice("drill-"+(i+1),null,phaseNames[i]+" · "+[5,10,15,10][i]+" pts",d,false,numbered(i+1))))+
 '<details><summary>Field dimensions and scoring model</summary><p>Three 96 × 42 in mats form an L with a 16 ft long leg and an 8 ft extension. Red sits 2 ft from the start. Blue sits 7 ft from the far end. The bottoms of green, yellow and the tunnel sit 42, 19 and 29 in above the mat. Spiral brackets sit at 24, 34 and 44 in.</p><p>The simulated <a href="https://docs.robolink.com/assets/files/cde_technical_specifications_v_1_1-f30e6119adce4bd8ca75457bc7515ce9.pdf#page=2" target="_blank" rel="noopener">CoDrone EDU</a> measures 5.46 × 5.45 × 1.37 in. Green and yellow each have a 24 in opening. The model uses rounded prop guards, simplified collisions, approximate mount offsets and an estimated 18 in clear opening for mini hoops. The classroom timer pauses in menus. Contact adds a hit without deducting points.</p><p>Based on the <a href="https://games.recf.org/adc/documents" target="_blank" rel="noopener">RECF Fast Track v1.2 manual and setup drawings</a>. Use current event rules for competition.</p></details>');
 skillsMap($("fieldPlan"),s,true)
}
function skillsResult(){
 let timed=sim.mode==="timed",entries=["Takeoff",...phaseNames,sim.landedName].map((a,i)=>'<tr><td>'+a+'</td><td>'+[sim.lifted?5:0,...sim.legs,sim.landing][i]+' pts</td></tr>').join("");
 frame(timed?"Solo skills score":"Practice score",'<div class="result">'+[[sim.score,"Points"],[sim.laps,"Phase 4 clears"],[sim.hits,"Contacts"],[formatTime(sim.time),"Time"]].map(([n,l])=>'<div><strong>'+n+'</strong>'+l+'</div>').join("")+'</div><table><tbody>'+entries+'</tbody></table><p>'+(timed?"Device best · "+best("timed4")+" pts":"Untimed practice · Starts in phase "+sim.from)+'</p>'+replayLink()+actions(button("restart","Fly again","primary"),button("skills","Skills menu"))+actions(button("fields","Other fields"),skillSheet()),true);
}

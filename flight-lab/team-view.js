// Pilot eyes stay on the near blue strip. Only the observer looks from the far side.
class TeamCamera extends Camera{
 aim(t,seat,preview){
   const load=seat>=2,p=t.p;
   this.sim={skills:true,field:{w:16,d:32,h:13},index:4};
   this.view=4;this.bay=true;this.isDusk=false;
   this.ex=preview?4:load?(seat===2?-4.5:3.15):clamp(t.walk,0,10);
   this.ey=preview?1.2:load?28.65:3.4;this.ez=preview?10.3:5;
   const dx=p.x-this.ex,dy=p.y-this.ey,r=hypot(dx,dy);
   let yaw=heading(dx,dy),tilt=Math.atan2(5-p.z,r)*.74;
   yaw+=clamp(normalize(heading(-this.ex,13)-yaw)*.19,-.165,.165);
   this.lens=Math.min(this.h*.79,this.w*.7)*clamp(.8+r*.026,.88,1.35);
   this.cx=this.w*.5;this.cy=this.h*.47;
   if(load){yaw=heading(-this.ex*.64,-10);tilt=.63;this.lens=Math.min(this.h*.77,this.w*.36);this.cy=this.h*.44}
   if(preview){
     yaw=-.265;tilt=.54;this.lens=Math.min(this.h*.93,this.w*.44);
     this.cx=this.w*(this.w>780?.674:.5);this.cy=this.h*.445;
   }
   this.ct=cos(tilt);this.st=sin(tilt);this.cs=cos(yaw);this.sn=sin(yaw);
   this.hor=this.cy-this.lens*Math.tan(tilt)
 }
 ball(x,y,z,r=.095,col="#ffcd34"){
   const a=this.tr([x,y,z]);if(a[2]<.18)return;
   const [u,v]=this.px(a),rad=clamp(this.lens*r/a[2],2.45,40),c=this.ctx;
   c.beginPath();c.arc(u,v,rad,0,TAU);c.fillStyle=col;c.fill();c.strokeStyle="#53390f";c.lineWidth=1;c.stroke();
   c.fillStyle="#fffbd1";c.beginPath();c.arc(u-rad*.24,v-rad*.32,rad*.34,0,TAU);c.fill()
 }
 marker(text,x,y,z,color){
   const q=this.point(x,y,z);if(!q)return;
   const c=this.ctx;
   c.save();c.font="bold 12px Arial";const w=Math.max(20,c.measureText(text).width+12);
   c.translate(...q);c.fillStyle="#081927e8";c.strokeStyle=color;c.lineWidth=1.2;
   c.beginPath();c.roundRect(-w/2,-11,w,21,6);c.fill();c.stroke();
   c.fillStyle=color;c.textBaseline="middle";c.textAlign="center";c.fillText(text,0,0);c.restore()
 }
 // Omit the distant skyline, translucent floor layers and ceiling glow passes
 // while flying. Keep the full resolution for the aircraft, balls and tracks.
 glow(x,y,w,h,color){
   if(!this.plainRoom)super.glow(x,y,w,h,color)
 }
 deck(load,preview){
   if(preview){this.sky();this.floor()}
   else{
     this.plainRoom=true;
     const c=this.ctx,split=clamp(Math.round(this.hor),0,this.h);
     c.fillStyle="#c1dded";c.fillRect(0,0,this.w,split);
     c.fillStyle="#456075";c.fillRect(0,split,this.w,this.h-split);
     for(let u=-16;u<=16;u+=3)this.line([u,0,0],[u,32,0],"#354f65",1);
     for(let v=0;v<=32;v+=3)this.line([-16,v,0],[16,v,0],"#354f65",1)
   }
   this.shell();this.plainRoom=false;
   this.rect(0,16,10,10,.002,"#112a42","#bce4f8",2);
   for(let j=-9;j<10;j++){
     this.line([j,6,0],[j,26,0],"#29455b",.7);
     this.line([-10,j+16,0],[10,j+16,0],"#29455b",.7);
     if(j%2===0)for(let y=8;y<26;y+=2){
       this.line([j-.075,y,.01],[j+.075,y,.01],"#577389",1.2);
       this.line([j,y-.075,.01],[j,y+.075,.01],"#577389",1.2)
     }
   }
   this.rect(5,4.5,5,1.5,0,"#1769ad");this.rect(0,27.48,10,1.46,0,"#d59137");
   this.rect(11.48,21,1.46,8,0,"#d59137");this.rect(5,6.52,4.98,.5,.012,"#087766","#4ef9cd",1.2);
   for(let i=0;i<40;i++)this.rect(i*.25+.125,6.1,.055,.095,.02,"#bcf9ea");
   for(const [id,x] of [2.5,7.5].entries()){
     this.disc(x,6.5,.021,.395,.395,"#103b4a");this.ring(x,6.5,.025,.39,.05,teamColors[id]);
     this.poly([[x-.08,6.91,.025],[x,7.01,.025],[x+.08,6.91,.025]],ice);
   }
   for(const [i,t] of tracks.entries()){
     const {x,y}=t.goal;
     this.poly([[x, y+.42,.016],[x-1.23,y-1.68,.016],[x+1.23,y-1.68,.016]],"#124541","#78ecc6",1.5);
     for(let k of [-1,1])this.line([x,y+.42,.11],[x+1.23*k,y-1.68,.11],"#47b7a2",4);
     this.box(x,y-1.68,.015,1.255,.05,.15,"#288b7c");
     this.label(String(i+1),x,y-2.17,.08,.46,"#d5fbf3");
     this.rect(t.x,24.5,.285,1.48,.016,"#154d49","#2aba91",1);
     for(const s of t.parts){
       const strip=(w,z,col)=>this.poly([[-1,s.a,s.b],[1,s.a,s.b],[1,s.u,s.v],[-1,s.u,s.v]].map(([k,u,v])=>[u+k*w*s.dy,v-k*w*s.dx,z]),col);
       strip(.108,.021,"#0d1824");strip(.081,.06,s.color);
       this.line([s.a,s.b,.063],[s.u,s.v,.063],"#071f304c",.8);
     }
     if(!load)this.label(String(i+1),t.x,26.45,.22,.45,ice);
   }
   for(const g of teamGates.filter(g=>g.arch)){
     for(const k of [-1,1])this.rect(g.x+4.1*k,g.y,.13,.62,.034,"#34495d");
     this.line([g.x-4.1,g.y,.045],[g.x+4.1,g.y,.045],g.color,1.7);
   }
 }
 fixture(f){
   const {x,y,rise:h,open:o,base:b}=f;
   if(f.kind==="post"){
     if(!f.cleared)this.box(x+.4*o,y,.055,.095,h>.7?.095:.4,h*(1-o*.72),"#229ac2","#96eaff");
     else this.box(x+.52,y,.025,.08,.36,.14,"#216985");
   }else if(f.kind==="low"){
     const col=f.i?"#384558":"#fa4859",a=.61-o*.80;
     this.box(b+.57,y,.03,.06,.38,.44,"#4a6376");
     this.box(b+.79,y,.01,.55,.075,.08,"#6791a4");
     const end=(s,k)=>[b+.61+s*cos(a)*.755,y+.35*k,.49+s*sin(a)*.746];
     this.poly([end(-1,1),end(-1,-1),end(1,-1),end(1,1)],o>.7?"#11a895":col,ice,1.1);
     this.line(end(.34,1),end(.34,-1),o>.7?cyan:ice,2);
     this.disc(x,y,.045,.17,.17,o>.7?cyan:"#fcaf51")
   }else{
     const z=h-.16*o;
     this.box(x,y,.02,.039,.039,z-.05,"#536579");
     this.box(x,y,z-.08,.47,.4,.075,"#61738a",ice);
     this.box(b+.54*o,y,.045,.26,.08,.13,"#cf9147","#f6c48a");
     this.line([x-.43,y,z],[b+.54*o,y,.12],"#eeefef9e",1.1);
     this.box(x+.61*o,y,f.cleared?.035:z,.23,.203,.096,"#efae32","#ffe561");
     if(!f.cleared)this.label("10",x,y,z+.35,.23,"#ffe561")
   }
 }
 render(s,seat,preview=false){
   const load=seat>=2,t=s.pilots[seat%2],p=t.p,c=this.ctx;
   this.aim(t,seat,preview);
   const key=[this.w,this.h,this.canvas.width,this.ex,this.ey,this.cs,this.sn,this.st,this.lens].map(n=>Math.round(n*50000)).join("/");
   if(this.staticKey===key&&this.staticCanvas)c.drawImage(this.staticCanvas,0,0,this.w,this.h);
   else{
     this.deck(load,preview);
     if(this.prevKey===key){
       const cv=this.staticCanvas??=document.createElement("canvas");
       cv.width=this.canvas.width;cv.height=this.canvas.height;
       cv.getContext("2d",{alpha:false}).drawImage(this.canvas,0,0);this.staticKey=key
     }
   }
   this.prevKey=key;
   const jobs=[],add=(part,x,y,z,fn)=>jobs.push([this.tr([x,y,z])[2],fn,part]);
   const fades=new Map();
   if(!preview){
     for(const g of teamGates){
       const k=(g.y-this.ey)/(p.y-this.ey||.01);
       const u=Math.abs(lerp(this.ex,p.x,k)-g.x),z=lerp(this.ez,p.z,k);
       if(load&&g.arch||k>0&&k<1.04&&(g.arch?u<4.65&&z<6.5:u<1.7&&Math.abs(z-g.z)<1.7))fades.set(g,.22)
     }
     for(const b of teamCubes)if(distance(b,p)<1.45&&p.z<b.h)fades.set(b,.28);
   }
   this.drawCourseFrames(teamGates,teamCubes,preview||load?null:t.target,add);
   for(const [j,q] of teamPosts.entries()){
     add(q,q.x,q.y,q.z*.5,()=>{
       this.box(q.x,q.y,.02,.033,.033,q.z,"#688797");
       this.disc(q.x,q.y,.03,.32,.32,"#294158");
       const z=q.z-1.19;
       for(let i=0;i<2;i++){
         const r=1.08-i*.087;
         this.poly(Array.from({length:32},(_,k)=>[q.x+r*cos(TAU*k/32),q.y,z+r*sin(TAU*k/32)]),i?"#14293f":teamColors[j])
       }
       this.label("FT",q.x,q.y,z,.5,teamColors[j]);
     });
     if(!preview&&p.y>q.y&&Math.abs(p.x-q.x)<2.6)fades.set(q,.24)
   }
   for(const f of s.fixtures)add(f,f.x,f.y,f.rise,()=>this.fixture(f));
   const taken=[0,0,0,0];
   for(const b of s.balls)if(!b.lost){
     let q=tracks[b.i].point(b.d);
     if(b.goal){
       const k=taken[b.i]++,row=Math.floor(k/6);q=tracks[b.i].goal;
       q={x:q.x+(k%6-2.5)*.209,y:q.y-1.41+.205*row}
     }
     add(b,q.x,q.y,.152,()=>this.ball(q.x,q.y,.152))
   }
   for(const [j,left] of s.supply.entries())for(let k=0;k<left;k++)this.ball((j?2.68:-5.8)+(k%9-4)*.213,26.31+.22*Math.floor(k/9),.1,.092);
   for(const a of s.pilots){
     const {x,y}=a.p;this.disc(x,y,.056,.26,.26,"#020c18aa");this.ring(x,y,.06,.276,.023,teamColors[a.id]);
     if(a.active&&a.p.z<3.5)this.ring(x,y,.065,.53+.19*sin(s.elapsed*6),.017,"#baf9ff98",28)
   }
   jobs.sort((a,b)=>b[0]-a[0]);
   for(const [d,fn,o] of jobs)if(d>-.5){c.globalAlpha=fades.get(o)??1;fn()}
   c.globalAlpha=1;
   if(load&&!preview)for(const [i,x] of trackXs.entries()){
     const y=northLine-this.placement;
     this.ring(x,y,.11,.165,.043,this.free[i]?cyan:"#ff8558",20);
     this.marker(String(i+1),x,24.5,.35,this.free[i]?"#71ffe5":"#ffb378")
   }
   for(const a of [s.pilots[1-t.id],t]){
     const {x,y,z}=a.p,dist=this.tr([x,y,z])[2];if(dist<.1)continue;
     this.sim=a;this.drone();
     if(!preview){
       if(t===a&&!load)this.pilotLocator(a.p,eduSize.width,dist);
       if(a!==t||load)this.marker((a.id?"BLUE":"RED")+(a.bot?" AI":"")+(a.down?" · DOWN":""),x,y,z+Math.max(.42,.045*dist),a.down?"#ffd3a7":a.id?"#72bbff":"#ff8c97")
     }
   }
   if(!preview&&!load&&t.impact>0){c.strokeStyle="#ff725890";c.lineWidth=12;c.strokeRect(0,0,this.w,this.h)}
 }
}
// Station map stays north-up. It shows exact track position even behind an arch.
function drawRadar(canvas,s,seat,placement,free,review=null){
 const c=canvas.getContext("2d"),size=canvas.width;
 c.setTransform(size/240,0,0,size/240,0,0);c.clearRect(0,0,240,240);
 const X=x=>120+x*10,Y=y=>271-10*y;
 function line(x,y,u,v,col,w){c.beginPath();c.moveTo(X(x),Y(y));c.lineTo(X(u),Y(v));c.lineWidth=w;c.strokeStyle=col;c.stroke()}
 function text(a,x,y,col,sz=12){c.fillStyle=col;c.textAlign="center";c.font="bold "+sz+"px Arial";c.fillText(a,X(x),Y(y)+4)}
 function point(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(X(x),Y(y),r,0,TAU);c.fill()}
 c.fillStyle="#19344d";c.fillRect(20,11,200,200);
 for(let j=0;j<=20;j+=2){line(-10,6+j,10,6+j,"#2a465d",1);line(-10+j,6,-10+j,26,"#2a465d",1)}
 line(0,6.55,10,6.55,"#27bda0",9);line(0,5.1,10,5.1,"#2587eb",13);
 line(-10,26.55,10,26.55,"#c58532",6);
 for(const [i,t] of tracks.entries()){
   for(const k of t.parts)line(k.a,k.b,k.u,k.v,k.color,2.6);
   const {x,y}=t.goal;for(const k of [-1,1])line(x,y+.45,x+k*1.25,y-1.68,"#61e7cd",1.6);
   line(x-1.25,y-1.68,x+1.25,y-1.68,"#61e7cd",1.6);text(i+1,x,y-2.65,ice)
 }
 for(const b of teamCubes){c.fillStyle=b.color;c.fillRect(X(b.x)-6,Y(b.y)-6,12,12);text("+",b.x,b.y,ice)}
 for(const f of s.fixtures)if(!f.cleared){
   line(f.base-.36,f.y,f.x+.32,f.y,f.open>=.7?cyan:"#ee8564",4);
   point(f.x,f.y,3.2,f.kind==="bag"?"#ffe080":"#e7eaec")
 }
 for(const b of s.balls)if(!b.goal&&!b.lost){let q=tracks[b.i].point(b.d);point(q.x,q.y,2.7,"#ffde32")}
 for(const g of teamGates)line(g.x-(g.arch?4.2:1.24),g.y,g.x+(g.arch?4.2:1.24),g.y,g.color,3.4);
 if(free)trackXs.forEach((x,i)=>line(x-.42,northLine-placement,x+.42,northLine-placement,free[i]?cyan:"#fa7959",1.85));
 if(review){
   // Dim both routes up to the playhead and emphasize the last five seconds.
   c.save();c.lineCap="round";c.lineJoin="round";
   for(const id of [1-seat,seat]){
     c.strokeStyle=id?"#71c9ff":"#ff8291";
     for(const recent of [false,true]){
       c.beginPath();c.globalAlpha=recent?.96:.38;c.lineWidth=recent?2.4:1.35;
       for(let j=recent?Math.max(0,review.index-52):0;j<=review.index;j++){
         const frame=review.tape.frames[j];if(recent&&frame.time<review.time-5)continue;
         const p=frame.data[4][id];c.lineTo(X(p[0]),Y(p[1]))
       }
       const p=s.pilots[id].p;c.lineTo(X(p.x),Y(p.y));c.stroke()
     }
   }
   c.restore()
 }
 if(seat<2)point(s.pilots[seat].walk,5.1,3.6,ice);
 for(const a of s.pilots){
   const {x,y,yaw}=a.p;
   if(a.id===seat)point(x,y,7.5,"#fff");
   point(x,y,6,teamColors[a.id]);
   if(a.down)text("×",x,y,ice,15);
   else line(x,y,x+.86*sin(yaw),y+.86*cos(yaw),ice,2.2);
 }
 text("N ↑",-8.68,5,"#b6cbdd")
}

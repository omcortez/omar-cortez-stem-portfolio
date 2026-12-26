// A group camera projects the full formation, independent of any drone's yaw.
// Fit the takeoff pads as well as the moving centers so altitude changes stay visible.
function paintSwarm(cam,s,preview=false){
 const c=cam.ctx,w=cam.w,h=cam.h,mode=preview?0:swCamera;
 const compact=w<530||h<450,expanded=document.body.classList.contains("showStage");
 const upper=preview?12:compact?47:67;
 const lower=preview?4:(expanded?0:(innerWidth<=770?44:59))+(compact?76:98);
 const space=Math.max(65,h-upper-lower);
 const tilt=preview?.31:mode===1?PI/2:mode===2?.10:.49;
 cam.st=sin(tilt);cam.ct=cos(tilt);cam.sn=0;cam.cs=1;
 const range=mode===1?80:preview?9:12;
 const z0=preview?1:mode===1?0:.72;
 cam.ex=0;cam.ey=4-range*cam.ct;cam.ez=z0+range*cam.st;
 cam.cx=w/2;cam.cy=upper+space*.48;
 let lens=Math.min(w*range/(preview?3.8:4.8),space*range/(preview?1.55:2.6));
 for(const d of s.fleet)for(const p of preview?[d.p]:[d.p,d.startPad]){
   const [x,y,z]=cam.tr([p.x,p.y,p.z]);
   lens=Math.min(lens,(w*.46-8)*z/(Math.abs(x)+.36),Math.max(20,space*.47-5)*z/(Math.abs(y)+.30));
 }
 if(!preview){
   if(!s.zoom||s.frameKey!==[w,h,mode].join())s.zoom=lens;
   s.frameKey=[w,h,mode].join();
   if(programWorker)s.zoom=Math.min(s.zoom,lens);
   else if(!s.started)s.zoom=lens;
   lens=s.zoom
 }
 cam.lens=lens;
 c.save();
 c.fillStyle=cam.grad(0,h,"#20374e","#324a64","#233c56");c.fillRect(0,0,w,h);
 swarmRoom(cam,preview);
 // Dim the room only. Keep editor, controls, sensor panel and aircraft lamps bright.
 const night=preview?.72:programWorker?clamp((performance.now()-runSession.lightStart)/560,0,1):0;
 c.fillStyle="rgba(1,4,18,"+(.82*night)+")";c.fillRect(0,0,w,h);
 const ordered=s.fleet.slice().sort((a,b)=>cam.tr([b.p.x,b.p.y,b.p.z])[2]-cam.tr([a.p.x,a.p.y,a.p.z])[2]);
 cam.swarmPoints=[];
 for(const d of ordered){
   const p=d.p,o=d.startPad,x=p.x,y=p.y,hgt=Math.max(0,p.z-d.restHeight);
   const light=ledHex(ledAt(d.light,d.clock));
   if(!preview){
     cam.disc(o.x,o.y,0,.25,.25,night>.6?"#14213b":"#203a52","#94c3e58f",1,28);
     cam.ring(o.x,o.y,.004,.224,.013,"#c0faff85",28);
     cam.poly([[-.06,.26],[0,.32],[.06,.26]].map(([u,v])=>[o.x+u,o.y+v,.012]),"#78eddccc");
     if(hgt>.23&&swIDs)cam.label(d.member,o.x,o.y,.02,.14,"#bbd9ebba")
   }
   cam.disc(x,y,.008,.18+hgt*.08,.15+hgt*.08,"#01081466",null,1,22);
   if(light!=="#000000"){
     c.save();c.globalAlpha=(.24+.45*night)/(1+.64*hgt);
     swarmGlow(cam,x,y,.03,.6+.2*hgt,light,true);c.restore();
   }
   if(!preview&&swIDs&&hgt>.22&&mode!==1){
     c.setLineDash([3,5]);cam.line([x,y,.02],[x,y,p.z],"#acdce675",1);c.setLineDash([]);
     cam.disc(x,y,.01,.06,.06,"#c9fcff82")
   }
 }
 const centers=ordered.map(d=>cam.point(d.p.x,d.p.y,d.p.z)).filter(Boolean),badges=[];
 for(const d of ordered){
   const p=d.p,pt=cam.point(p.x,p.y,p.z);
   if(!pt)continue;
   const light=ledHex(ledAt(d.light,d.clock)),id=d.member;
   const scale=cam.lens/cam.tr([p.x,p.y,p.z])[2];
   const r=clamp(scale*(preview?.365:.18),preview?10:8,preview?43:39);
   const selected=!preview&&swTarget===id,hit=s.near?.includes(id);
   if(light!=="#000000"){
     c.save();c.globalAlpha=.13+night*.39;swarmGlow(cam,p.x,p.y,p.z,r/scale*2.85,light,false);c.restore()
   }
   swarmDrone(c,pt,r,d,tilt,light,night);
   cam.swarmPoints.push([...pt,id]);
   if(!preview&&(swIDs||hit)){
     const [x,y]=pt,offset=r*(.4+.63*cam.st)+18;
     // Place the ID on the less crowded side in tight formations.
     const crowd=cy=>centers.filter(([a,b])=>Math.abs(x-a)<r+12&&Math.abs(cy-b)<r*cam.st+14).length+
       badges.filter(([a,b])=>Math.abs(x-a)<24&&Math.abs(cy-b)<23).length+
       (cy<upper+10||cy>upper+space-10?4:0);
     const side=crowd(y-offset)>crowd(y+offset)?1:-1,top=y+side*offset;
     badges.push([x,top]);
     c.fillStyle=hit?"#ff9963":selected?cyan:"#0a1b2eee";
     c.strokeStyle=hit?"#ff9963":selected?cyan:"#b7daff8c";c.lineWidth=1;
     c.beginPath();c.roundRect(x-11,top-11,22,21,7);c.fill();c.stroke();
     c.beginPath();c.moveTo(x-3,top-9*side);c.lineTo(x,top-13*side);c.lineTo(x+3,top-9*side);c.fill();
     c.font="bold 12px system-ui";c.textAlign="center";c.textBaseline="middle";c.fillStyle=hit||selected?"#041722":"#ffffff";c.fillText(id,x,top);
     cam.swarmPoints.push([x,top,id]);
   }
 }
 c.restore();
}
// Dynamic gradients avoid caching thousands of different LED colors on Chromebooks.
function swarmGlow(cam,x,y,z,r,col,floor){
 const pt=cam.tr([x,y,z]);if(pt[2]<.01)return;
 const [u,v]=cam.px(pt),size=cam.lens*r/pt[2],c=cam.ctx;
 c.save();c.translate(u,v);c.scale(1,floor?Math.max(.15,cam.st):1);
 const glow=c.createRadialGradient(0,0,0,0,0,size);
 glow.addColorStop(0,col+"f5");glow.addColorStop(.41,col+"5f");glow.addColorStop(1,col+"00");
 c.fillStyle=glow;c.fillRect(-size,-size,2*size,2*size);c.restore()
}
function swarmRoom(cam,preview){
 const c=cam.ctx,w=cam.w,h=cam.h;
 const wall=cam.point(0,8,0)[1];
 c.fillStyle=cam.grad(0,Math.max(wall,1),"#091622","#1c3049","#21364b");c.fillRect(0,0,w,h);
 const around=(x,z)=>[x,8,z];
 for(let k=-16;k<=16;k++){
   const x=k*1.5,post=k%4===0;
   cam.line(around(x,0),around(x,8),post?"#0d2032":"#14273b",post?6:2);
   if(post){
     cam.line(around(x+.04,0),around(x+.04,7),"#619ab4",1);
     cam.line(around(x+.10,.25),around(x+.10,5),"#51e2d7",2.3);
     cam.halo(x+.1,8,2,.68,4,"#5ff8ed32")
   }
   if(k%4!==0){
     cam.poly([around(x+.04,1.5),around(x+1.46,1.5),around(x+1.46,3.7),around(x+.04,3.7)],"#293e57");
     for(let j=0;j<5;j++)cam.line(around(x+.06,1.65+j*.43),around(x+1.44,1.65+j*.43),"#172f4a",1);
   }
 }
 for(const z of [0,.12,1.42,3.8,4.2,5.6]){
   cam.line(around(-24,z),around(24,z),"#0c2035",6);
   cam.line(around(-24,z+.04),around(24,z),z===.12?"#6dfde6":"#506982",z===.12?2:1)
 }
 for(const k of [-15,-11,-7,-3,3,7,11,15]){
   cam.line(around(k-.85,3.86),around(k+.85,3.86),"#daffff",3);
   cam.halo(k,8,3.85,2,.68,"#adfaff64")
 }
 cam.poly([around(-1.95,.2),around(1.95,.2),around(1.95,4.1),around(-1.95,4.1)],"#172b43","#54718c");
 cam.label("SWARM   /   LAB",0,7.96,1.55,.255,"#c8edf5");
 for(const sign of [-1,1]){
   const wing=points=>points.map(([x,z])=>around(sign*x,z));
   cam.poly(wing([[0,2.62],[.55,2.84],[.45,2.58],[0,2.37]]),"#5ce8d7");
   cam.poly(wing([[0,2.29],[.42,2.48],[.30,2.17],[0,1.98]]),"#e1f4fe");
 }
 c.fillStyle=cam.grad(Math.max(-h*.5,wall),h,"#425d76","#2b455d","#152e46");
 c.fillRect(0,Math.max(0,wall),w,h-Math.max(0,wall));
 cam.rect(0,4,6,4,0,"#132e4387","#adccdf9e",1.6);
 for(let x=-14;x<=14;x++){
   cam.line([x,-6,0],[x,8,0],x===0?"#85dade6e":"#8ec1dd3b",1);
   if(x%3===0)cam.halo(x,6,.01,1,2,"#92edff19")
 }
 for(let y=-5;y<=8;y++){
   cam.line([-20,y,0],[20,y,0],y===4?"#85dade6e":"#8ec1dd3b",1);
   if(y>0&&y<8)for(let x=-5;x<=5;x++){
     cam.line([x-.035,y,.001],[x+.035,y,.001],"#bbede990",1.5);
     cam.line([x,y-.035,.001],[x,y+.035,.001],"#bbede990",1.5)
   }
 }
 cam.rect(0,4,5.45,3.45,.002,null,"#acd1e365",1);
 for(const i of [-1,1])for(const j of [-1,1]){
   cam.line([i*5.45,4+3.45*j,0],[i*5.45,4+3*j,0],cyan,2);
   cam.line([i*5.45,4+3.45*j,0],[i*5,4+3.45*j,0],cyan,2);
 }
 cam.ring(0,4,.001,.71,.013,"#bcd5e55c");cam.ring(0,4,.002,.81,.018,"#bcd5e55c");
 if(!preview){
   for(const x of [-.10,0,.1])cam.poly([[x-.04,5,0],[x,5.09,0],[x+.04,5,0]],"#b5f9f4a1");
   cam.label("+X",0,5.28,.01,.135,"#b5f9f4a1");
 }
}
// Project guard centers and rotor discs with the actual bank, heading and pitch.
// A small minimum display size keeps 10 drones legible on narrow screens.
function swarmDrone(c,[x,y],r,s,tilt,col,night){
 const p=s.p,yaw=p.yaw,roll=p.roll+(s.flipRoll||0),pitch=p.pitch+(s.flipPitch||0);
 const u=cos(roll),v=sin(roll),j=cos(pitch),k=sin(pitch),a=cos(yaw),b=sin(yaw);
 const transform=(x,y,z)=>{
   const l=x*u+z*v,t=z*u-x*v,f=y*j+t*k;
   return [l*a+f*b,-(f*a-l*b)*sin(tilt)-(t*j-y*k)*cos(tilt)]
 };
 c.save();c.translate(x,y);c.scale(r,r);
 const oval=(x,y,rx,ry,fill,line,sw)=>{
   c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=fill;c.fill();
   if(line){c.strokeStyle=line;c.lineWidth=sw;c.stroke()}
 };
 const axle=transform(1,0,0),fore=transform(0,1,0);
 const tips=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([i,j])=>[...transform(i*.53,j*.49,0),i,j]);
 tips.sort((m,n)=>m[1]-n[1]);
 const lamp=col!=="#000000",edge=lamp?col:"#6a7884";
 for(const [tx,ty] of tips){
   c.lineWidth=.21;c.strokeStyle="#061522";c.beginPath();c.moveTo(0,0);c.lineTo(tx,ty);c.stroke()
 }
 for(const [tx,ty,i,j] of tips){
   c.save();c.translate(tx,ty);c.transform(axle[0],axle[1],fore[0],fore[1]-.025,0,0);
   oval(0,0,.46,.46,"#101d30ad","#081421",.12);
   oval(0,0,.45,.45,s.engine>.14?edge+"35":"#09152858",night>.5?edge+"ad":"#95abb9",.07);
   c.save();c.rotate(i*j*s.blades);c.globalAlpha=1-.56*s.engine;
   for(let j=0;j<3;j++){c.rotate(TAU/3);oval(.19,0,.18,.061,night>.5?edge:"#c2d2da")}
   c.restore();oval(0,0,.115,.115,"#192939","#7391a8",.045);
   c.restore();
   if(lamp){c.shadowColor=col;c.shadowBlur=r*.29;oval(tx,ty,.082,.072,col);c.shadowBlur=0}
 }
 const corners=[[-.22,-.46],[-.24,.32],[0,.65],[.24,.32],[.22,-.46],[0,-.6]];
 const face=(z,color)=>{
   c.beginPath();for(const [i,j] of corners)c.lineTo(...transform(i,j,z));c.closePath();c.fillStyle=color;c.fill();
 };
 face(-.15,"#07101a");face(.14,night>.5?"#546782":"#e1edf1");
 const nose=transform(0,.48,.16);oval(...nose,.083,.07,"#0c4657");
 c.shadowColor=col;c.shadowBlur=lamp?r*.62:0;oval(0,0,.22,.185,"#071421");oval(0,0,.177,.153,col);
 if(lamp)oval(0,0,.097,.09,col);
 c.restore()
}

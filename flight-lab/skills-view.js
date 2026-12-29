// Original field artwork. Course coordinates are shared with the scoring engine.
// Draw through a field element while the aircraft is inside its opening or the
// camera looks through its frame. Everything here is visual, in field feet.
function skillOpacity(s,{ex,ey,ez,view}){
 const p=s.p,goal=s.target,t=course.tube,opacity=new Map();
 const external=view!==1&&view!==2;
 const fade=(gap,inner=eduReach,span=.26)=>{
   const u=clamp((gap-inner)/span,0,1);
   return .20+.80*u*u*(3-2*u);
 };
 // Walk only the segment between subject and eye. Skip empty space using
 // distance to the surface, then sample within an inch along grazing edges.
 const sight=(end,surface)=>{
   const dx=ex-end.x,dy=ey-end.y,dz=ez-end.z,length=hypot(dx,dy,dz);
   let nearest=Infinity;
   for(let d=0;d<=length;){
     const k=d/(length||1);
     const gap=surface(end.x+k*dx,end.y+k*dy,end.z+k*dz);
     nearest=Math.min(nearest,gap);
     if(nearest<=.10)break;
     d+=Math.max(.075,gap-.26);
   }
   return fade(nearest,.10,.16);
 };
 // Keep the existing arch cutaway for both the drone and its next target.
 const archAlpha=(g,o)=>{
   const [eye,side]=soloPos(g,{x:ex,y:ey}),[d,u]=soloPos(g,o);
   if(eye*d>=0)return 1;
   const k=eye/(eye-d),r=Math.abs(lerp(side,u,k)),h=lerp(ez,o.z,k);
   const arc=w=>2.5*Math.sqrt(Math.max(0,1-(r/w)**2));
   const cover=Math.min(4.6-r,6.48-2.5+arc(4.25)-h,Math.max(r-2.12,h-2.42-arc(2.5)));
   return 1-.76*clamp(cover/.38,0,1)*clamp(Math.abs(d)/.48,0,1);
 };
 if(external){
   for(const g of soloGates){
     if(g.arch){
       if(view===4)opacity.set(g,Math.min(archAlpha(g,p),goal?archAlpha(g,goal):1));
       continue;
     }
     // The opening counts for a crossing. Only the rim counts farther away,
     // so a clear view through the hole restores the entire frame.
     const [d,u]=soloPos(g,p),a=sin(g.a),b=cos(g.a);
     const crossing=fade(Math.max(Math.abs(d),hypot(u,p.z-g.z)-g.outer));
     const rim=(x,y,z)=>{
       const dx=x-g.x,dy=y-g.y,r=hypot(dx*b-dy*a,z-g.z);
       return Math.max(Math.abs(dx*a+dy*b),r-g.outer,g.r-r);
     };
     opacity.set(g,Math.min(crossing,sight(p,rim)));
   }
   for(const b of soloCubes){
     // Keep the landing pad solid when looking down on the roof.
     if(p.z>=b.h&&ez>=b.h)continue;
     const footprint=(x,y)=>Math.max(Math.abs(x-b.x),Math.abs(y-b.y))-b.b;
     const frame=(x,y,z)=>{
       const post=b.b-.07-Math.min(Math.abs(x-b.x),Math.abs(y-b.y));
       return Math.max(footprint(x,y),-z,z-b.h,Math.min(post,b.h-.105-z,z-.105));
     };
     opacity.set(b,Math.min(fade(Math.max(footprint(p.x,p.y),p.z-b.h)),sight(p,frame)));
   }
   const height=z=>Math.max(t.low-z,z-t.high);
   const wall=(x,y,z)=>Math.max(height(z),Math.abs(hypot(x-t.x,y-t.y)-t.r));
   opacity.set(t,Math.min(fade(Math.max(height(p.z),distance(p,t)-t.r)),sight(p,wall)));
   for(const q of poles){
     const shaft=(x,y,z)=>Math.max(hypot(x-q.x,y-q.y)-.04,z-q.z,-z);
     let alpha=sight(p,shaft);
     if(q===poles[0])alpha=Math.min(alpha,opacity.get(course.green));
     if(q===poles[2])alpha=Math.min(alpha,opacity.get(course.yellow),opacity.get(t));
     opacity.set(q,alpha);
   }
 }
 // The same hoops return as the scoring targets in Phase 4.
 if(s.autonomous?p.x>=course.blue.x&&p.y>SY+10:s.phaseNumber===3){
   for(const o of [course.m1,course.m2,course.m3,poles[1]])opacity.set(o,.105);
 }
 return o=>opacity.get(o)??1;
}

Camera.prototype.skillScene=function(reticle){
 const s=this.sim,p=s.p,c=this.ctx,goal=s.target,t=course.tube;
 const alpha=skillOpacity(s,this),external=this.view!==1&&this.view!==2;
 this.sky();this.floor();this.shell();
 const tile=(x,y,w,d,col,z=.01)=>this.rect(x+SX,y+SY,w*.5,d*.5,z,col);
 tile(-1,8,2,16,"#1468aa");
 for(let [x,y,w,d] of [[1.75,4,3.5,8],[1.75,12,3.5,8],[7.5,14.25,8,3.5]]){
   this.rect(SX+x,SY+y,w/2,d/2,.01,"#132d43","#acc4d9",1.5);
   for(let j=.5;j<d;j+=1)for(let i=.5;i<w;i+=1){
     const a=x-w/2+i,b=y-d/2+j;
     tile(a,b,.097,.022,"#638091",.018);tile(a,b,.022,.093,"#638091",.019)
   }
 }
 tile(1.75,.5,3.46,1,"#0f866e");tile(1.75,1,3.46,.04,"#51f6d6");
 if(s.from===1&&!s.started&&!s.customStart){
   tile((s.slot+.5)*3.5/3,.5,1.12,.9,"#0daa8d",.014);
   for(let j=1;j<3;j++)tile(j*3.5/3,.5,.018,.99,"#83dfd5",.016);
 }
 for(let j=1;j<16;j++){tile(.15,j,.26,.032,"#f0f6fa");tile(3.4,j,.16,.032,"#b6cedf")}
 for(let i=0;i<10;i++)tile(.17+i*.35,.07,.18,.14,"#ecfffa");
 if(s.card)this.sensorTile(s);
 const pad=course.pad;
 this.disc(pad.x,pad.y,.023,1.25,1.25,"#f95b56");
 this.ring(pad.x,pad.y,.025,1.21,.14,ice);
 this.ring(pad.x,pad.y,.026,.81,.13,ice);
 this.disc(pad.x,pad.y,.028,5*IN,5*IN,"#183647",ice,2);
 for(let g of soloGates){
   c.globalAlpha=alpha(g);
   const a=cos(g.a),b=sin(g.a);
   this.line([g.x-g.r*a,g.y+g.r*b,.04],[g.x+g.r*a,g.y-g.r*b,.04],g.color,2);
   if(g.arch)for(let i of [-1,1])this.disc(g.x+i*a*4.16,g.y-i*b*4.16,.05,.49,.49,"#243444");
 }
 for(let q of poles){
   c.globalAlpha=alpha(q);
   this.disc(q.x,q.y,.03,.18,.18,"#081726");
   for(let i=0;i<3;i++)this.line([q.x,q.y,.25],[q.x+cos(i*TAU/3)*.78,q.y+sin(i*TAU/3)*.78,.03],"#253345",3)
 }
 c.globalAlpha=1;
 this.disc(p.x,p.y,.031,soloR,eduSize.length/2,"#06112476");
 this.ring(p.x,p.y,.032,soloR,.017,"#a5fffd");
 const jobs=[],plane=this.tr([p.x,p.y,p.z])[2];
 const add=(part,x,y,z,fn)=>jobs.push([this.tr([x,y,z])[2],fn,part]);
 for(let q of poles)add(q,q.x,q.y,q.z*.5,()=>this.box(q.x,q.y,.03,.037,.037,q.z,"#405265"));
 const support=poles[2],yellow=course.yellow;
 for(let [x0,x1,z] of [[yellow.x+yellow.outer,support.x,yellow.z],[support.x,t.x-t.r,t.z]]){
   const mid=(x0+x1)/2;
   add(support,mid,support.y,z,()=>this.box(mid,support.y,z-.036,(x1-x0)/2,.038,.072,"#566779"));
 }
 this.drawCourseFrames(soloGates,soloCubes,goal,add);
 const cyl=(a,z)=>[t.x+cos(a)*t.r,t.y+sin(a)*t.r,z];
 for(let j=0;j<28;j++){
   const a=j*TAU/28,b=a+TAU/28;
   add(t,...cyl((a+b)/2,t.z),()=>{
     this.poly([cyl(a,t.low),cyl(b,t.low),cyl(b,t.high),cyl(a,t.high)],j%2?"#394863":"#314259");
     for(let h of [t.low,t.high])this.line(cyl(a,h),cyl(b,h),goal===t?cyan:gold,3);
     if(j%4===0)this.line(cyl(a,t.low),cyl(a,t.high),"#728499",1)
   })
 }
 jobs.sort((a,b)=>b[0]-a[0]);
 for(let [depth,fn,part] of jobs){
   if(depth< -2.8)continue;
   c.globalAlpha=part.arch&&external&&this.view!==4&&depth<plane-.35 ? .26 : alpha(part);
   fn();
 }
 c.globalAlpha=1;
 if(external)this.drone();
 if(this.view===4)this.pilotLocator(p,eduSize.width,plane);
 if(this.view===1||this.view===2){
   if(reticle){
     let a=this.cx,b=this.view===1?this.hor:this.cy;
     c.beginPath();c.arc(a,b,13,0,TAU);c.moveTo(a-21,b);c.lineTo(a+21,b);c.moveTo(a,b-21);c.lineTo(a,b+21);
     c.strokeStyle="#0a2839";c.lineWidth=4;c.stroke();c.strokeStyle=ice;c.lineWidth=1.8;c.stroke()
   }
 }
 const tag=goal&&this.point(goal.x,goal.y,goal.z);
 if(tag&&this.view!==2&&distance(p,goal)>.76&&tag[0]>42&&tag[0]<this.w-42){
   let [x,y]=tag;y=clamp(y-43,this.w>790?107:41,this.h-86);
   if(this.view===4){
     const pos=this.point(p.x,p.y,p.z);
     if(pos&&Math.abs(x-pos[0])<66&&Math.abs(pos[1]-y)<45)y=pos[1]-55;
   }
   c.save();c.translate(x,y);c.fillStyle="#072031ef";c.strokeStyle=cyan;c.lineWidth=1.2;
   c.beginPath();c.roundRect(-38,-12,76,23,6);c.fill();c.stroke();
   c.font="bold 12px Arial";c.fillStyle=cyan;c.textAlign="center";
   c.fillText(s.task==="tube"?"↓ DOWN":goal.z.toFixed(1)+" FT",0,4);
   this.path([[-6,15],[6,15],[0,21]],cyan);c.restore()
 }
 if(s.impact>0){c.strokeStyle="rgba(255,106,65,"+s.impact*2+")";c.lineWidth=12;c.strokeRect(0,0,this.w,this.h)}
};
function skillsMap(canvas,s,large,replay=null){
 const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
 c.fillStyle="#0b1c2b";c.fillRect(0,0,w,h);
 let zoom=Math.min(w/17,h/18.6);
 // Let the map expand to keep the aircraft in sight off the mat.
 zoom=Math.min(zoom,(w*.5-16)/(Math.abs(s.p.x)||1),(h*.5-16)/(Math.abs(s.p.y-SY-8)||1));
 const X=x=>w/2+x*zoom,Y=y=>h/2-(y-SY-8)*zoom;
 function rect(x,y,a,b,color){c.fillStyle=color;c.fillRect(X(x),Y(y),a*zoom,b*zoom)}
 function dot(g,r,col){c.fillStyle=col;c.beginPath();c.arc(X(g.x),Y(g.y),r*zoom,0,TAU);c.fill()}
 function label(o,text,dx,dy,col=ice){
   c.font="bold "+(large?16:13)+"px Arial";c.textAlign=dx>0?"left":"right";c.fillStyle=col;c.fillText(text,X(o.x+dx),Y(o.y+dy)+5)
 }
 c.strokeStyle="#1a3246";c.lineWidth=1;
 for(let i=-10;i<=10;i++){
   c.beginPath();c.moveTo(X(i+SX+5),0);c.lineTo(X(i+SX+5),h);c.moveTo(0,Y(i+SY+8));c.lineTo(w,Y(i+SY+8));c.stroke()
 }
 rect(SX-2,SY+16,2,16,"#1468aa");
 const eye=stationEye(s.station);
 const ey=Y(eye.y),ex=X(eye.x);
 c.fillStyle="#85faff77";c.beginPath();c.moveTo(ex,ey);c.lineTo(X(SX),ey-.84*zoom);c.lineTo(X(SX),ey+.84*zoom);c.fill();
 dot(eye,.34,"#06263f");dot(eye,.264,"#e9faff");dot(eye,.15,"#0997ba");
 if(large){
   c.save();c.translate(X(SX-1),Y(SY+8));c.rotate(-PI/2);
   c.fillStyle="#ecfaff";c.font="bold 15px Arial";c.textAlign="center";c.fillText("PILOT STATION",0,5);c.restore();
 }
 rect(SX,SY+16,3.5,16,"#34566b");rect(SX+3.5,SY+16,8,3.5,"#34566b");rect(SX,SY+1,3.5,1,"#198a74");
 if(s.from===1&&!s.customStart)rect(SX+s.slot*3.5/3,SY+1,3.5/3,1,"#14c5a5");
 dot(course.pad,1.25,"#f86a73");dot(course.pad,.417,"#fff");
 dot(course.tube,course.tube.r,gold);dot(course.tube,.83,"#192f43");
 for(let o of soloCubes)rect(o.x-o.b,o.y+o.b,o.b*2,o.b*2,o.color);
 for(let o of soloGates){
   let r=o.arch?4.25:o.outer,x=cos(o.a)*r,y=-sin(o.a)*r;
   c.lineWidth=large?7:5;c.strokeStyle=o.color;c.beginPath();c.moveTo(X(o.x-x),Y(o.y-y));c.lineTo(X(o.x+x),Y(o.y+y));c.stroke()
 }
 if(large){
   label(course.red,"Red ↑",4.7,0);label(course.green,"Green ↑",1.57,0);label(course.cube,"Cube",1.6,0);
   label(course.pad,"Land",1.7,.12);label(course.blue,"Blue ↔",.46,-3.35);label(course.tube,"↓ Tube",.18,1.5);
   label(course.yellow,"Yellow ↑",.01,-1.56);label(course.m2,"Spiral 1 · 2 · 3",-1.17,1.22);label(course.start,s.from===1?"Start · "+s.startDegrees+"°":"Start zone",2.18,0)
 }
 const a=s.target;if(a){c.lineWidth=3;c.strokeStyle=cyan;c.beginPath();c.arc(X(a.x),Y(a.y),large?15:12,0,TAU);c.stroke()}
 if(replay)skillsPath(c,X,Y,replay,large);
 const p=s.p;c.save();c.translate(X(p.x),Y(p.y));c.rotate(p.yaw);
 c.beginPath();c.moveTo(0,-14);c.lineTo(10,10);c.lineTo(0,6);c.lineTo(-10,10);c.closePath();c.strokeStyle="#001527";c.stroke();c.fillStyle=ice;c.fill();c.restore()
}

// Shared, true-size frames for both Fast Track arenas.
Camera.prototype.drawCourseFrames=function(soloGates,soloCubes,goal,add){
 for(let g of soloGates){
   const {x,y,z,a,r,color}=g,u=cos(a),v=sin(a),hot=goal&&x===goal.x&&y===goal.y;
   const pos=(i,h)=>[x+i*u,y-i*v,h];
   if(g.arch){
     const arc=(a,w,h)=>pos(sin(a)*w,h-2.5+2.5*cos(a));
     for(let j=0;j<28;j++){
       const l=(j/28-.5)*PI,b=l+PI/28;
       const d=arc((l+b)/2,3.375,5.6);
       add(g,...d,()=>{
          this.poly([arc(l,2.5,5.25),arc(b,2.5,5.25),arc(b,4.25,74/12),arc(l,4.25,74/12)],j%5===1?mixColor(color,.83):color);
          this.line(arc(l,2.5,5.25),arc(b,2.5,5.25),hot?cyan:ice,hot?4:1.4);
          if(j%2)this.line(arc(l,4.04,6.06),arc(b,4.04,6.06),ice,2)
       })
     }
     for(let sign of [-1,1])add(g,...pos(sign*3.3,2),()=>{
       this.poly([pos(2.5*sign,.05),pos(4.25*sign,.05),pos(4.25*sign,74/12-2.5),pos(2.5*sign,2.75)],color);
       this.line(pos(2.5*sign,.05),pos(2.5*sign,2.75),hot?cyan:ice,3);
       for(let j=0;j<3;j++)this.line(pos(2.88*sign,.6+j*.22),pos(3.8*sign,1+j*.22),ice,3)
     });
     continue;
   }
   add(g,x,y,z,()=>{
     const point=(k,r)=>pos(cos(k)*r,z+sin(k)*r);
     let ray=hot?cyan:"#fcfeff";
     // Give an edge-on hoop a narrow rim when seen from the pilot station.
     if(this.view===4&&Math.abs((this.ex-x)*v+(this.ey-y)*u)<.44){
       const lip=(a,sign)=>{const b=point(a,g.outer);return [b[0]+sign*v*.017,b[1]+sign*u*.017,b[2]]};
       for(let j=0;j<36;j++){
         const a=j*PI/18,b=a+PI/18;
         this.poly([lip(a,-1),lip(a,1),lip(b,1),lip(b,-1)],color);
       }
     }
     for(let j=0;j<36;j++){
       let l=j*PI/18,b=l+PI/18;
       this.poly([point(l,r),point(b,r),point(b,g.outer),point(l,g.outer)],j%9===4?ray:color);
       this.line(point(l,r),point(b,r),hot?cyan:"#193141",hot?3:1.7);
       this.line(point(l,g.outer),point(b,g.outer),"#153149",1.6)
     }
     if(g.mini){
       const q=poles[1];this.line([q.x,q.y,z],pos(g.mini===3?r:-r,z),"#293d4d",3);
       this.label(String(g.mini),x,y,z+g.outer+.15,.23,ice);
     }
   })
 }
 for(let b of soloCubes){
   const {x,y,h,color}=b,r=b.b;
   for(let a of [-1,1])for(let d of [-1,1])add(b,x+a*r,y+d*r,h/2,()=>this.box(x+a*(r-.035),y+d*(r-.035),0,.035,.035,h,"#213344"));
   for(let j of [-1,1]){
     for(let z of [.01,h-.105]){
       add(b,x,y+j*r,z,()=>this.box(x,y+j*(r-.035),z,r,.035,.092,color));
       add(b,x+j*r,y,z,()=>this.box(x+j*(r-.035),y,z,.035,r,.092,color))
     }
   }
   add(b,x,y,h,()=>{
     this.rect(x,y,r,r,h,color,goal===b?cyan:ice,2);
     this.ring(x,y,h+.01,r*.8,.04,ice);this.rect(x,y,.035,r*.48,h+.013,ice);this.rect(x,y,r*.48,.035,h+.014,ice)
   })
 }
};

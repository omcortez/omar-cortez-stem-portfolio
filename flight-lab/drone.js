 drone(){
   const sim=this.sim,p=sim.p,x=p.x,y=p.y,z=p.z+(sim.active?.009*sin(sim.clock*4):0),spin=sim.blades;
   const roll=p.roll+(sim.flipRoll||0),pitch=p.pitch+(sim.flipPitch||0);
   let yaw=p.yaw,c=cos(yaw),s=sin(yaw),ca=cos(roll),sa=sin(roll),cb=cos(pitch),sb=sin(pitch);
   // Fast Track uses true CoDrone EDU guard diameter and skid-to-canopy height in every view.
   const size=sim.pick?airSize.w/.834:sim.skills?guardR/.186:(this.view===3?1.24:1);
   const point=(u,v,t)=>{
     if(sim.pick)v*=airSize.d/(.756*size);
     if(sim.skills)t=(t+.024)*eduSize.height/(.256*size);
     let ax=u*ca+t*sa,az=t*ca-u*sa,ay=v*cb+az*sb;
     return [x+size*(ax*c+ay*s),y+size*(ay*c-ax*s),z+size*(az*cb-v*sb)];
   };
   const face=(ps,col,line=null,width=1)=>this.poly(ps.map(([u,v,t])=>point(u,v,t)),col,line,width);
   const edge=(u,v,col,width)=>this.line(point(...u),point(...v),col,width);
   const oval=(x,y,z,r,col,ry=r)=>{
     let pts=[];for(let i=0;i<28;i++)pts.push([x+r*cos(i*TAU/28),y+ry*sin(i*TAU/28),z]);face(pts,col)
   };
   const arc=(x,y,z,r,t,col,a=0,b=TAU,n=36)=>{
     let pts=[];
     for(let j=0;j<=n;j++){let th=lerp(a,b,j/n);pts.push([x+r*cos(th),y+r*sin(th),z])}
     for(let j=n;j>=0;j--){let th=lerp(a,b,j/n);pts.push([x+(r-t)*cos(th),y+(r-t)*sin(th),z])}
     face(pts,col);
   };
   if(sim.module&&sim.hook){
     edge([0,0,0],[0,0,-.7],"#d6dfe9",1.5);
     edge([0,0,-.7],[.09,0,-.7],gold,3);edge([.09,0,-.7],[.09,0,-.61],gold,3);
   }
   for(let sign of [1,-1])for(let side of [-1,1]){
     let u=(sim.skills?guardX/size:.231)*side,v=(sim.skills?guardY/size:.192)*sign;
     let accent=sign===1?"#ff982e":"#14d8d0";
     // Skids, reinforced arms and ducts.
     face([[u-.022,v,-.01],[u+.022,v,-.01],[u+.012,v,-.152],[u-.018,v,-.152]],"#0e2131");
     edge([u-.02,v,-.146],[u+.02,v,-.146],"#1c2a36",4);
     face([[u-.045,v,-.035],[u+.045,v,-.035],[.038,0,-.04],[-.038,0,-.04]],"#192a39");
     face([[u-.045,v,0],[u+.045,v,0],[.038,0,0],[-.038,0,0]],"#718691");
     edge([u,v,.009],[0,0,.009],"#152938",3.8);
     for(let i=0;i<4;i++)edge([u,v,-.021],[u+cos(PI*i/2+.37)*.18,v+sin(PI*i/2+.37)*.18,-.021],"#1b3243",3.1);
     for(let i=0;i<6;i++)arc(u,v,.062-i*.009,.185,.017,i<2?"#30485a":"#102332");
     arc(u,v,.063,sim.skills?.186:.185,.017,"#82929c");arc(u,v,.065,.181,.012,"#283c49");
     arc(u,v,.067,.186,.019,accent,side<0?PI*.75:-PI*.25,side<0?PI*1.25:PI*.25,14);
     oval(u,v,-.007,.055,"#253745");oval(u,v,.019,.05,"#516a79");oval(u,v,.028,.043,"#111f2c");
     if(sim.engine>.02){
       oval(u,v,.044,.161,sign===1?"#ffab4f64":"#e4f7ff54");
       arc(u,v,.045,.158,.014,"#e5f6ff4b");
     }
     const ctx=this.ctx;
     ctx.save();ctx.globalAlpha=1-.79*sim.engine;
     for(let j=0;j<3;j++){
       const a=(.39+spin)*side*sign+j*TAU/3;
       let blade=[[.003,.022],[.087,.034],[.15,.014],[.156,-.008],[.094,-.018],[.008,-.012]];
       face(blade.map(([m,n])=>[u+cos(a)*m-sin(a)*n,v+sin(a)*m+cos(a)*n,.041]),sign===1?"#ff8c25":"#ccdde3");
     }
     ctx.restore();
     oval(u,v,.047,.032,"#10202c");oval(u,v,.054,.019,sign===1?gold:"#a6b8c5");
     if(sign<0)this.halo(...point(u+side*.14,v-.04,.062),.07,.04,"#26ffdf90");
   }
   // Faceted bright canopy, carbon underbody and rear contact lights.
   let body=[[-.077,-.253],[.077,-.253],[.125,-.148],[.121,.11],[.074,.26],[-.074,.26],[-.121,.11],[-.125,-.148]];
   let layer=(scale,z)=>body.map(([u,v])=>[u*scale,v*scale,z]);
   const shell=(lo,hi,colors)=>{
     for(let i of [3,4,5,2,6,1,7,0]){
       let j=(i+1)%8;face([lo[i],lo[j],hi[j],hi[i]],colors[i%colors.length]);
     }
     face(hi,colors[0])
   };
   shell(layer(.78,-.094),layer(1,.005),["#192939","#283e50","#39566a","#2c4254"]);
   const lamp=sim.light?ledHex(ledAt(sim.light,sim.clock)):null;
   shell(layer(1,.009),layer(.74,.095),["#9baeb8","#d9e6ed","#adbfc9","#e7f5f8"]);
   face(layer(.745,.096),"#ecf3f4");
   for(let side of [-1,1]){
     face([[side*.088,-.125,.098],[side*.088,.077,.098],[side*.054,.174,.098],[side*.058,-.052,.098]],"#9fb2be");
     for(let i=0;i<4;i++){
       let v=.02+.019*i;
       edge([.044*side,v,.102],[.067*side,v+.009,.102],"#435668",1.4);
     }
     edge([side*.064,-.24,-.026],[side*.017,-.24,-.026],lamp||cyan,3.5);
     this.halo(...point(side*.04,-.24,-.023),.058,.043,lamp?lamp+"b8":"#00ffe5b8");
   }
   face([[-.05,-.18,.1],[.05,-.18,.1],[.073,-.071,.1],[0,-.122,.1],[-.073,-.071,.1]],"#314859");
   face([[-.059,-.082,.102],[0,-.125,.102],[.059,-.082,.102],[.059,-.05,.102],[0,-.086,.102],[-.059,-.05,.102]],"#00b8ad");
   oval(0,.045,.102,.029,"#142e3e",.052);oval(0,.045,.104,lamp?.024:.013,lamp||(sim.stage==="locked"?"#f89044":"#24e4be"),.037);
   if(lamp&&lamp!=="#000000")this.halo(...point(0,.045,.112),.082,.075,lamp+"a8");
 }
 sensorTile(s){
   const p=s.startPad,r=s.skills?.49:.55;
   this.disc(p.x,p.y,.055,r,r,ledHex(palette[s.card]),ice,1);
   if(!s.backCard)return;
   const half=Array.from({length:27},(_,i)=>{
     const a=PI/2+p.yaw+PI*i/26;
     return [p.x+r*sin(a),p.y+r*cos(a),.06]
   });
   this.poly(half,ledHex(palette[s.backCard]),ice,1)
 }
 pilotLocator(p,width,depth){
   if(this.lens*width/depth>=29)return;
   const c=this.ctx;
   // Small locator brackets preserve the model's scale on compact displays.
   const q=this.point(p.x,p.y,p.z);
   if(q){
     c.save();c.translate(...q);c.beginPath();
     for(let sx of [-1,1])for(let sy of [-1,1]){
       c.moveTo(12*sx,17*sy);c.lineTo(17*sx,17*sy);c.lineTo(17*sx,12*sy)
     }
     c.strokeStyle="#062335";c.lineWidth=3.5;c.stroke();
     c.strokeStyle=ice;c.lineWidth=1.6;c.stroke();c.restore()
   }
 }
 paint(sim,view,reticle){
   if(!this.w||!this.h)return;
   if(sim.pick)return paintPick(this,sim,view,reticle);
   if(sim.swarm)return paintSwarm(this,sim);
   this.set(sim,view);
   if(sim.skills)return this.skillScene(reticle);
   const c=this.ctx,p=sim.p,f=sim.field,goal=sim.target;
   // Reuse the projected environment while hovering. Only the rotors and cargo change.
   const key=[sim.card,sim.backCard,sim.index,sim.lesson,view,this.pilotSpot,p.x.toFixed(3),p.y.toFixed(3),p.z.toFixed(3),p.yaw.toFixed(4),sim.count,sim.step,sim.active,sim.load?.i,sim.cargo.map(o=>o.state).join(),this.canvas.width,this.canvas.height].join("|");
   const cacheable=this.canvas.width>480&&hypot(p.vx,p.vy,p.vz,p.turn)<.002;
   const old=this.cacheKey===key&&cacheable;
   if(old){
     c.drawImage(this.cache,0,0,this.w,this.h);
   }else{
   this.sky();this.floor();this.shell();
   for(let o of [sim.home,...(f.pads||[]),...(f.target?[f.target]:[])])this.pad(o,goal===o);
   if(sim.card)this.sensorTile(sim);
   for(let o of sim.cargo){
     this.ring(o.ox,o.oy,.025,.81,goal===o&&o.color?.10:.052,o.state==="waiting"?(o.color&&goal!==o?ice:cyan):"#a7bfcd");
     if(o.state==="waiting")this.disc(o.ox,o.oy,o.color?.018:0,.68,o.color?.68:.62,o.color?ledHex(palette[o.color]):"#0716275c");
   }
   for(let o of f.gates){
     this.disc(o.x,o.y,.015,o.r+.32,.39,"#101c2c4a");
     this.halo(o.x,o.y,.03,1.9,.64,goal===o?"#0ffbff63":"#ff943c48");
   }
   for(let [x,y,w,d,h] of f.blocks)this.rect(x+.22*h,y-.11*h,w+.12,d+.12,0,"#12203151");
   if(view!==2){
     this.disc(p.x,p.y,0,.45,.34,"#0716244d");
     for(let i=1;i<5;i++)this.disc(p.x,p.y,0,.43+.03*i,.32+.035*i,"#0616251c");
     if(sim.active)this.ring(p.x,p.y,.02,.38,.028,"#c9fff997");
   }
   }
   // Keep the aircraft visible from a fixed sideline, including behind a container.
   const pilot=view===4,plane=pilot?this.tr([p.x,p.y,p.z])[2]:0;
   let queue=[];
   const add=(x,y,z,fn)=>queue.push([this.tr([x,y,z])[2],fn]);
   for(let [i,o] of f.gates.entries())add(o.x,o.y,o.z,()=>this.gate(o,i));
   for(let [i,o] of f.blocks.entries())add(o[0],o[1],o[4]*.5,()=>{
     if(pilot&&this.blocksPilot(o,p))c.globalAlpha=.24;
     this.obstacle(o,i);c.globalAlpha=1;
   });
   if(old)queue=[];
   // The alignment camera looks past the attached payload.
   const visible=o=>o.state!=="delivered"&&!(view===2&&(o===sim.load||o.state==="falling"&&this.ez-o.z<.88));
   if(!cacheable){
     for(let o of sim.cargo)if(visible(o))add(o.x,o.y,o.z,()=>this.cargo(o));
     if(view===0||view===3)add(p.x,p.y,p.z,()=>this.drone());
   }
   queue.sort((a,b)=>b[0]-a[0]);
   for(let [depth,fn] of queue)fn();
   if(cacheable){
     if(!old){
       if(!this.cache)this.cache=document.createElement("canvas");
       this.cache.width=this.canvas.width;this.cache.height=this.canvas.height;
       this.cache.getContext("2d",{alpha:false,willReadFrequently:true}).drawImage(this.canvas,0,0);
       this.cacheKey=key;
     }
     for(let o of sim.cargo)if(visible(o))this.cargo(o);
     if(view===0||view===3)this.drone();
   }
   if(goal&&!f.gates.includes(goal)&&view!==2&&distance(p,goal)>1.35){
     const q=this.point(goal.x,goal.y,goal.z?goal.z+1.15:1.3);
     if(q){
       if(pilot){
         const [x,y]=this.point(p.x,p.y,p.z);
         const gap=clamp(this.lens*.24/plane+22,41,this.h*.26);
         if(Math.abs(q[0]-x)<75&&Math.abs(q[1]-y)<gap)q[1]=y-gap;
       }
       const t=goal.label||"PICKUP",col=goal===f.target?gold:cyan;
       c.save();c.translate(...q);c.font="bold 12px Arial";let width=c.measureText(t).width+24;
       c.fillStyle="#0b192bea";c.beginPath();c.roundRect(-width/2,-25,width,25,5);c.fill();
       c.fillStyle=col;c.textAlign="center";c.fillText(t,0,-8);this.path([[-6,4],[6,4],[0,12]],col);c.restore();
     }
   }
   if(pilot){
     this.drone();
     this.pilotLocator(p,.832,plane);
   }
   if((view===1||view===2)&&reticle){
     let u=this.cx,v=view===2?this.cy:this.hor;
     c.save();c.translate(u,v);c.strokeStyle="#0c263bce";c.lineWidth=4;
     c.beginPath();c.arc(0,0,15,0,TAU);
     for(let j=0;j<4;j++){c.rotate(PI/2);c.moveTo(8,0);c.lineTo(23,0)}
     c.stroke();c.lineWidth=2;c.strokeStyle="#f3ffff";c.stroke();c.fillStyle=cyan;c.fillRect(-2,-2,4,4);c.restore();
   }
   if(sim.impact>0){c.strokeStyle="rgba(255,106,65,"+sim.impact*2+")";c.lineWidth=15;c.strokeRect(0,0,this.w,this.h)}
 }
}

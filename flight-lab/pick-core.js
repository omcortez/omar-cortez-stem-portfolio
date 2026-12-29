// Pick & Drop, manual v1.2 SC1–13, GG11–12, DSC1–8.
// The measured assembly is in inches here. Flight physics always uses metres.
const inch=.0254,airSize={w:.22,d:.19,feet:.04},pickSystems="ABCDEF";
const pickPoints=[
 ["Ball · drop zone",1,1,5,1,1,1],
 ["Ball · same tower",4,3,5,7,4,4],["Ball · other tower",2,1,3,2,2,4],
 ["Ball · same pole",5,8,5,5,5,5],["Ball · other pole",3,4,3,3,3,5],
 ["Cargo · same platform",6,6,5,6,6,6],["Cargo · other platform",4,4,3,4,4,6],
 ["Occupied goal",10,10,10,10,7,10],["Tunnel pass",5,5,5,5,10,5],
 ["Landing",5,5,5,5,8,5],["Obstacle bonus",5,5,5,5,12,5]
];
const pickAt=(x,y,z)=>({x:x*inch,y:y*inch,z:z*inch});
const pickPads=[],pickGoals=[{...pickAt(0,32.9,8.5),kind:"zone",label:"Drop zone",color:"white",r:.356,d:.191}];
const pickRings=[-17.7,-5.7,5.7,17.7].map(x=>pickAt(x,140.45,7.1));
for(const sign of [-1,1]){
 const color=sign<0?"red":"blue",name=sign<0?"Red ":"Blue ";
 pickPads.push({...pickAt(sign*71.66,12.34,31.59),color,label:name+"launch",r:10.1*inch});
 for(const [kind,y,z,r] of [["pole",36.91,21.07,.42],["platform",83.88,11.07,5.3],["tower",131.09,16.94,5.3]])
   pickGoals.push({...pickAt(sign*47.09,y,z),kind,label:name+kind,color,r:r*inch})
}
const pickInside=(p,g,t=0)=>Math.abs(p.x-g.x)+Math.abs(p.y-g.y)<=g.r+t;
function pickPieces(){
 const out=[];
 function add(x,y,h,color,ball=false){
   const r=(ball?2:1.1)*inch;
   const pos=pickAt(x,y,h);
   out.push({...pos,z:pos.z+r,i:out.length,ox:pos.x,oy:pos.y,base:pos.z,r,ball,color,state:"waiting",goal:-1,vx:0,vy:0,vz:0})
 }
 for(const sign of [-1,1]){
   const side=sign<0?"red":"blue";
   for(const y of [57.95,78.49,89.51,110.05])add(sign*65.13,y,0,side);
   add(sign*26.05,18.87,0,"white");
   [33.03,30.5,28.08,25.55,23.13,20.6].forEach((u,j)=>add(sign*u,84-sign*u,2,j<4?side:sign>0?"red":"blue",true))
 }
 const centers=[18.07,15.77,13.47,11.18,8.88,6.58,4.28,1.98,-1.99,-4.29,-6.59,-8.89,-11.19,-13.48,-15.78,-18.08];
 "BbWrWbRw wBrWbWrR".replace(" ","").split("").forEach((k,j)=>{
   const x=centers[j];add(x,84+x,4,({b:"blue",r:"red",w:"white"})[k.toLowerCase()],k===k.toLowerCase())
 });
 return out
}
function pickFits(o,g){
 if(o.ball){
   if(g.kind==="pole")return distance(o,g)<=.046;
   if(g.kind==="tower")return distance(o,g)<=g.r-.024;
   return g.kind==="zone"&&Math.abs(o.x-g.x)<g.r-.025&&Math.abs(o.y-g.y)<g.d-.025
 }
 return g.kind==="platform"&&pickInside(o,g,-o.r*1.44)
}
function pickLanded(d,other){
 if(!d?.landed||d.load||d.active)return false;
 const p=d.p;
 return pickPads.some(g=>{
   if(Math.abs(p.z-g.z-airSize.feet)>.005)return false;
   if(other&&Math.abs(other.p.z-p.z)<.08&&pickInside(other.p,g,.11))return false;
   for(let x of [-.059,.059])for(let y of [-.046,.046]){
     if(!pickInside({x:p.x+x*cos(p.yaw)+y*sin(p.yaw),y:p.y+y*cos(p.yaw)-x*sin(p.yaw)},g))return false
   }
   return true
 })
}
function pickTally(s){
 const n=Array(11).fill(0),goals=new Set();
 for(const c of s.cargo){
   if(c.state!=="scored"||c.goal<0)continue;
   const g=pickGoals[c.goal],miss=c.color!=="white"&&c.color!==g.color;
   n[g.kind==="zone"?0:({tower:1,pole:3,platform:5})[g.kind]+Number(miss)]++;
   goals.add(c.goal)
 }
 n[7]=goals.size;n[8]=Math.min(2,s.passes);
 n[9]=Number(pickLanded(s,s.buddy))+Number(pickLanded(s.buddy,s));
 n[10]=Math.min(n[8],n[9]);
 const rate=pickSystems.indexOf(s.system)+1;
 const pts=n.map((k,i)=>k*pickPoints[i][rate]);
 return {n,pts,total:pts.reduce((a,b)=>a+b,0)}
}
function pickPose(pad){
 return {x:pad.x,y:pad.y,z:pad.z+airSize.feet,vx:0,vy:0,vz:0,yaw:0,turn:0,roll:0,pitch:0}
}
function pickTarget(d,c){return c.z+c.r+(d.module?.164:.065)}
function pickSurface(p,margin=0){
 let h=0;
 for(const g of pickPads)if(pickInside(p,g,margin))h=g.z;
 for(const g of pickGoals){
   if(g.kind==="zone"?Math.abs(p.x-g.x)<g.r+margin&&Math.abs(p.y-g.y)<g.d+margin:
     g.kind==="platform"?pickInside(p,g,margin):distance(g,p)<g.r+margin)h=g.z
 }
 if(Math.abs(p.x)<.5+margin&&Math.abs(p.y-p.x-84*inch)<.08+margin)h=Math.max(h,4*inch);
 if(Math.abs(p.x)>.47-margin&&Math.abs(p.x)<.91+margin&&Math.abs(p.y+p.x-84*inch)<.09+margin)h=Math.max(h,2*inch);
 return h
}
function pickBeam(x,y,z){
 if(Math.abs(x)>84*inch||y<0||y>168*inch||z<=pickSurface({x,y}))return true;
 return pickRings.some(r=>Math.abs(x-r.x)<.012&&Math.abs(hypot((y-r.y)*.88,z-r.z)-.163)<.014)
}
class PickFlight extends Flight{
 constructor(mode="pickSkills",mod=0,options={}){
   super(3,mode,-1,mod);
   this.index=6;this.pick=true;this.pickTeam=mode==="pickTeam";
   this.field={name:"Pick & Drop",type:"pick",w:84*inch,d:168*inch,h:2.5,gates:[],blocks:[],pads:pickPads,indoor:true};
   this.side=Number(!!options.side);this.home=pickPads[this.side];this.p=pickPose(this.home);
   this.restHeight=airSize.feet;this.wallRadius=airSize.w/2;
   this.limit=this.pickTeam?180:90;this.magnetOn=false;
   this.shuffle=this.pickTeam&&!/^[A-F]$/.test(options.system||"");
   this.system=this.pickTeam?(this.shuffle?pickSystems[Math.floor(Math.random()*6)]:options.system):"A";
   this.stage="locked";this.landed=false;this.passes=0;this.chain=0;this.stopTime=0;
   this.cargo=pickPieces();this.recoveries=0;this.timeout=0;this.usedTimeout=false;
   this.buddy=this.pickTeam?this.newBuddy():null;
 }
 newBuddy(){
   const home=pickPads[1-this.side];
   return {p:pickPose(home),pick:true,home,module:1-this.module,active:false,stage:"locked",landed:false,load:null,hook:false,clock:0,engine:0,blades:0,job:"lift",deliveries:0}
 }
 get total(){return 7}
 get score(){return pickTally(this).total}
 get engaged(){return this.module?this.hook:this.magnetOn}
 get target(){
   if(this.done||this.stage==="landing"||this.limit-this.time<9&&!this.load)return this.home;
   const p=this.p;
   if(this.load){
     const allowed=pickGoals.filter(g=>this.load.ball?g.kind!=="platform":g.kind==="platform");
     const cost=g=>distance(p,g)+((g.color===this.load.color||this.load.color==="white")?0:.46);
     return allowed.sort((a,b)=>cost(a)-cost(b))[0]
   }
   return this.nearest(this)||this.home
 }
 nearest(d){
   let found=null,best=Infinity;
   for(const o of this.cargo)if(o.state==="waiting"&&o.ball===!!d.module){
     const a=distance(d.p,o);
     if(a<best){found=o;best=a}
   }
   return found
 }
 get hint(){
   if(this.done)return ["Match complete",this.score+" points · "+this.count+" of 7 goals"];
   if(this.timeout)return ["Team timeout · "+Math.ceil(this.timeout)+" s","Choose your module, then power on to resume."];
   if(this.stage==="locked")return ["Propellers locked",this.started?"Power on, recover on a platform or finish.":"Power on to begin. Use the mission panel for match setup."];
   if(!this.active)return [this.landed?"Landed":"Ready for launch",this.landed?"Lock to finish or lift again.":"Lift from "+this.home.label+". Try Down view for pickup."];
   if(this.stage==="landing")return ["Landing","All four feet must rest on a launch platform."];
   const t=this.target;
   if(t===this.home)return ["Return to launch","Land on a clear launch platform with no load."];
   if(this.load){
     const g=pickGoals.find(o=>pickFits(this.load,o));
     return [this.load.color+" "+(this.load.ball?"ball":"cargo"),g?"Over "+g.label+". Brake and release.":"Aim for "+t.label+". Use Down view to center."]
   }
   const dz=this.p.z-pickTarget(this,t),r=distance(t,this.p);
   return [(this.module?"Hook":"Magnet")+(this.engaged?" on":" off"),!this.engaged?(this.module?"Lower the hook over an orbit ball.":"Turn the magnet on above a cargo plate."):r>.085?"Center over the "+t.color+(t.ball?" ball":" plate")+" · "+Math.round(r*100)+" cm":dz>.062?"Lower "+Math.ceil(dz*100)+" cm to collect.":"Hold steady over the load."]
 }
 start(){
   if(this.started)return;
   
   this.started=true;this.stage="ready";
   if(this.buddy){this.buddy.active=true;this.buddy.stage="flying"}
   this.say("System "+this.system+" · "+this.limit+" seconds",1.4)
 }
 selectModule(n){
   if(this.started&&(this.stage!=="locked"||this.buddy?.active)||this.load)return this.say("Lock and recover before fitting a module.");
   this.module=n;this.hook=this.magnetOn=false;
   if(this.buddy&&!this.started)this.buddy.module=1-n;
   this.say(n?"Hook fitted":"Magnet fitted")
 }
 action(a){
   if(this.done)return;
   if(a==="hook"&&this.stage==="locked")return;
   if(a==="hook")return this.payload(!this.engaged);
   if(a==="drop"){
     this.hook=this.magnetOn=false;
     if(this.load)this.release(this);
     return
   }
   if(a==="lock"&&this.active)return this.say("Land before locking.");
   if((a==="lock"&&this.stage==="locked")||a==="power"){
     if(this.stage==="locked"&&this.started){
       if(!pickPads.some(g=>pickInside(this.p,g)&&Math.abs(this.p.z-g.z-this.restHeight)<.01))return this.say("Select Score & reset to recover on a platform.");
       this.resume()
     }
     return super.action("power")
   }
   if(this.timeout&&a!=="lock"&&a!=="speed")return;
   if(a==="take"||a==="quickLift"){
     if(this.stage==="locked"&&(!this.programMode||this.started))return this.say("Power on before takeoff.");
     if(this.stage==="locked")this.stage="ready";
     if(this.stage!=="ready")return;
     this.start();this.hoverZ=Math.min(this.p.z+.8,2.35);this.landed=false
   }
   super.action(a);
   if(this.started&&this.stage==="locked"&&this.buddy?.active&&this.buddy.job!=="land")this.buddy.job="return"
 }
 resume(){
   this.timeout=0;
   if(this.buddy&&!this.buddy.active&&this.limit-this.time>12){
     const b=this.buddy;b.active=true;b.landed=false;b.stage="flying";b.job="lift";b.goal=null;b.item=null
   }
 }
 recover(side=this.side,mod=this.module){
   if(!this.started||this.done||this.stage!=="locked"||this.buddy?.active||this.buddy&&side!==this.side)return false;
   if(this.load){this.load.state="removed";this.load=null}
   this.side=side;this.home=pickPads[side];this.p=pickPose(this.home);this.landed=false;
   this.origin={...this.p};this.launchHeading=0;
   this.hook=this.magnetOn=this.armed=false;this.chain=0;this.module=mod;this.recoveries++;
   this.say("Recovered · Power on");return true
 }
 attach(d,c){
   d.load=c;c.state="held";c.goal=-1;
   if(d===this)this.say("Secured · "+c.color+" "+(c.ball?"ball":"cargo"),1)
 }
 release(d){
   const o=d.load;if(!o)return;
   o.state="falling";o.vz=0;o.vx=d.p.vx;o.vy=d.p.vy;d.load=null;
   d.hook=d.magnetOn=false;
   if(d===this)this.say("Released",.5)
 }
 carry(d){
   if(!d.load)return;
   const o=d.load;
   o.x=d.p.x;o.y=d.p.y;o.z=Math.max(o.r,d.p.z-(o.ball?.164:.065)-o.r);
 }
 settle(o,dt){
   o.vz-=9.81*dt;o.z+=o.vz*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;
   if(Math.abs(o.x)>this.field.w||o.y<0||o.y>this.field.d){o.state="removed";return}
   const id=pickGoals.findIndex(g=>pickFits(o,g)),g=pickGoals[id];
   const r=o.r,base=o.z-r;
   if(g){
     const stack=this.cargo.filter(c=>c.state==="scored"&&c.goal===id);
     let level;
     if(g.kind==="platform"){
       level=g.z;
       for(const c of stack)if(distance(c,o)<2*r)level=Math.max(level,c.z+c.r)
     }else if(g.kind==="pole")level=.074+stack.length*.079;
     else{
       // Settle from the bottom up. A ball wholly above a full funnel earns nothing.
       const slots=g.kind==="zone"?15:2;
       level=.025+Math.floor(stack.length/slots)*2*r
     }
     if(base>level)return;
     if(level<g.z||g.kind==="platform"){
       if(g.kind==="zone"){o.x=g.x+(stack.length%5-2)*.112;o.y=g.y+(Math.floor(stack.length/5)%3-1)*.103}
       else if(g.kind==="pole"){o.x=g.x;o.y=g.y}
       else if(g.kind==="tower"){o.x=g.x+(stack.length%2?1:-1)*.051;o.y=g.y}
       o.z=level+r;o.state="scored";o.goal=id;
       this.count=pickTally(this).n[7];this.say(g.label+" · "+this.score+" pts",1.1);return
     }
     o.x=g.x+g.r+.12
   }
   if(base<=0){o.z=r;o.base=0;o.state="waiting";o.vx=o.vy=o.vz=0}
 }
 tunnel(old,p){
   if(this.passes>=2)return;
   if(p.z<=this.restHeight+.001||Math.abs(p.y-pickRings[0].y)>.16||p.z>.33){this.chain=0;return}
   const step=Math.sign(p.x-old.x);if(!step)return;
   for(let j=0;j<4;j++){
     const r=pickRings[j];
     if(!(step*(old.x-r.x)<0&&step*(p.x-r.x)>=0))continue;
     const first=step>0?0:3;
     if(j===first)this.chain=step;
     else if(Math.sign(this.chain)===step&&j===first+this.chain)this.chain+=step;
     else this.chain=0;
     if(Math.abs(this.chain)===4){this.passes++;this.chain=0;this.say("Tunnel pass "+this.passes+" / 2")}
   }
 }
 // The second pilot travels to real pieces. Nothing is awarded until a drop settles.
 partner(dt){
   const d=this.buddy;if(!d?.active)return;
   d.clock+=dt;d.engine=1;d.blades+=dt*66;
   const p=d.p,m=d.module,home=d.home;
   if(d.job!=="land"&&(this.limit-this.time<12||this.stage==="locked"))d.job="return";
   let x=p.x,y=p.y,z=1.15,next=d.job;
   const seek=(v,h,to)=>{x=v.x;y=v.y;z=h;next=to};
   if(d.job==="lift"){
     const available=this.cargo.filter(o=>o.state==="waiting"&&o.ball===!!m&&o.x*home.x>0);
     d.item=available.sort((a,b)=>distance(p,a)-distance(p,b))[0];
     if(!d.item)d.job="return";else if(p.z>1.08)d.job="out"
   }
   if(d.job==="out"||d.job==="collect"){
     if(d.item.state!=="waiting"){d.job="lift";return}
     if(d.job==="out")seek(d.item,1.15,"collect");
     else{
       d.hook=!!m;d.magnetOn=!m;
       seek(d.item,pickTarget(d,d.item),"ascend");
       if(distance(p,d.item)<.025&&Math.abs(z-p.z)<.028){
         this.attach(d,d.item);
         const kind=m?(d.deliveries%3===0?"pole":d.deliveries%3===1?"tower":"zone"):"platform";
         d.goal=pickGoals.find(g=>g.kind===kind&&(g.color===home.color||kind==="zone"));
         d.job="ascend";next="ascend"
       }
     }
   }else if(d.job==="ascend")seek(d.item,1.18,"haul");
   else if(d.job==="haul")seek(d.goal,1.18,"aim");
   else if(d.job==="aim")seek(d.goal,d.goal.z+(m?.40:.27),"drop");
   else if(d.job==="drop"){
     this.release(d);d.deliveries++;d.job="lift";return
   }else if(d.job==="return"){
     if(d.load)this.release(d);
     if(p.z<1.06&&distance(p,home)>.035)seek(p,1.18,"return");
     else seek(home,1.18,"land")
   }else if(d.job==="land")seek(home,home.z+this.restHeight,"locked");
   const h=hypot(x-p.x,y-p.y,z-p.z),rate=Math.min(2.4,.65/Math.max(.001,h));
   p.vx=(x-p.x)*rate;p.vy=(y-p.y)*rate;p.vz=(z-p.z)*rate;
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;this.carry(d);
   if(h<.019){
     d.job=next;
     if(next==="locked"){d.p=pickPose(home);d.stage="locked";d.active=false;d.engine=0;d.landed=true}
   }
 }
 end(signal=false){
   if(this.done)return;
   if(this.stage==="landing")this.touchdown(pickSurface(this.p));
   if(this.buddy?.job==="land"){const d=this.buddy;d.p=pickPose(d.home);d.active=false;d.stage="locked";d.landed=true}
   for(let i=0;i<120;i++)for(const o of this.cargo)if(o.state==="falling")this.settle(o,.01);
   if(signal&&!this.pickTeam&&this.stage==="locked"&&pickLanded(this))this.stopTime=Math.floor(this.limit-this.time);
   this.finish(true)
 }
 touchdown(h){
   const p=this.p;this.stage="ready";p.z=h+this.restHeight;
   p.vx=p.vy=p.vz=p.pitch=p.roll=p.turn=0;this.landed=true;this.chain=0;
   this.say(pickLanded(this,this.buddy)?"All four feet on the launch pad":"Grounded · no platform points")
 }
 bump(){if(this.cool<=0){this.hits++;this.cool=.38;this.impact=.18;this.say("Contact",.45)}}
 tick(dt,axes=zeroAxes){
   if(this.done)return;
   this.clock+=dt;this.cool-=dt;this.impact=Math.max(0,this.impact-dt);
   if(this.timeout>0){this.timeout=Math.max(0,this.timeout-dt);return}
   if(!this.programMode)axes=this.manualStart(dt,axes);
   if(this.started){
     this.time=Math.min(this.limit,this.time+dt);
     if(this.time>=this.limit-1e-8){this.time=this.limit;this.end();return}
     this.partner(dt);
     if(this.buddy&&!this.buddy.active&&this.stage==="locked"&&!this.usedTimeout){this.timeout=60;this.usedTimeout=true}
   }
   const p=this.p,prog=this.programMode;
   this.engine=lerp(this.engine,this.armed?.38:+this.active,dt*7);this.blades+=dt*this.engine*68;
   if(this.active){
     const old={...p},[yaw,lift,roll,pitch]=this.stage==="flying"?axes:zeroAxes;
     const rate=this.percent/70,sp=(prog?2:1.17*rate)/Math.max(1,hypot(roll,pitch));
     p.turn=lerp(p.turn,yaw*(prog?PI:1.9*rate),dt*10);p.yaw=normalize(p.yaw+p.turn*dt);
     const a=this.steeringHeading;
     p.vx=lerp(p.vx,sp*(pitch*sin(a)+roll*cos(a)),dt*9);
     p.vy=lerp(p.vy,sp*(pitch*cos(a)-roll*sin(a)),dt*9);
     const vz=this.stage==="lifting"?clamp((this.hoverZ-p.z)*3,.08,.84):this.stage==="landing"?-clamp((p.z-.04)*2,.19,.81):lift*(prog?1:.85*rate);
     p.vz=lerp(p.vz,vz,dt*9);
     p.roll=lerp(p.roll,roll*.2,dt*7);p.pitch=lerp(p.pitch,-pitch*.2,dt*7);
     p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
     if(this.stage==="lifting"&&p.z>=this.hoverZ-.012){p.vz=0;this.stage="flying"}
     for(const [k,low,high] of [["x",-this.field.w+.11,this.field.w-.11],["y",.095,this.field.d-.095],["z",0,2.5]]){
       if(p[k]<low||p[k]>high){p[k]=clamp(p[k],low,high);p["v"+k]*=-.22;this.bump()}
     }
     const oldFloor=pickSurface(old,.065),newFloor=pickSurface(p,.065);
     if(p.z<newFloor+.039&&oldFloor<newFloor&&old.z<newFloor+.038){
       p.x=old.x;p.y=old.y;p.vx*=-.28;p.vy*=-.28;this.bump()
     }
     for(const r of pickRings){
       if(Math.abs(p.x-r.x)>.115)continue;
       const q=hypot((p.y-r.y)*.88,p.z-r.z);
       if(q<.242&&q>.088){
         p.x=old.x;p.y=old.y;p.z=old.z;p.vx*=-.3;p.vy*=-.3;p.vz*=-.3;this.bump();break
       }
     }
     const h=pickSurface(p,.065);
     if(p.z<=h+.04){
       if(this.stage==="landing")this.touchdown(h);
       else{p.z=h+.04;p.vz=0}
     }
     this.tunnel(old,p);
     if(this.load&&this.stage==="flying"){
       const minZ=h+2*this.load.r+(this.module?.164:.065);
       if(p.z<minZ){p.z=minZ;p.vz=Math.max(0,p.vz)}
     }
     if(this.engaged&&!this.load&&this.stage==="flying"){
       const o=this.nearest(this);
       if(o&&distance(o,p)<(o.ball?.071:.078)&&p.z<=pickTarget(this,o)+.063&&hypot(p.vx,p.vy)<.48)this.attach(this,o)
     }
     this.carry(this)
   }
   for(const c of this.cargo)if(c.state==="falling")this.settle(c,dt)
 }
}


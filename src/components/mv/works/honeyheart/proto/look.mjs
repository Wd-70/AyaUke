import * as T from 'three';
import {drawAya,WAVE} from '../../kawaikute/aya';

const c=document.querySelector('canvas').getContext('2d');
const gl=new T.WebGLRenderer({alpha:true,antialias:true});
gl.setSize(640,720);
const ctx=gl.getContext();
const ext=ctx.getExtension('WEBGL_debug_renderer_info');
window.gpu=ext?ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown';
const scene=new T.Scene(), cam=new T.OrthographicCamera(-3.2,3.2,3.6,-3.6,0.1,50);
cam.position.set(0,3,10);
scene.add(new T.HemisphereLight(0xfffaff,0xc2a6ff,1.55));
const light=new T.DirectionalLight(0xfff3dd,2.1);
light.position.set(-4,6,4);scene.add(light);
const hair=0xb098da,ink=0x33243d,gold=0xffcd6e,skin=0xffe1d6,white=0xfffaf2;
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
const ramp=new T.DataTexture(new Uint8Array([48,153,245]),3,1,T.RedFormat);
ramp.needsUpdate=true;
function mesh(parent,shape,col,x,y,z){
  const m=new T.Mesh(shape,new T.MeshToonMaterial({color:col,gradientMap:ramp}));
  m.position.set(x,y,z);parent.add(m);return m;
}
const sphere=new T.SphereGeometry(1,24,18);
function oval(g,col,x,y,z,w,h,d,angle=0){
  const m=mesh(g,sphere,col,x,y,z);m.scale.set(w,h,d);m.rotation.z=angle;return m;
}
function taper(g,col,x,y,z,a,b,h){
  return mesh(g,new T.CylinderGeometry(a,b,h,24),col,x,y,z);
}
const root=group(scene), torso=group(root,0,3), head=group(torso,0,2.04);
oval(head,hair,0,.11,-.1,.64,.72,.58);
oval(head,skin,0,0,.09,.54,.61,.49);
for(let i=-3;i<=3;i++){
  const u=i/3;
  oval(head,hair,.48*u,.41-.09*Math.abs(u),.49-.23*u*u,.125,.32+.1*Math.abs(u),.09,.22*u-.12);
}
const hat=group(head,0,.68,0);
hat.rotation.z=-.14;
oval(hat,ink,0,0,0,.75,.26,.68);
oval(hat,0x633f65,-.05,.24,0,.08,.07,.08);
oval(hat,0xe13b63,.32,0,.59,.096,.095,.045);
taper(torso,skin,0,1.45,0,.14,.14,.36);
taper(torso,white,0,.9,0,.41,.29,.87);
taper(torso,gold,0,.49,0,.32,.34,.18);
const skirt=group(torso,0,.42);
taper(skirt,white,0,-.5,0,.32,.81,1.04);
for(const y of [-.84,-.97,-1.05]){
  const r=.32-y*.47;
  taper(skirt,gold,0,y,0,r,r+.025,y===-1.05?.105:.032);
}
const tails=[],arms=[],legs=[];
for(const s of [-1,1]){
  const tail=group(head,.57*s,.16,-.14);
  tails.push(tail);
  for(let j=0;j<3;j++){
    const strand=group(tail,j*s*.07,0,-.07*j);
    strand.rotation.z=s*(.12+.09*j);
    oval(strand,j===0?hair:0x9983c8,0,-1.14,0,.185,1.25+j*.16,.18);
  }
  for(const side of [-1,1])oval(tail,ink,.1*side,0,.22,.15,.065,.055,.52*side);
  for(let j=1;j<=3;j++)oval(tail,ink,s*.11*j,-.53*j,.18,.047,.054,.039);
  oval(torso,skin,s*.396,1.2,0,.166,.154,.16);
  oval(torso,gold,s*.19,1.22,.31,.084,.31,.05,-s*.82);
  oval(torso,hair,s*.125,1,.435,.18,.1,.067,s*.35);
  oval(torso,hair,s*.08,.8,.41,.09,.2,.04,s*.29);
  const arm=group(torso,s*.445,1.16);
  arms.push(arm);
  taper(arm,white,0,-.37,0,.14,.112,.59);
  const elbow=group(arm,0,-.64);
  elbow.rotation.z=.16*s;
  taper(elbow,white,0,-.29,0,.11,.18,.62);
  taper(elbow,gold,0,-.59,0,.18,.18,.06);
  oval(elbow,skin,0,-.74,0,.09,.16,.084);
  const hip=group(root,s*.18,3);
  const knee=group(hip,0,-1.41);
  legs.push([hip,knee]);
  taper(hip,skin,0,-.7,0,.19,.125,1.45);
  taper(knee,skin,0,-.7,0,.13,.078,1.39);
  oval(knee,gold,0,-1.39,.08,.13,.11,.24);
  oval(knee,hair,0,-1.31,.12,.13,.065,.07);
}
const buf=document.createElement('canvas');buf.width=640;buf.height=720;
const b=buf.getContext('2d');
function solid(t,x){
  const beat=t*Math.PI*2/.375;
  const bend=.18+.15*Math.cos(beat);
  root.rotation.y=.13+.84*Math.sin(t*4);
  torso.position.y=3-2.82*(1-Math.cos(bend));
  head.rotation.z=.12*Math.sin(beat/2);
  skirt.rotation.y=.18*Math.sin(beat/2-.55);
  skirt.rotation.z=.065*Math.sin(beat/2-.55);
  tails.forEach((tail,i)=>{
    tail.rotation.x=.18*Math.sin(beat/2-.6);
    tail.rotation.z=.105*Math.cos(beat/2-.6);
    legs[i][0].rotation.x=-bend;
    legs[i][1].rotation.x=bend*2;
  });
  arms[0].rotation.z=-.38;arms[1].rotation.z=2.36+.15*Math.cos(beat);
  gl.render(scene,cam);
  b.clearRect(0,0,640,720);b.drawImage(gl.domElement,0,0);
  b.globalCompositeOperation='source-in';b.fillStyle='#35233f';b.fillRect(0,0,640,720);
  b.globalCompositeOperation='source-over';
  for(let i=0;i<8;i++)c.drawImage(buf,x-320+3*Math.cos(i*Math.PI/4),3*Math.sin(i*Math.PI/4));
  c.drawImage(gl.domElement,x-320,0);
}
function flat(t,x,h=566,y=660){
  drawAya(c,{phase:()=>0},x,y,h,{...WAVE,face:.25+.22*Math.sin(t*4)},t);
}
window.draw=(t,mode)=>{
  c.fillStyle='#ffefd6';c.fillRect(0,0,1280,720);
  c.fillStyle='#edab88';c.fillRect(0,608,1280,112);
  if(mode==='project')return project(t); if(mode==='carousel')return carousel(t);
  if(mode==='stage'){
    const ring=Array.from({length:6},(_,i)=>i*Math.PI/3+t*2).sort((a,b)=>Math.sin(a)-Math.sin(b));
    for(const a of ring)flat(t,640+450*Math.cos(a),320+90*Math.sin(a),506+168*Math.sin(a));
  }else if(mode==='pair'){flat(t,320);solid(t,960)}
  else if(mode==='flat')flat(t,640);
  else solid(t,640);
};


// 여섯 수화기. 같은 틱의 한 장을 여섯 자리에 공유하고 카메라만 움직인다.
const deck=new T.Scene(), eye=new T.PerspectiveCamera(36,16/9,.1,70);
const card=document.createElement('canvas');
card.width=240;card.height=404;
const g=card.getContext('2d');
const art=new T.CanvasTexture(card);
art.colorSpace=T.SRGBColorSpace;
art.generateMipmaps=false;art.minFilter=T.LinearFilter;
const print=new T.SpriteMaterial({map:art,alphaTest:.1});
deck.add(new T.HemisphereLight(0xfffaff,0xd7a6ff,1.9),light.clone());
taper(deck,ink,0,-.77,0,5.45,5.55,.21);
taper(deck,0xff9982,0,-.63,0,5.4,5.4,.14);
for(let i=0;i<6;i++){
  const a=Math.PI*i/3;
  const cup=group(deck,4*Math.cos(a),0,4*Math.sin(a));
  taper(cup,i%2?0x67bcb8:gold,0,-.28,0,1.06,.75,.58);
  taper(cup,ink,0,.04,0,1.09,1.09,.08);
  taper(cup,white,0,.10,0,1.04,1.04,.07);
  const aya=new T.Sprite(print);
  aya.scale.set(1.6,2.7,1);
  aya.position.y=1.44;
  cup.add(aya);
}
function carousel(t){
  if(gl.domElement.width!==1280)gl.setSize(1280,720);
  g.clearRect(0,0,240,404);
  drawAya(g,{phase:()=>0},120,388,352,{...WAVE,face:.25},t);
  art.needsUpdate=true;
  const a=t*.524;
  eye.position.set(11.5*Math.sin(a),6.2,11.5*Math.cos(a));
  eye.lookAt(0,.45,0);
  gl.render(deck,eye);
  c.drawImage(gl.domElement,0,0);
}


// GPU 복사 비용을 피하는 대조군. 한 주기만 미리 그리고 원통의 윗면과 옆면을 투영.
let cycle;
function project(t){
  cycle ??= Array.from({length:90},(_,i)=>{
    const frame=document.createElement('canvas');
    frame.width=240;frame.height=404;
    drawAya(frame.getContext('2d'),{phase:()=>0},120,388,352,{...WAVE,face:.25},i/60);
    return frame;
  });
  c.fillStyle='#422945';c.fillRect(0,0,1280,720);
  const a=t*.524;
  eye.position.set(11.5*Math.sin(a),9.6,11.5*Math.cos(a));
  eye.lookAt(0,.28,0);eye.updateMatrixWorld();
  const pts=deck.children.filter(o=>o.isGroup).map((o,i)=>{
    const v=o.position.clone().project(eye);
    return {x:640*(1+v.x),y:360*(1-v.y),s:960/o.position.distanceTo(eye.position),i};
  }).sort((a,b)=>a.s-b.s);
  c.beginPath();
  for(let i=0;i<6;i++){
    const p=pts.find(p=>p.i===i);
    c.lineTo(p.x,p.y);
  }
  c.closePath();c.lineWidth=4;c.strokeStyle='#ffb580';c.stroke();
  for(const {x,y,s,i} of pts){
    const disk=(dy,r,col)=>{
      c.beginPath();c.ellipse(x,y+dy*s,r*s,.5*r*s,0,0,7);c.fillStyle=col;c.fill();
    };
    disk(.25,.91,i%2?'#6bc9bd':'#ffc660');
    disk(0,1.04,'#201b33');disk(-.03,1,'#fff0db');
    c.drawImage(cycle[Math.floor(t*60+.0001)%90],x-.8*s,y-2.58*s,1.6*s,2.7*s);
  }
}

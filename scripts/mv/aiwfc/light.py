"""GLSL parts shared by the different sets."""

screen = """
#version 330
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(2.*uv-1.,0,1);
}
"""
common = """
#version 330
uniform float t, light, beat, warmth;
uniform mat4 vp;
uniform vec3 eye;
float rand(vec2 x){return fract(52.982*fract(dot(x,vec2(0.06711056,0.00583715))));}
float on(vec3 p){
 return mix(.07,1.,smoothstep(-.08,.06,light-.76*rand(floor(p.xz*1.7))-.13*rand(p.yz)));
}
"""
mesh = (
    common
    + """
in vec3 pos, norm, center, size, color;
in float material, turn, tilt;
out vec3 P,N,C;
flat out vec3 L;
flat out float M;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 vec3 p=pos*size,n=norm/size;
 float roll=tilt;
 if(material==7.)roll-=t*6.7;
 p.xy=rot(roll)*p.xy;n.xy=rot(roll)*n.xy;
 p.zx=rot(turn)*p.zx;n.zx=rot(turn)*n.zx;
 P=p+center;
 if(material>=11.){
    float age=max(0.,t-133.21);
    float rise=smoothstep(0.,1.9,age);
    p+=center;
    mat2 sway=rot(.13*sin(1.95*age+.35));
    mat2 pitch=rot(-.22+.17*cos(age*2.23));
    mat2 yaw=rot(-1.32*(1.-rise)+.62*sin(age*1.87-1.08));
    p.xy=sway*p.xy;n.xy=sway*n.xy;
    p.yz=pitch*p.yz;n.yz=pitch*n.yz;
    p.zx=yaw*p.zx;n.zx=yaw*n.zx;
    P=p*rise;
    P.y+=-.46+.74*rise+.077*sin(2.44*age);
 }else if(material>=9.){
    float age=max(0.,t-51.99);
    float turn=-1.58*(1.-smoothstep(0.,1.63,age))+.46*sin(2.24*age-1.82);
    mat2 pitch=rot(.19*cos(age*1.87));
    p.yz=pitch*p.yz; n.yz=pitch*n.yz;
    p.zx=rot(turn)*p.zx; n.zx=rot(turn)*n.zx;
    P=p*smoothstep(0.,1.12,age);
    P.y+=.046*sin(age*2.24);
 }else if(material>=5.){
    P.x+=mod(t-102.,32.)*3.27-28.;
    if(material==8.){
        float age=fract(t*.45+tilt/22.);
        P+=p*(age*2.-smoothstep(.57,1.,age)*3.1)+vec3(-age*6.,age*4.2+.36*sin(t*2.+tilt*.86)*age,.23*sin(tilt+age));
    }
 }
 if(center.z == -3. && material==2. && center.y>4.8)P.y+=.45*sin(t*2.6+center.x); N=normalize(n); C=color; M=material;L=center;
 gl_Position=vp*vec4(P,1.);
}
"""
)
shade = (
    common
    + """
in vec3 P,N,C;
flat in vec3 L;
flat in float M;
out vec4 outColor;
void main(){
 vec3 n=normalize(N),v=normalize(eye-P);
 float d=distance(eye,P);
 vec3 key=normalize(vec3(-.43,.8,.34));
 float diffuse=max(dot(n,key),0.);
 float fres=pow(max(0.,1.-abs(dot(n,v))),3.);
 vec3 moon=vec3(.50,.68,1.)+vec3(.44,.09,-.22)*warmth;
 vec3 col=C*(vec3(.20,.21,.38)+moon*(.17+.64*diffuse));
 float glow=0.;
 if(M>=11.){
    vec3 r=reflect(-v,n);
    float glaze=pow(max(0.,dot(r,normalize(vec3(-.52,.75,.32)))),16.);
    float edge=pow(max(0.,dot(r,normalize(vec3(.74,.18,-.47)))),9.);
    float band=1.-smoothstep(.05,.24,abs(r.y+.42*r.x-.71));
    col=C*(vec3(.68,.42,.48)+vec3(.5,.58,.44)*diffuse);
    col+=vec3(.99,.64,.50)*(.35*fres+.23*band+.52*edge);
    col+=vec3(1.,.94,.88)*glaze*1.25;
    outColor=vec4(col,1.);return;
 }
 if(M>=9.){
    vec3 r=reflect(-v,n);
    float strip=dot(r,normalize(vec3(.68,.32,.27)));
    float shine=pow(max(0.,dot(r,normalize(vec3(-.56,.58,.62)))),22.);
    float glint=pow(max(0.,dot(r,normalize(vec3(.52,-.42,.76)))),48.);
    float silk=1.-smoothstep(.014,.13,abs(strip-.44));
    if(M==10.){
        col=mix(vec3(.46,.15,.044),vec3(1.6,1.06,.43),.52+.46*sin(7.*r.y+2.*r.x));
        col+=vec3(1.,.93,.63)*(silk+.52*diffuse+shine+fres);
    }else{
        float fire=.5+.5*cos(11.*r.x+6.*r.y+3.*r.z);
        col=mix(vec3(.45,.001,.101),vec3(1.47,.082,.21),.53*fire+.47*diffuse);
        col+=vec3(.69,.15,.17)*(1.-smoothstep(.0,.66,length(P.xy)));
        col+=vec3(1.,.67,.51)*(.36*silk+shine+1.45*glint+.39*fres);
    }
    outColor=vec4(col,1.);return;
 }
 if(M==8.){outColor=vec4(vec3(.52,.63,.8)*(.72+diffuse*.26),0);return;}
 if(M==4.){
    if(!gl_FrontFacing)discard;
    vec3 q=reflect(-v,n);
    float glint=(1.-smoothstep(0.,.14,abs(q.x+.52)))*smoothstep(.48,.81,q.y);
    float rim=pow(clamp(1.-dot(v,n),0.,1.),2.3);
    float a=.035+rim*.92+glint*.67+.24*smoothstep(.988,.999,dot(q,normalize(vec3(.72,.66,.03))));
    outColor=vec4(mix(vec3(.44,.79,1.),vec3(1.,.95,.77),glint),a);
    return;
 }
 if(M==1.||M==3.||M==6.){
    float a=on(L);
    glow=a*(M==1.?.38:.8);
    col=mix(C*.15,C*(M==1.?1.04:1.28),a);
 }else if(M==2.){
    vec3 r=reflect(-v,n);
    float stripe=pow(max(.0,r.y*.5+.5),3.);
    col=C*(.4+diffuse*.36+stripe+.38*smoothstep(-.38,-.29,-abs(r.y+.26)));
    col+=vec3(1,.84,.52)*pow(max(0.,dot(r,key)),21.)*2.4+fres*.35;
    glow=max(0.,col.r-.84);
 }else{
    float lamp=pow(max(0.,1.-length(vec2(abs(P.x)-4.7,mod(P.z+.35,5.7)-2.85))*.235),2.);
    float red=exp(-.25*abs(abs(P.x)-7.45));
    col+=light*vec3(.79,.305,.067)*(lamp+red*.46)*(.24+max(0.,n.y));
    col+=moon*fres*.088;
    col*=.72+.28*smoothstep(0.,1.5,P.y);
 }
 float fog=1.-exp(-max(d-9.,0.)*.018);
 col=mix(col,mix(vec3(.165,.24,.45),vec3(.51,.24,.37),warmth),fog);
 outColor=vec4(col,glow*(1.-fog));
}
"""
)
sky = (
    common
    + """
in vec2 uv;
out vec4 outColor;
uniform vec3 fwd,rightV,upV;
uniform float lens, span;
void main(){
 vec3 r=normalize(fwd*lens+rightV*(uv.x-.5)*span+upV*(uv.y-.5)*2.);
 vec3 az=vec3(atan(r.x,-r.z),asin(r.y),0);
 vec3 bg=mix(vec3(.033,.061,.19),vec3(.21,.042,.22),warmth);
 float horizon=exp(-abs(r.y-.035)*4.1);
 bg+=horizon*mix(vec3(.28,.4,.53),vec3(.77,.36,.22),warmth);
 float a=az.y-.42-.084*sin(az.x*5.+t*.32)-.03*cos(az.x*13.-t*.3);
 bg+=vec3(.042,.265,.23)*exp(-abs(a)*8.)*(.55+.32*sin(az.x*12.+t*.6)+.13*sin(az.x*151.));
 float moon=distance(r,normalize(vec3(.36,.44,-1.)));
 bg+=vec3(1.,.77,.44)*(.41*exp(-moon*9.)+.68*(1.-smoothstep(.071,.073,moon)));
 float gl=0.;
 for(int i=0;i<3;i++){
    vec2 p=az.xy*(45.+float(i)*18.);
    float v=rand(floor(p));
    float star=max(0.,1.-length(fract(p)-.5)*mix(21.,5.,v))*step(.955,v)*(.75+.25*sin(v*1222.+t*1.7));
    bg+=star;gl+=star;
 }
 outColor=vec4(bg,gl+.3*exp(-moon*32.));
}
"""
)
sparks = (
    common
    + """
in vec3 center,color;
in float radius;
uniform float width;
uniform int mode;
out vec3 tint;
out float core;
void main(){
 vec3 p=center;
 float r=radius;
 float pulse=sin(3.4*t+center.x*8.+center.z);
 if(mode==2){
   float age=t-center.x;
   if(age<0.||age>2.9){gl_Position=vec4(2,2,2,1);return;}
   float a=center.y;float k=radius;float b=center.z;
   float rad=(1.-exp(-age*1.4))*k;
   p=vec3(b+rad*cos(a),16.+abs(b)*.44+rad*sin(a)-age*age*1.1,-31.-abs(b)+rad*cos(a*12.));
   tint=color*(1.-smoothstep(.9,2.9,age))*(.68+.28*pulse);r=.123;
 }else if(mode==1){
   p.y-=t*(.65+r*9.);
   p.x+=.97*sin(t*.54+p.z)+t*.22;
   p=eye+mod(p-eye+vec3(24,13,24),vec3(48,26,48))-vec3(24,13,24);
   tint=color*.88;
 }else{
   tint=color*(.92+.08*pulse+beat*.18)*on(center);
 }
 gl_Position=vp*vec4(p,1.);
 float dist=gl_Position.w;
 if(mode==0) tint*=smoothstep(.45,4.4,dist);
 float size=r*width/max(.06,dist);
 float blur=max(0.,1.-dist*.26);
 gl_PointSize=clamp(size*(mode==1?1.5:7.)+blur*24.,1.5,215.);
 core=blur;
}
"""
)
glow = (
    common
    + """
in vec3 tint;
in float core;
out vec4 outColor;
uniform int mode;
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 float d=length(q);
 if(d>=1.)discard;
 float g=mode==1?(1.-smoothstep(.23,1.,d))*.83:1.35*exp(-d*d*78.)+.148*exp(-d*5.3);
 if(mode!=1)g+=.082*exp(-60.*min(abs(q.x),abs(q.y))-d*3.);
 g=mix(g,.12*(1.-smoothstep(.88,1.,d)),core);
 outColor=vec4(g*tint,g*.29);
}
"""
)
post = (
    common
    + """
uniform sampler2D frame,art,paper;
uniform vec2 page;
uniform vec2 px;
uniform vec4 grades;
uniform vec4 typography;
in vec2 uv;
out vec4 outColor;
void main(){
 vec2 p=uv-.5;
 vec3 col=texture(frame,uv).rgb;
 vec3 bloom=vec3(0.);
 for(int i=0;i<19;i++){
    float f=float(i);
    vec2 u=vec2(cos(f*2.4),sin(f*2.4));
    vec4 s=textureLod(frame,uv+u*px*(3.+f*f*.12),2.+f*.14);
    bloom+=min(s.rgb,vec3(1.25))*min(s.a,1.);
 }
 col+=bloom*.049;
 col=col/(1.+max(col-.63,0.)*.68);
 col*=vec3(1.06,1.,.95);
 col=clamp((col-.09)*1.16+.047,0.,1.);
 if(grades.z>0.){
   vec2 tex=uv;
   float phase=floor(tex.x*12.);
   tex.y+=sin(phase*.88+t*6.)*.07*grades.z;
   tex.x=(phase+.5+(fract(tex.x*12.)-.5)*cos(grades.z*3.1416))/12.;
   vec3 card=texture(frame,clamp(tex,.001,.999)).rgb;
   col=mix(col,card,grades.z);
   col+=vec3(.43,.28,.07)*grades.z*pow(abs(fract(uv.x*12.)-.5)*2.,11.);
 }
 if(page.x>0.) {
    vec2 paperUV=vec2(uv.x,1.-uv.y);
    vec3 pageRGB=texture(paper,paperUV).rgb;
    // Static two-size paper grain, including shadows in the printed ink.
    float fiber=rand(floor(uv*vec2(780.,436.)))+rand(gl_FragCoord.xy)-1.;
    pageRGB+=.058*fiber;
    float wipe=page.y==0.?page.x:smoothstep(-.07,.07,page.x*1.3-.09-uv.x-.105*uv.y);
    if(page.y==3.){
        float coverage=texture(frame,uv).a;
        col=mix(pageRGB+.018*bloom, col, coverage);
    }else if(page.y==2.) {
        float coverage=texture(paper,paperUV).a;
        col=col*(1.-coverage)+pageRGB*step(.002,coverage);
    } else col=mix(col,pageRGB,wipe);
 }
 float shade=1.-smoothstep(0.,.33,uv.y);
 col=mix(col,vec3(.018,.025,.09),shade*max(0.,grades.w));
 if(grades.w<0. && page.x==0.){
    // Keep the graded picture at the first frame of the title dissolve.
    float strength=-grades.w;
    vec3 soft=textureLod(frame,uv,2.65).rgb;
    col=mix(col, mix(soft,vec3(.037,.06,.14),.56),strength);
    if(t>235.){
        // Close flakes stay in focus as the mantel goes soft behind the credits.
        for(int i=0;i<3;i++){
            float layer=float(i);
            vec2 grid=vec2(16.,9.)*(1.+.55*layer);
            vec2 s=uv*grid+vec2(-.23-.05*layer,1.1-.24*layer)*(t-235.);
            s.x+=.22*sin((t-235.)*.83+floor(s.y)*27.);
            vec2 id=floor(s);
            vec2 loc=vec2(rand(id),rand(id+51.8))*.74+.13;
            float size=(.024+.065*rand(id+15.))*mix(.96,.6,layer*.5);
            float snow=1.-smoothstep(.15*size,size,length(fract(s)-loc));
            col+=vec3(.78,.88,1.)*strength*.71*snow*step(.74,rand(id-7.));
        }
    }
    vec2 m=abs(p)-vec2(.463,.438);
    float edge=max(m.x,m.y*.5625);
    col+=vec3(.68,.455,.20)*(-grades.w)*max(0.,1.-abs(edge)*660.);
 }

 col*=1.-.93*dot(p,p);
 col+=grades.x*vec3(.87,.5,.26);
 vec2 q=(uv-.5)/typography.y+.5;
 q.y-=typography.z;
 vec4 print=texture(art,vec2(q.x,1.-q.y))*typography.x;
 if(typography.w>0.){
    float v=q.x+.17*q.y-typography.w;
    print.rgb+=vec3(.5,.48,.32)*print.a*exp(-110.*v*v);
 }
 col=col*(1.-print.a)+print.rgb;
 col+=(rand(gl_FragCoord.xy+mod(floor(min(t,235.)*24.),24.))-.5)*.022;
 outColor=vec4(col*grades.y,1.);
}
"""
)

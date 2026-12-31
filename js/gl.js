'use strict';
/* The compositor. Every layer is drawn into its own buffer, then blended onto the stack, so preview and export share one path. */
const VERT = `#version 300 es
in vec2 a; uniform mat3 m; out vec2 uv; void main(){ uv=a; vec3 p=m*vec3(a,1.); gl_Position=vec4(p.xy,0.,p.z); }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler3D; in vec2 uv; out vec4 o;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<5;i++){ v+=a*ns(p); p=p*2.03+17.1; a*=.5; } return v; }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
`;
/* Mask shapes, shared by clips and by effects kept to one area. */
const SHAPE_FN = `float shape(vec2 p){ int k=int(M.x+.5); float s=M.y;
  if(k==1) return length(p)-s; if(k==2) return max(abs(p.x)-s*Mc.w,abs(p.y)-s);
  if(k==3) return -p.y+s-.5; if(k==4) return abs(p.y)-s*.5;
  if(k==5){ p/=s*1.25; p.y+=.12; p.x=abs(p.x); float a=length(p-vec2(.38,.34))-.42; vec2 q=p-vec2(0.,-.02); float b=max(abs(q.x)*.86+abs(q.y-.0)*.62-.52,q.y-.36); return min(a,b)*s; }
  float an=atan(p.x,p.y),n=6.2831853/5.; an=mod(an+n*.5,n)-n*.5; vec2 q=length(p)*vec2(cos(an),abs(sin(an))); return dot(q-vec2(s,0.),normalize(vec2(.588,.809)*vec2(1.,1.)))*.9; }
`;
/* Blur along the way a layer is moving, growing and turning while the shutter is open. */
const MOVEBLUR = HEAD + `uniform sampler2D tex; uniform vec2 ctr,mv; uniform float ds,dr,R; void main(){ vec4 s=vec4(0.); for(int i=0;i<36;i++){ float f=float(i)/35.-.5,a=dr*f; vec2 q=(uv-ctr)*vec2(R,1.); q=mat2(cos(a),sin(a),-sin(a),cos(a))*q*exp(ds*f); s+=texture(tex,ctr+q/vec2(R,1.)+mv*f); } o=s/36.; }`;
const LAYER = HEAD + `
uniform sampler2D tex,mat; uniform vec4 Q; uniform sampler3D lut; uniform vec2 size; uniform vec4 crop,A,B,C,D,K,M; uniform vec3 K2; uniform vec4 Mc;
uniform float lutAmt,opacity,radius,time,halftone; uniform bool solid; uniform vec3 Z;
/* Z straightens the crop: angle, zoom, and the picture's width over height. */
vec2 src(vec2 u){ vec2 q=vec2(mix(crop.x,1.-crop.z,u.x),mix(crop.y,1.-crop.w,u.y)); if(Z.x==0.) return q; vec2 m=(crop.xy+1.-crop.zw)*.5,d=(q-m)*vec2(Z.z,1.); d=mat2(cos(Z.x),sin(Z.x),-sin(Z.x),cos(Z.x))*d/Z.y; return m+d/vec2(Z.z,1.); }
vec4 grab(vec2 u){ vec4 c=texture(tex,src(clamp(u,0.,1.))); return c; }
float key(vec3 c){ vec2 a=vec2(dot(c,vec3(-.169,-.331,.5)),dot(c,vec3(.5,-.419,-.081))),b=vec2(dot(K.rgb,vec3(-.169,-.331,.5)),dot(K.rgb,vec3(.5,-.419,-.081))); return smoothstep(K2.x,K2.x+K2.y+.001,distance(a,b)); }
${SHAPE_FN}void main(){
  vec2 u=uv; float a=1.;
  if(D.w>0.){ float t=floor(time*14.),b=floor(u.y*18.),r=h21(vec2(b,t)); if(r<D.w*.55) u.x+=(h21(vec2(b+3.,t))-.5)*D.w*.35; }
  if(D.z>0.){ vec2 g=size/max(2.,D.z*90.*size.y/1080.); u=(floor(u*g)+.5)/g; }
  vec4 c=grab(u); float w=D.w*.02+D.y*.03;
  if(w>0.){ c.r=grab(u+vec2(w,0.)).r; c.b=grab(u-vec2(w,0.)).b; c.a=max(c.a,max(grab(u+vec2(w,0.)).a,grab(u-vec2(w,0.)).a)); }
  if(D.x!=0.){ vec2 px=1.4/size; vec4 n=(grab(u+vec2(px.x,0.))+grab(u-vec2(px.x,0.))+grab(u+vec2(0.,px.y))+grab(u-vec2(0.,px.y)))*.25; c.rgb+=(c.rgb-n.rgb)*D.x*2.2; }
  vec3 x=c.a>0.?c.rgb/c.a:c.rgb; a=c.a;
  if(K.a>0.){ float k=key(x); vec2 px=1./size; k=(k*2.+key(grab(u+px).rgb)+key(grab(u-px).rgb))*.25; a*=k; float mx=K.g>=K.b?x.g:x.b,ot=K.g>=K.b?max(x.r,x.b):max(x.r,x.g); float sp=max(0.,mx-ot)*K2.z; if(K.g>=K.b) x.g-=sp; else x.b-=sp; }
  x*=exp2(A.x*1.6); x.r*=1.+B.z*.28; x.b*=1.-B.z*.28; x.g*=1.-B.w*.18; x.r*=1.+B.w*.07; x.b*=1.+B.w*.07;
  float l=lum(clamp(x,0.,1.)); x+=A.z*.38*smoothstep(.35,1.,l)*(1.-.35*l)+A.w*.38*(1.-smoothstep(0.,.62,l))*(.25+l);
  x=(x-.5)*(1.+A.y*(A.y>0.?1.25:.8))+.5; l=lum(x); float mxx=max(x.r,max(x.g,x.b)),mn=min(x.r,min(x.g,x.b)); x=mix(vec3(l),x,max(0.,1.+B.x+B.y*(1.-clamp(mxx-mn,0.,1.))));
  if(C.x!=0.){ float g=C.x*3.14159265; vec3 k=vec3(.57735); x=x*cos(g)+cross(k,x)*sin(g)+k*dot(k,x)*(1.-cos(g)); }
  if(C.y>0.) x=mix(x,x*.72+.17,C.y); x=clamp(x,0.,1.);
  if(lutAmt>0.) x=mix(x,texture(lut,x*(1.-1./float(textureSize(lut,0).x))+.5/float(textureSize(lut,0).x)).rgb,lutAmt);
  if(halftone>0.){ float g=mix(90.,34.,halftone)*size.y/1080.; g=max(5.,size.y/mix(150.,46.,halftone)); mat2 r=mat2(.866,.5,-.5,.866); vec2 q=r*(u*size)/g; float d=length(fract(q)-.5),k=smoothstep(.02,-.02,d-sqrt(1.-lum(x))*.62); x=mix(x,mix(vec3(.97,.95,.9),x*.35,k),min(1.,halftone*2.)); }
  if(C.z!=0.){ float d=length((uv-.5)*vec2(1.05,1.)); x*=1.-C.z*smoothstep(.28,.82,d)*1.1; }
  if(C.w>0.) x+=(h21(floor(uv*size*.62)+fract(time*7.13)*91.)-.5)*C.w*.42;
  if(radius>0.){ vec2 q=abs((uv-.5)*size)-size*.5+radius; a*=smoothstep(.75,-.75,length(max(q,0.))+min(max(q.x,q.y),0.)-radius); }
  if(M.x>0.){ vec2 p=(uv-.5-Mc.xy)*vec2(size.x/size.y,1.); float d=shape(p),k=smoothstep(M.z*.5+.002,-M.z*.5-.002,d); a*=M.w>0.?1.-k:k; }
  if(Q.x>0.){ float q=smoothstep(Q.y,Q.z,texture(mat,src(uv)).r); a*=Q.w>0.?1.-q:q; }
  a*=opacity; o=vec4(clamp(x,0.,1.)*a,a); }`;
const COMP = HEAD + `
uniform sampler2D base,tex; uniform int mode;
vec3 bl(vec3 b,vec3 s){ if(mode==1) return b*s; if(mode==2) return 1.-(1.-b)*(1.-s); if(mode==3) return mix(2.*b*s,1.-2.*(1.-b)*(1.-s),step(.5,b)); if(mode==4) return mix(b-(1.-2.*s)*b*(1.-b),b+(2.*s-1.)*(sqrt(b)-b),step(.5,s));
 if(mode==5) return b+s; if(mode==6) return min(b,s); if(mode==7) return max(b,s); if(mode==8) return abs(b-s); if(mode==9) return clamp(b/(1.001-s),0.,1.); if(mode==10) return mix(2.*b*s,1.-2.*(1.-b)*(1.-s),step(.5,s)); if(mode==11) return clamp(s+lum(b)-lum(s),0.,1.); return s; }
void main(){ vec4 b=texture(base,uv),s=texture(tex,uv); vec3 c=s.a>0.?s.rgb/s.a:vec3(0.); o=vec4(mix(b.rgb,clamp(bl(b.rgb,c),0.,1.),s.a),1.); }`;
const BLUR = HEAD + `uniform sampler2D tex; uniform vec2 dir; void main(){ vec4 s=vec4(0.); float t=0.; for(int i=-12;i<=12;i++){ float x=float(i)/12.,w=exp(-x*x*3.2); s+=texture(tex,uv+dir*x)*w; t+=w; } o=s/t; }`;
const COPY = HEAD + `uniform sampler2D tex; uniform float dim; void main(){ o=texture(tex,uv)*vec4(vec3(dim),1.); }`;
/* Transition bodies: A leaves, B arrives, p runs 0 to 1, e is p eased, R is the aspect ratio. */
const TRANS = {
  fade: ['Dissolve', `o=mix(ta(uv),tb(uv),p);`],
  black: ['Dip to black', `o=p<.5?ta(uv)*(1.-p*2.):tb(uv)*(p*2.-1.); o.a=1.;`],
  white: ['Dip to white', `vec4 w=vec4(1.); o=p<.5?mix(ta(uv),w,p*2.):mix(w,tb(uv),p*2.-1.);`],
  push: ['Push left', `float x=uv.x+e; o=x<1.?ta(vec2(x,uv.y)):tb(vec2(x-1.,uv.y));`],
  pushup: ['Push up', `float y=uv.y-e; o=y>0.?ta(vec2(uv.x,y)):tb(vec2(uv.x,y+1.));`],
  slide: ['Slide over', `float x=uv.x-(1.-e); o=x>0.?tb(vec2(x,uv.y)):ta(uv+vec2(e*.25,0.))*(1.-.45*e*smoothstep(-.35,0.,x)); o.a=max(o.a,step(0.,-x)*ta(uv).a);`],
  wipe: ['Soft wipe', `float k=smoothstep(-.08,.08,e*1.16-.08-uv.x); o=mix(ta(uv),tb(uv),k);`],
  slash: ['Diagonal cut', `float d=uv.x*.72+uv.y*.28*1.; float g=smoothstep(0.,.004,abs(uv.x+uv.y*.35-e*1.4)-.012*sin(p*3.1416)); float s=uv.x+uv.y*.35-e*1.4; o=s<0.?tb(uv+vec2((1.-e)*.12,0.)):ta(uv-vec2(e*.12,0.)*-1.); o=mix(vec4(1.),o,g);`],
  iris: ['Iris', `float d=length((uv-.5)*vec2(R,1.)); o=mix(ta(uv),tb(uv),smoothstep(.01,-.01,d-e*length(vec2(R,1.))*.52));`],
  whip: ['Whip pan', `vec4 s=vec4(0.); float b=sin(p*3.14159)*.22; for(int i=0;i<16;i++){ float x=uv.x+e*2.+(float(i)/15.-.5)*b; s+=x<1.?ta(vec2(x,uv.y)):x<2.?ta(vec2(2.-x,uv.y))*step(p,.5)+tb(vec2(2.-x,uv.y))*step(.5,p):tb(vec2(x-2.,uv.y)); } o=s/16.;`],
  zoom: ['Punch in', `vec4 s=vec4(0.); float b=sin(p*3.14159)*.24; vec2 q=uv-.5; for(int i=0;i<16;i++){ float k=float(i)/15.*b; s+=p<.5?ta(.5+q*(1.-p*.9-k)):tb(.5+q*(1.+(1.-p)*.7-k)); } o=s/16.;`],
  spin: ['Spin', `vec4 s=vec4(0.); vec2 q=(uv-.5)*vec2(R,1.); for(int i=0;i<14;i++){ float g=(p<.5?e*3.2:(e-1.)*3.2)+(float(i)/13.-.5)*sin(p*3.14159)*.7; vec2 r=mat2(cos(g),sin(g),-sin(g),cos(g))*q/vec2(R,1.); s+=p<.5?ta(.5+r):tb(.5+r); } o=s/14.;`],
  glitch: ['Signal loss', `float t=floor(p*14.),k=sin(p*3.14159); float r=h21(vec2(floor(uv.y*22.),t)); vec2 u=uv+vec2((r-.5)*k*.35*step(.45,r),0.); float q=k*.03; bool n=h21(vec2(floor(uv.y*9.),t+7.))<p; vec4 a=n?tb(u):ta(u); o=vec4((n?tb(u+vec2(q,0.)):ta(u+vec2(q,0.))).r,a.g,(n?tb(u-vec2(q,0.)):ta(u-vec2(q,0.))).b,a.a);`],
  burn: ['Paper burn', `float n=fbm(uv*vec2(R,1.)*5.)*.8+uv.x*.2,k=e*1.2-.1; float d=n-k; vec4 c=mix(tb(uv),ta(uv),smoothstep(0.,.012,d)); float f=smoothstep(.07,0.,abs(d-.012))*sin(p*3.1416); o=vec4(mix(c.rgb,vec3(1.,.52,.18)*(1.2-f*.3),f),max(c.a,f));`],
  blocks: ['Tiles', `vec2 g=floor(uv*vec2(12.*R,12.)); float d=h21(g)*.65; float k=smoothstep(d,d+.3,p); o=mix(ta(uv),tb(uv),step(.5,k)); o.rgb+=(1.-abs(k*2.-1.))*.18;`],
  blinds: ['Blinds', `float k=fract(uv.x*9.); o=k<e*1.02?tb(uv):ta(uv)*(1.-.4*smoothstep(.2,0.,k-e)*sin(p*3.1416)); o.a=1.;`],
  ripple: ['Ripple', `vec2 q=(uv-.5)*vec2(R,1.); float d=length(q); vec2 w=normalize(q+1e-4)*sin(d*38.-p*16.)*.022*sin(p*3.14159); o=mix(ta(uv+w),tb(uv+w),smoothstep(.2,.8,p));`],
  melt: ['Colour melt', `vec4 a=ta(uv),b=tb(uv); float k=smoothstep(0.,.35,p*1.35-lum(a.rgb)); o=mix(a,b,k);`],
};
const transSrc = b => HEAD + `uniform sampler2D A,B; uniform float p,R; vec2 mr(vec2 u){ return abs(mod(u-1.,2.)-1.); } vec4 ta(vec2 u){ return texture(A,mr(u)); } vec4 tb(vec2 u){ return texture(B,mr(u)); } void main(){ float e=p*p*(3.-2.*p); ${b} }`;

/* Scenes are small programs that paint moving backdrops and overlays. c1, c2 and c3 are yours to recolour. */
const SCENES = {
  dunes: ['Dune sea', ['#ff8f6b', '#5b2a4e', '#ffe1a8'], `vec2 q=vec2(u.x*R,u.y); vec3 sky=mix(c1,mix(c2,c1,.25),smoothstep(.35,1.05,u.y)); vec2 s=vec2(R*.64,.63); float d=length(q-s); vec3 c=sky+c3*.34*exp(-d*3.2); c=mix(c,c3,smoothstep(.108,.103,d)); c=mix(c,mix(c1,c3,.35),smoothstep(.56,.62,fbm(vec2(q.x*1.2-T*.03,q.y*7.)))*.3*smoothstep(.45,.8,u.y));
   for(int i=0;i<5;i++){ float f=float(i),x=q.x*(1.7-f*.22)+f*7.3+T*(.018+.026*f*f); float ph=x*1.35+sin(x*.7)*.8; float r=.56-f*.105+(.055+.012*f)*sin(ph)+.018*sin(x*3.1+f); float k=smoothstep(.0025,-.0025,u.y-r); vec3 lit=mix(mix(c1,c3,.32),c2,.22+f*.17); vec3 shd=mix(c2,c1,.24-f*.05)*(.92-f*.12); float side=smoothstep(-.25,.25,cos(ph)+(r-u.y)*4.-.2); vec3 g=mix(lit,shd,side); g+=c3*.12*smoothstep(.02,0.,r-u.y)*(1.-side); g*=1.-.05*sin((u.y-r)*220.+x*9.)*smoothstep(.3,0.,r-u.y)*(f*.2); c=mix(c,g,k); } o=vec4(c,1.);`],
  tide: ['Evening tide', ['#2a6f7f', '#f3a683', '#fff0cf'], `vec2 q=vec2(u.x*R,u.y); float hz=.47; vec3 c; vec2 s=vec2(R*.5,.6); if(u.y>hz){ c=mix(c2,mix(c1,c2,.25),smoothstep(hz,1.05,u.y)); float d=length(q-s); c+=c3*.32*exp(-d*3.); float cl=fbm(vec2(q.x*1.5+T*.02,u.y*9.)); c=mix(c,mix(c2,c3,.6),smoothstep(.5,.75,cl)*.5); c=mix(c,c3,smoothstep(.13,.126,d)); }
   else { float z=(hz-u.y)/hz; float y=1./(z+.035); float w=fbm(vec2(q.x*y*1.1,y*3.-T*.55))+.5*ns(vec2(q.x*y*3.,y*9.-T*1.3)); c=mix(mix(c1,c2,.55),c1*.42,smoothstep(0.,.75,z)); c+=mix(c2,c3,.4)*.16*smoothstep(.72,1.,w); float gl=exp(-pow(abs(q.x-s.x)/(.06+z*.3),2.)); c=mix(c,c3,gl*smoothstep(.62,.9,w)*.95); float f=smoothstep(.02,0.,abs(u.y-.09-.035*sin(q.x*2.2+T*.7)-.03*ns(vec2(q.x*5.,T*.3)))); c=mix(c,vec3(1.),f*.7); } o=vec4(c,1.);`],
  road: ['Night drive', ['#1c1740', '#e8576d', '#ffd9a0'], `vec2 q=vec2((u.x-.5)*R,u.y); float hz=.5; vec3 c=mix(c2,c1,smoothstep(hz-.02,.86,u.y)); c+=step(.9965,h21(floor(vec2(q.x,u.y)*150.)))*smoothstep(.62,.9,u.y)*(.5+.5*sin(T*2.+q.x*90.)); c=mix(c,c3,smoothstep(.112,.108,length(q-vec2(.0,.6)))); for(int i=0;i<3;i++){ float f=float(i); float r=hz+.15-.05*f+.09*(fbm(vec2(q.x*(2.+f)+f*9.+5.,f))-.5)*2.; c=mix(c,mix(mix(c2,c1,.55+.18*f),c1*.7,f*.35),smoothstep(.002,-.002,u.y-r)); }
   if(u.y<hz){ float z=1./(hz-u.y+.004); float cv=sin(T*.35)*.0016*z*z*.25; float x=(q.x)*z*.5-cv; float rd=smoothstep(1.02,.99,abs(x)); vec3 g=c1*(.42+.2*step(.5,fract(z*.25+T*1.6))); vec3 a=c1*.62+.035; c=mix(g,a,rd); float ln=step(abs(x),.022)*step(.5,fract(z*.35+T*2.2)); float ed=smoothstep(.02,.012,abs(abs(x)-.93)); c=mix(c,c3,ln*.95); c=mix(c,mix(c2,c3,.5),ed); c+=c3*.24*exp(-abs(x)*1.4)*smoothstep(.5,0.,u.y); float ps=fract(z*.09+T*.55); c+=c2*.5*smoothstep(.05,0.,abs(abs(x)-1.12))*smoothstep(.08,0.,ps); } o=vec4(c,1.);`],
  city: ['Lit windows', ['#23364f', '#f08a5d', '#ffdf9e'], `vec2 q=vec2(u.x*R,u.y); vec3 c=mix(c2,c1,smoothstep(.15,.95,u.y)); c=mix(c,c3,smoothstep(.09,.086,length(q-vec2(R*.27,.74)))); for(int i=0;i<4;i++){ float f=float(i); float x=q.x*(6.5-f*1.2)+T*(.05+f*.09)+f*31.; float b=floor(x),hh=.62-.11*f+.24*h21(vec2(b,f)); vec3 w=mix(mix(c2,c1,.45+f*.13),c1*.45,f*.28); float fx=fract(x); float k=step(u.y,hh)*step(.02,fx); vec2 g=vec2(fx*5.,u.y*(26.-f*3.)); vec2 gi=floor(g),gf=fract(g); float on=step(.62,h21(gi+b*7.+f*3.+floor(T*.12+h21(gi+b)*9.)*.13)); float win=step(.22,gf.x)*step(gf.x,.78)*step(.25,gf.y)*step(gf.y,.75)*step(gi.x,4.)*step(u.y,hh-.03); vec3 bb=mix(w,mix(c3,c2,h21(gi+3.)*.4),win*on*(.35+f*.2)); c=mix(c,bb,k); } o=vec4(c,1.);`],
  drift: ['Slow colour', ['#e4572e', '#f4b6c2', '#29335c'], `vec2 q=vec2(u.x*R,u.y); vec2 w=vec2(fbm(q*1.1+T*.07),fbm(q*1.1-T*.06+9.)); float a=fbm(q*.9+w*1.9+T*.03),b=fbm(q*.8-w*1.6+4.); vec3 c=mix(c1,c2,smoothstep(.25,.72,a)); c=mix(c,c3,smoothstep(.42,.78,b)); o=vec4(c,1.);`],
  rays: ['Sunburst', ['#f6c445', '#ef7b45', '#fff3d6'], `vec2 q=vec2((u.x-.5)*R,u.y-.36); float a=atan(q.y,q.x)/6.2831853*20.+T*.35,d=length(q); float k=smoothstep(.47,.53,abs(fract(a)-.5)*2.); vec3 c=mix(c1,c2,k); c=mix(c,c3,smoothstep(.7,0.,d)*.45); c=mix(c,c3,smoothstep(.172,.169,d)); c=mix(c,c2,smoothstep(.142,.139,d)); o=vec4(c,1.);`],
  dots: ['Dot wave', ['#f3efe6', '#d7263d', '#1b1b1e'], `vec2 q=vec2(u.x*R,u.y)*17.; vec2 i=floor(q),f=fract(q)-.5; float s=.14+.24*(.5+.5*sin(i.x*.42+T*1.6+sin(i.y*.38+T*.7)*1.7)); vec3 k=mix(c2,c3,smoothstep(.2,.9,.5+.5*sin(i.y*.3-i.x*.18+T*.5))); o=vec4(mix(c1,k,smoothstep(s+.03,s-.03,length(f))),1.);`],
  tape: ['Moving stripes', ['#3557d6', '#ff6f91', '#fdf6ec'], `float x=(u.x*R+u.y*.8)*3.2-T*.32; float f=fract(x),i=mod(floor(x),3.); vec3 c=i<1.?c1:i<2.?c2:c3; c*=1.-.14*smoothstep(.06,0.,f); c*=.975+.05*ns(u*vec2(R,1.)*420.); o=vec4(c,1.);`],
  ink: ['Marbling', ['#0f4c5c', '#f6ead7', '#e36414'], `vec2 q=vec2(u.x*R,u.y)*1.5; for(int i=0;i<3;i++) q+=.42*vec2(sin(q.y*2.1+T*.13+float(i)),cos(q.x*1.9-T*.11+float(i)*2.)); float v=sin(q.x*5.+q.y*3.+fbm(q*2.)*4.); vec3 c=mix(c1,c2,smoothstep(-.12,.12,v)); c=mix(c,c3,smoothstep(.1,.0,abs(v-.52))); o=vec4(c,1.);`],
  curtain: ['Northern lights', ['#0c1b33', '#58e0b5', '#b38cff'], `vec2 q=vec2(u.x*R,u.y); vec3 c=mix(c1*1.5,c1*.6,u.y); c+=step(.997,h21(floor(q*170.)))*.7; for(int i=0;i<3;i++){ float f=float(i),x=q.x*1.3+f*3.1; float y=.38+.13*f+.12*sin(x*1.6+T*.22+f)+.09*fbm(vec2(x*1.7,T*.12+f)); float d=u.y-y; float r=.55+.45*ns(vec2(x*26.+sin(T*.3+x)*2.,T*.5)); c+=mix(c2,c3,clamp(d*2.6+f*.18,0.,1.))*r*exp(-max(d,0.)*4.6)*smoothstep(-.02,.012,d)*.62; } float r=.14+.09*fbm(vec2(q.x*2.6,2.)); c=mix(c,c1*.32,smoothstep(.003,-.003,u.y-r)); o=vec4(c,1.);`],
  leak: ['Light leak', ['#ff6a3d', '#ffc56b', '#c2255c'], `vec2 q=vec2(u.x,u.y); float a=smoothstep(.75,0.,length((q-vec2(.05+.12*sin(T*.5),.7+.2*cos(T*.37)))*vec2(1.2,.8))),b=smoothstep(.6,0.,length((q-vec2(1.02+.08*sin(T*.4+2.),.3+.25*sin(T*.3)))*vec2(1.,.7))); vec3 c=mix(c1,c2,a)*a*a*1.1+c3*b*b*.9; c*=.8+.2*sin(T*2.3); o=vec4(c,1.);`, 'screen'],
  dust: ['Film dust', ['#ffffff', '#c9c2b5', '#000000'], `float t=floor(T*12.); vec2 q=vec2(u.x*R,u.y); float v=0.; for(int i=0;i<7;i++){ vec2 p=vec2(h21(vec2(t,float(i)))*R,h21(vec2(t+5.,float(i)))); float s=.0015+.004*h21(vec2(float(i),t+2.)); v+=smoothstep(s,0.,length((q-p)*vec2(1.,.5+h21(vec2(t,float(i)+3.))))); } float lx=h21(vec2(floor(T*3.),2.)); v+=.35*smoothstep(.0012,0.,abs(u.x-lx-.002*sin(u.y*9.)))*step(.45,h21(vec2(floor(T*3.),8.))); v+=.07*h21(floor(q*420.)+t); o=vec4(c1*v,1.);`, 'screen'],
  bokeh: ['Bokeh', ['#ffb870', '#ff7a90', '#8fb7ff'], `vec2 q=vec2(u.x*R,u.y); vec3 c=vec3(0.); for(int i=0;i<16;i++){ float f=float(i); vec2 p=vec2(fract(h21(vec2(f,1.))+T*.012*(h21(vec2(f,4.))-.5)*2.)*R*1.2-.1*R,fract(h21(vec2(f,2.))+T*.02*(.3+h21(vec2(f,5.))))*1.3-.15); float r=.03+.085*h21(vec2(f,3.)),d=length(q-p); vec3 k=mix(mix(c1,c2,h21(vec2(f,6.))),c3,step(.7,h21(vec2(f,7.)))); c+=k*(smoothstep(r,r*.9,d)*.24+smoothstep(.012,0.,abs(d-r*.94))*.2)*(.6+.4*sin(T*1.2+f)); } o=vec4(c,1.);`, 'screen'],
  snow: ['Snowfall', ['#ffffff', '#d9e6ff', '#000000'], `vec2 q=vec2(u.x*R,u.y); float v=0.; for(int i=0;i<5;i++){ float f=float(i),s=5.+f*4.5; vec2 p=q*s+vec2(sin(T*.5+f)*.6,T*(1.9-f*.12)+f*13.); vec2 g=floor(p),k=fract(p)-.5; float r=h21(g+f); vec2 of=vec2(r-.5,h21(g+f+7.)-.5)*.62; v+=smoothstep(.14,.02,length(k-of))*step(.42,r)*(.95-.14*f); } o=vec4(mix(c2,c1,.5)*v,1.);`, 'screen'],
  confetti: ['Confetti', ['#ff5a5f', '#ffd166', '#4aa8ff'], `vec2 q=vec2(u.x*R,u.y); o=vec4(0.); for(int i=0;i<4;i++){ float f=float(i),s=5.5+f*2.6; vec2 p=q*s+vec2(sin(T*.8+q.y*3.+f)*.35,T*(2.4-f*.25)+f*9.); vec2 g=floor(p),k=fract(p)-.5; float r=h21(g+f*3.),a=T*(2.+r*4.)+r*6.3; if(r>.5){ k-=vec2(h21(g+2.)-.5,h21(g+5.)-.5)*.5; k=mat2(cos(a),sin(a),-sin(a),cos(a))*k; float m=step(abs(k.x),.13)*step(abs(k.y),.07*abs(cos(a*1.3))+.012); vec3 c=r<.67?c1:r<.84?c2:c3; o=mix(o,vec4(c*(.75+.25*cos(a)),1.),m); } }`, 'normal'],
};
const sceneSrc = b => HEAD + `uniform float T,R; uniform vec3 c1,c2,c3; void main(){ vec2 u=uv; ${b} }`;
const BLENDS = ['normal', 'multiply', 'screen', 'overlay', 'soft light', 'add', 'darken', 'lighten', 'difference', 'dodge', 'hard light', 'colour'];
const MASKS = ['none', 'circle', 'rectangle', 'split', 'film strip', 'heart', 'star'];
const rgb = s => { const n = parseInt((s || '#000000').slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

class Compositor {
  static all = new Set();
  constructor(canvas) {
    Compositor.all.add(this); this.cv = canvas; const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!g || g.isContextLost()) Compositor.all.delete(this); if (!g || g.isContextLost()) throw new Error('WebGL 2 is not available');
    /* Phones shut graphics down when memory runs short or the page sits in the background. Asking to keep the event lets them hand it back. */
    canvas.addEventListener('webglcontextlost', e => { if (this.closed) return; e.preventDefault(); this.lost = true; this.onlost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { if (this.closed) return; this.setup(); this.lost = false; this.onback?.(); });
    this.max = Math.min(g.getParameter(g.MAX_TEXTURE_SIZE) || 4096, g.getParameter(g.MAX_VIEWPORT_DIMS)?.[0] || 4096); this.setup();
  }
  setup() {
    const g = this.g;
    this.pr = {}; this.tx = new Map(); this.luts = new Map(); this.fb = {}; this.tick = 0;
    const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.full = [2, 0, 0, 0, 2, 0, -1, -1, 1];
    this.lut0 = this.lut3(2, new Uint8Array(24));
  }
  gone() { return this.lost || this.g.isContextLost(); }
  /** Give back the pictures and buffers. They are made again when next needed. */
  trim() { const g = this.g; for (const e of this.tx.values()) g.deleteTexture(e.t); this.tx.clear(); for (const k in this.fb) { g.deleteTexture(this.fb[k].t); g.deleteFramebuffer(this.fb[k].f); } this.fb = {}; }
  /** Finished with for good. Phones allow only a few of these at once, so none may be left behind. */
  close() { if (this.closed) return; this.closed = true; Compositor.all.delete(this); this.trim(); this.g.getExtension('WEBGL_lose_context')?.loseContext(); this.cv.width = this.cv.height = 1; }
  prog(k, src) {
    if (this.pr[k]) return this.pr[k]; const g = this.g, p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, src]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(k + ': ' + g.getShaderInfoLog(x)); g.attachShader(p, x); }
    g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); const u = {}; for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) { const a = g.getActiveUniform(p, i); u[a.name] = [g.getUniformLocation(p, a.name), a.type]; }
    return this.pr[k] = { p, u };
  }
  /** Run a program into a target (null draws to the canvas) with named uniforms and textures. */
  run(pr, target, un, clear = true) {
    const g = this.g; g.useProgram(pr.p); g.bindFramebuffer(g.FRAMEBUFFER, target ? target.f : null); g.viewport(0, 0, target ? target.w : this.W, target ? target.h : this.H);
    if (clear) { g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); } let unit = 0; un.m ||= this.full;
    for (const k in pr.u) {
      const [l, t] = pr.u[k], v = un[k]; if (t === g.SAMPLER_2D || t === g.SAMPLER_3D) { g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(t === g.SAMPLER_3D ? g.TEXTURE_3D : g.TEXTURE_2D, v || (t === g.SAMPLER_3D ? this.lut0 : null)); g.uniform1i(l, unit++); continue; }
      if (v == null) { if (t === g.FLOAT) g.uniform1f(l, 0); else if (t === g.FLOAT_VEC4) g.uniform4f(l, 0, 0, 0, 0); continue; }
      t === g.FLOAT ? g.uniform1f(l, v) : t === g.FLOAT_VEC2 ? g.uniform2fv(l, v) : t === g.FLOAT_VEC3 ? g.uniform3fv(l, v) : t === g.FLOAT_VEC4 ? g.uniform4fv(l, v) : t === g.FLOAT_MAT3 ? g.uniformMatrix3fv(l, false, v) : g.uniform1i(l, v);
    }
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }
  texture(w, h2) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); if (w) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h2, 0, g.RGBA, g.UNSIGNED_BYTE, null); return t; }
  size(W, H) {
    if (this.W === W && this.H === H) return; this.W = this.cv.width = W; this.H = this.cv.height = H; const g = this.g;
    for (const k in this.fb) { g.deleteTexture(this.fb[k].t); g.deleteFramebuffer(this.fb[k].f); } this.fb = {};
  }
  buf(k, half) { if (this.fb[k]) return this.fb[k]; const g = this.g, w = half ? Math.ceil(this.W / 2) : this.W, h2 = half ? Math.ceil(this.H / 2) : this.H, t = this.texture(w, h2), f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return this.fb[k] = { f, t, w, h: h2 }; }
  /** Upload a picture. `ver` says when the content under a key has changed. */
  upload(key, src, ver) {
    const g = this.g; let e = this.tx.get(key); if (e && e.ver === ver && ver !== undefined) { e.at = this.tick; return e.t; }
    if (!e) this.tx.set(key, e = { t: this.texture() }); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, e.t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    try { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); } catch { return null; } e.ver = ver; e.at = this.tick; return e.t;
  }
  /* Each picture can be tens of megabytes, so only the ones in use stay. */
  sweep() { if (this.tx.size > 5) for (const [k, e] of this.tx) if (this.tick - e.at > 30) { this.g.deleteTexture(e.t); this.tx.delete(k); } }
  lut3(n, d) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_3D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T, g.TEXTURE_WRAP_R]) g.texParameteri(g.TEXTURE_3D, k, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texImage3D(g.TEXTURE_3D, 0, g.RGB8, n, n, n, 0, g.RGB, g.UNSIGNED_BYTE, d); return t; }
  lutFor(id) { const l = (S.p.luts || {})[id]; if (!l) return null; if (!this.luts.has(id)) this.luts.set(id, this.lut3(l.n, Uint8Array.from(atob(l.d), c => c.charCodeAt(0)))); return this.luts.get(id); }

  /** One table holding a clip's curves, wheels and colour changes, on top of any .cube table it uses. */
  gradeFor(c, amt) {
    if (!c.grade) return c.lut && this.lutFor(c.lut); const key = 'g' + JSON.stringify(c.grade) + (c.lut || '') + amt.toFixed(2); if (this.luts.has(key)) return this.luts.get(key);
    const old = [...this.luts.keys()].filter(k => k[0] === 'g' && k[1] === '{'); if (old.length > 9) { this.g.deleteTexture(this.luts.get(old[0])); this.luts.delete(old[0]); } const t = this.lut3(33, bakeGrade(c.grade, S.p.luts?.[c.lut], amt)); this.luts.set(key, t); return t;
  }
  /** The picture a clip shows at time t: { tex, w, h } in source pixels. */
  picture(c, t, sources, acc) {
    const p = S.p;
    if (c.type === 'adjust') return { tex: acc.t, w: p.w, h: p.h };
    if (c.type === 'scene') { const f = this.buf('scene' + (this.sc = ((this.sc || 0) + 1) % 4)), s = SCENES[c.scene]; if (!s) return null; const col = c.colors || s[1]; this.run(this.prog('s:' + c.scene, sceneSrc(s[2])), f, { T: (t - c.start) * (c.rate || 1) + 20, R: p.w / p.h, c1: rgb(col[0]), c2: rgb(col[1]), c3: rgb(col[2]) }); return { tex: f.t, w: p.w, h: p.h }; }
    if (c.type === 'text' || c.type === 'shape') { const r = rasterClip(c, t, this.H / p.h); return r && { tex: this.upload(c.id, r.cv, r.ver), w: r.w, h: r.h, px: true }; }
    const s = sources(c, t); if (!s) return null; const tex = s.src ? this.upload(s.key, s.src, s.ver) : this.tx.get(s.key)?.t; return tex && { tex, w: s.w, h: s.h };
  }
  /** Draw one clip, fully graded, into a buffer. */
  layer(c, t, target, sources, acc, over) {
    if (c.type === 'adjust' && c.fx) { const e = VFX[c.fx]; if (!e) return false; const T = (t - c.start) * (c.rate ?? 1), G = geom(c, t, S.p.w, S.p.h); this.run(this.prog('v:' + c.fx, vfxSrc(e[2])), target, { tex: acc.t, T, B: (T * (c.bpm || 120) / 60) % 1, k: val(c, 'fxAmt', t), R: S.p.w / S.p.h, op: G.op, px: [1 / S.p.w * S.p.h / 1080 * 1.0, 1 / 1080], M: c.mask ? [MASKS.indexOf(c.mask.kind), val(c, 'msize', t), val(c, 'mfeather', t), c.mask.inv ? 1 : 0] : [0, 0, 0, 0], Mc: [val(c, 'mx', t), -val(c, 'my', t), 0, c.mask?.aspect || 1.4] }); return true; }
    const pic = this.picture(c, t, sources, acc); if (!pic?.tex) return false;
    const g = geom(c, t, pic.w, pic.h, pic.px, over), k = this.H / S.p.h, v = n => val(c, n, t), W = S.p.w, H = S.p.h, r = -g.rot * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r), fx = c.flipH ? -1 : 1, fy = c.flipV ? -1 : 1;
    /* Turn the flat picture in space, then lay it on the frame. With no tilt, w stays 1 and this is an ordinary flat placement. */
    const rx = g.rx * Math.PI / 180, ry = g.ry * Math.PI / 180, far = Math.max(H * 1.5, Math.hypot(g.w, g.h) * .75), at = (u, vv) => { const a = (u - .5) * g.w * fx, b = (vv - .5) * g.h * fy, X = a * Math.cos(ry) + b * Math.sin(rx) * Math.sin(ry), Y = b * Math.cos(rx), z = 1 + (b * Math.sin(rx) * Math.cos(ry) - a * Math.sin(ry)) / far; return [(X * cs - Y * sn + g.x * z) * 2 / W, (X * sn + Y * cs - g.y * z) * 2 / H, z]; };
    const m0 = at(0, 0), m1 = at(1, 0), m2 = at(0, 1), m = [...m1.map((q, i) => q - m0[i]), ...m2.map((q, i) => q - m0[i]), ...m0];
    const lut = this.gradeFor(c, v('lutAmt')), key = c.key, mk = c.mask, cut = c.cut && !over && matteFor(c, t), mat = cut && this.upload('mt' + c.id, cut.cv, cut.ver);
    this.run(this.prog('layer', LAYER), target, {
      m, tex: pic.tex, mat, Q: mat ? [1, clamp(.5 - (c.cut.soft ?? .3) * .5 + (c.cut.shift || 0), 0, .98), clamp(.5 + (c.cut.soft ?? .3) * .5 + (c.cut.shift || 0), .02, 1), c.cut.inv ? 1 : 0] : null, lut, lutAmt: lut ? c.grade ? 1 : v('lutAmt') : 0, size: [Math.abs(g.w) * k, Math.abs(g.h) * k], crop: over ? [0, 0, 0, 0] : [v('cl'), v('cb'), v('cr'), v('ct')], Z: !over && v('str') ? [v('str') * Math.PI / 180, straightZoom(v('cl'), v('ct'), v('cr'), v('cb'), pic.w, pic.h, v('str')), pic.w / pic.h] : [0, 1, 1], opacity: g.op, radius: v('radius') * Math.min(g.w, g.h) * k * .5, time: t, halftone: v('halftone'),
      A: [v('exposure'), v('contrast'), v('highlights'), v('shadows')], B: [v('sat'), v('vib'), v('temp'), v('tint')], C: [v('hue'), v('fade'), v('vignette'), v('grain')], D: [v('sharpen'), v('rgb'), v('pixel'), v('glitch')],
      K: key ? [...rgb(key.color), 1] : [0, 0, 0, 0], K2: key ? [key.sim * .5, key.smooth * .35, key.spill] : [0, 0, 0], M: mk && !over ? [MASKS.indexOf(mk.kind), v('msize'), v('mfeather'), mk.inv ? 1 : 0] : [0, 0, 0, 0], Mc: [v('mx'), -v('my'), 0, mk?.aspect || 1.4],
    });
    const bl = (over ? S.p.bg.amt ?? .5 : v('blur')) + (g.blur || 0); if (bl > .002) this.blur(target, bl);
    const mb = over || c.type === 'adjust' ? 0 : v('mblur'); if (mb > 0) {
      const sh = mb * .03, near = x => geom(c, clamp(t + x, c.start, cend(c) - 1e-4), pic.w, pic.h, pic.px), a = near(-sh), b = near(sh), mv = [(b.x - a.x) / W, -(b.y - a.y) / H], ds = Math.log(Math.max(1e-3, b.h) / Math.max(1e-3, a.h)), dr = -(((b.rot - a.rot) % 360 + 540) % 360 - 180) * Math.PI / 180;
      if (Math.hypot(mv[0] * W, mv[1] * H) + Math.abs(ds) * g.h + Math.abs(dr) * g.h * .5 > 1.5) { const f = this.buf('mb'); this.run(this.prog('moveblur', MOVEBLUR), f, { tex: target.t, ctr: [.5 + g.x / W, .5 - g.y / H], mv, ds, dr, R: W / H }); this.run(this.prog('copy', COPY), target, { tex: f.t, dim: 1 }); }
    }
    return true;
  }
  blur(f, amt) { const a = this.buf('h1', true), b = this.buf('h2', true), P2 = this.prog('blur', BLUR), r = amt * .09; this.run(P2, a, { tex: f.t, dir: [r * this.H / this.W, 0] }); this.run(P2, b, { tex: a.t, dir: [0, r] }); this.run(P2, a, { tex: b.t, dir: [r * this.H / this.W * .37, 0] }); this.run(P2, f, { tex: a.t, dir: [0, r * .37] }); }
  /** Paint the whole project at time t. */
  frame(...a) { if (this.gone()) return; S.out = this !== comp; try { return this.render(...a); } finally { S.out = false; } }
  render(t, sources) {
    if (!this.W) return;
    const g = this.g, p = S.p; this.tick++; g.disable(g.BLEND);
    let acc = this.buf('acc0'), alt = this.buf('acc1'); const bg = rgb(p.bg.color); g.bindFramebuffer(g.FRAMEBUFFER, acc.f); g.viewport(0, 0, this.W, this.H); g.clearColor(...bg, 1); g.clear(g.COLOR_BUFFER_BIT);
    const comp = (tex, mode) => { this.run(this.prog('comp', COMP), alt, { base: acc.t, tex, mode: Math.max(0, BLENDS.indexOf(mode || 'normal')) }); [acc, alt] = [alt, acc]; };
    const main = mainTrack(), L = this.buf('L');
    if (p.bg.type === 'scene' && SCENES[p.bg.scene] && this.layer({ id: 'bg', type: 'scene', scene: p.bg.scene, start: 0, dur: 1e6, p: {} }, t, L, sources, acc)) comp(L.t);
    if (p.bg.type === 'image' && p.bg.media && this.layer({ id: 'bg', type: 'image', media: p.bg.media, fit: 'fill', start: 0, dur: 1e6, p: p.bg.amt ? { blur: p.bg.amt } : {} }, t, L, sources, acc)) comp(L.t);
    for (const { tr, a, b, p: k } of stackAt(t)) {
      const c = b || a;
      if (p.bg.type === 'blur' && tr === main && (c.type === 'video' || c.type === 'image') && this.layer(c, t, L, sources, acc, true)) comp(L.t);
      if (a && b) {
        const A = this.buf('TA'), B2 = this.buf('TB'), T2 = this.buf('TT'); g.clearColor(0, 0, 0, 0); for (const f of [A, B2]) { g.bindFramebuffer(g.FRAMEBUFFER, f.f); g.clear(g.COLOR_BUFFER_BIT); }
        this.layer(a, t, A, sources, acc); this.layer(b, t, B2, sources, acc); const ty = TRANS[b.trans.type] ? b.trans.type : 'fade';
        this.run(this.prog('t:' + ty, transSrc(TRANS[ty][1])), T2, { A: A.t, B: B2.t, p: k, R: p.w / p.h }); comp(T2.t, b.blend);
      } else if (this.layer(c, t, L, sources, acc)) comp(L.t, c.blend);
    }
    this.run(this.prog('copy', COPY), null, { tex: acc.t, dim: 1 }); this.sweep();
  }
}
/** What is on screen at t, bottom to top. During a transition an entry carries both clips. */
function stackAt(t) {
  const out = [];
  for (const tr of S.p.tracks.filter(x => x.kind === 'v' && !x.hidden).reverse()) {
    const l = onTrack(tr.id); let hit = null;
    for (const c of l) if (c.trans) { const d = c.trans.dur, a = prevOf(c); if (a && t >= c.start - d / 2 && t < c.start + d / 2) { hit = { tr, a, b: c, p: (t - c.start + d / 2) / d }; break; } }
    if (!hit) { const c = l.find(x => t >= x.start - 1e-6 && t < cend(x) - 1e-6); if (c) hit = { tr, a: c }; }
    if (hit) out.push(hit);
  }
  return out;
}
/* Entrances, exits and loops shared by every visual clip. k: 0 = away, 1 = settled. */
const MOVES = {
  fade: ['Fade', k => ({ op: k })], rise: ['Rise', k => ({ dy: (1 - k) * .16, op: k })], drop: ['Drop', k => ({ dy: -(1 - k) * .16, op: k })], left: ['From left', k => ({ dx: -(1 - k) * .5, op: k })], right: ['From right', k => ({ dx: (1 - k) * .5, op: k })],
  grow: ['Grow', k => ({ s: .6 + .4 * k, op: k })], settle: ['Settle', k => ({ s: 1.35 - .35 * k, op: k })], pop: ['Pop', (k, r) => ({ s: Math.max(.01, EASES.back(r)), op: Math.min(1, r * 4) })], spin: ['Spin', k => ({ rot: (1 - k) * -120, s: .3 + .7 * k, op: k })], focus: ['Focus', k => ({ blur: (1 - k) * .8, op: k })], bounce: ['Bounce', (k, r) => ({ dy: -(1 - EASES.bounce(r)) * .45, op: Math.min(1, r * 5) })],
};
const LOOPS = { pulse: ['Pulse', t => ({ s: 1 + .045 * Math.sin(t * 5) })], sway: ['Sway', t => ({ rot: 3.5 * Math.sin(t * 2.4) })], float: ['Float', t => ({ dy: .012 * Math.sin(t * 2) })], shake: ['Shake', t => ({ dx: .006 * Math.sin(t * 47), dy: .006 * Math.sin(t * 53 + 1), rot: .5 * Math.sin(t * 41) })], zoomin: ['Slow push in', (t, f) => ({ s: 1 + .14 * f })], zoomout: ['Slow pull out', (t, f) => ({ s: 1.14 - .14 * f })], drift: ['Drift', (t, f) => ({ s: 1.12, dx: .05 - .1 * f })] };
/** A selected clip whose entrance has not begun yet is shown settled, so adding a title or sticker never looks like nothing happened. */
const atRest = (c, x) => x < .07 && !S.playing && !S.out && S.sel.has(c.id);
/** Where a clip sits, in project pixels from the centre: shared by the compositor and the on-screen handles. */
function geom(c, t, nw, nh, px, over) {
  const W = S.p.w, H = S.p.h, v = n => val(c, n, t); if (over) { const k = Math.max(W / nw, H / nh) * 1.1; return { x: 0, y: 0, w: nw * k, h: nh * k, rot: 0, op: 1, rx: 0, ry: 0 }; }
  const cw = nw * Math.max(.02, 1 - v('cl') - v('cr')), ch = nh * Math.max(.02, 1 - v('ct') - v('cb')), b = px ? 1 : c.fit === 'fill' ? Math.max(W / cw, H / ch) : Math.min(W / cw, H / ch);
  const g = { x: v('x') * W, y: v('y') * H, w: cw * b * v('scale'), h: ch * b * v('scale'), rot: v('rot'), op: clamp(v('opacity'), 0, 1), blur: 0, rx: v('rx'), ry: v('ry') }, x = t - c.start, a = c.anim || {}, ad = r => { if (r.op != null) g.op *= clamp(r.op, 0, 1); g.x += (r.dx || 0) * W; g.y += (r.dy || 0) * H; g.w *= r.s ?? 1; g.h *= r.s ?? 1; g.rot += r.rot || 0; g.blur += r.blur || 0; g.rx += r.rx || 0; g.ry += r.ry || 0; };
  if (a.in && x < a.in.dur && !atRest(c, x)) { const r = clamp(x / a.in.dur, 0, 1); ad(MOVES[a.in.type][1](EASES.out(r), r)); }
  if (a.out && c.dur - x < a.out.dur) { const r = clamp((c.dur - x) / a.out.dur, 0, 1); ad(MOVES[a.out.type][1](EASES.out(r), r)); }
  if (a.loop && LOOPS[a.loop]) ad(LOOPS[a.loop][1](x, clamp(x / c.dur, 0, 1)));
  if (c.trig) for (const q of c.trig) { const r = trigAt(q, x); if (r) ad(r); }
  if (c.stab) { const o = stabAt(c, t); if (o) { const z = 1 + .16 * c.stab; g.x += o[0] * g.w * c.stab; g.y += o[1] * g.h * c.stab; g.w *= z; g.h *= z; } } return g;
}
/* Looks: named starting points built only from the ordinary sliders. */
const LOOKS = {
  'None': {}, 'Clean': { contrast: .12, vib: .2, highlights: -.12, shadows: .12, sharpen: .2 }, 'Teal hour': { temp: -.18, tint: -.12, contrast: .2, sat: -.08, shadows: -.1, fade: .12 }, 'Late sun': { temp: .38, exposure: .06, vib: .2, highlights: -.2, fade: .14 }, 'Newsprint': { sat: -1, contrast: .38, grain: .22, highlights: .08 }, 'Faded print': { fade: .6, sat: -.22, temp: .12, grain: .18, contrast: -.05 }, 'Night shift': { exposure: -.18, temp: -.32, contrast: .24, sat: -.2, vignette: .45 }, 'Candy': { vib: .55, exposure: .08, tint: .22, contrast: .05 }, 'Tape rip': { rgb: .22, grain: .32, fade: .26, sat: .15, glitch: .06, sharpen: .4 }, 'Silver': { sat: -.62, contrast: .32, highlights: .12, sharpen: .3 }, 'Forest': { temp: -.06, tint: -.32, sat: -.1, shadows: -.12, contrast: .16 }, 'Postcard': { temp: .2, sat: .24, contrast: .14, vignette: .3, highlights: -.15 },
};

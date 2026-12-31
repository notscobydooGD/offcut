'use strict';
/* Video effects, extra filters, transitions and moves. An effect is a small program run over everything beneath it.
   In an effect body: uv is the place on screen, q is uv from the centre, s(u) reads the picture, c is the result,
   k is the strength (0 to 1), T is seconds, B runs 0 to 1 across each beat, R is the aspect ratio. */
const VFX = {
  punch: ['Beat zoom', 'Motion', `float z=exp(-B*5.)*.26*k; c=vec3(0.); for(int i=0;i<10;i++) c+=s(.5+q*(1.-z*(.55+.45*float(i)/9.))); c/=10.;`],
  shake: ['Camera shake', 'Motion', `vec2 d=vec2(ns(vec2(T*15.,1.))-.5,ns(vec2(T*15.,7.))-.5)*.13*k; c=vec3(0.); for(int i=0;i<6;i++) c+=s(.5+q*(1.-.12*k)+d*(.8+.08*float(i))); c/=6.;`],
  flash: ['Beat flash', 'Motion', `c=mix(c,vec3(1.),exp(-B*7.)*k*.8);`],
  blink: ['Beat blink', 'Motion', `c*=1.-k*exp(-B*8.);`],
  swayz: ['Drunk sway', 'Motion', `float g=sin(T*1.7)*.09*k; vec2 r=q*vec2(R,1.); r=mat2(cos(g),sin(g),-sin(g),cos(g))*r*(1.-.14*k); vec2 u=.5+r/vec2(R,1.)+vec2(sin(T*1.1),cos(T*1.4))*.02*k; c=mix(s(u),s(u+vec2(.018*k,0.)),.5);`],
  zoomblur: ['Rush blur', 'Motion', `c=vec3(0.); for(int i=0;i<20;i++) c+=s(.5+q*(1.-float(i)/19.*.34*k)); c/=20.;`],
  spinblur: ['Spin blur', 'Motion', `c=vec3(0.); vec2 r=q*vec2(R,1.); for(int i=0;i<18;i++){ float g=(float(i)/17.-.5)*.55*k*smoothstep(.05,.6,length(r)); c+=s(.5+mat2(cos(g),sin(g),-sin(g),cos(g))*r/vec2(R,1.)); } c/=18.;`],
  lines: ['Speed lines', 'Motion', `vec2 r=q*vec2(R,1.); float a=atan(r.y,r.x),n=h21(vec2(floor(a*48.),floor(T*11.))),d=length(r); c=mix(c,vec3(1.),step(.72,n)*smoothstep(.36,.75,d+n*.12)*k);`],
  glitch: ['Glitch', 'Retro', `float t=floor(T*11.),r=h21(vec2(floor(uv.y*24.),t)),g=step(.55,h21(vec2(t,3.))); vec2 u=uv+vec2((r-.5)*step(.62,r)*.32*k*g,0.); float w=.018*k*(g+.25); c=vec3(s(u+vec2(w,0.)).r,s(u).g,s(u-vec2(w,0.)).b);`],
  split: ['Colour split', 'Retro', `vec2 d=vec2(.016+.01*sin(T*5.),.006*cos(T*4.))*k; c=vec3(s(uv+d).r,c.g,s(uv-d).b);`],
  vhs: ['Home tape', 'Retro', `float w=(ns(vec2(uv.y*7.,T*2.4))-.5)*.012*k,b=smoothstep(.035,0.,abs(fract(uv.y+T*.13)-.5)-.01); vec2 u=uv+vec2(w+b*.03*k*(h21(vec2(floor(uv.y*160.),floor(T*24.)))-.3),0.); vec3 a=s(u); vec3 e=vec3(0.); for(int i=0;i<6;i++) e+=s(u+vec2(.004*float(i)*k,0.)); e/=6.; c=vec3(lum(a))+ (e-lum(e))*1.15; c+=(h21(uv*vec2(700.,480.)+fract(T)*70.)-.5)*.2*k+b*.12*k; c*=1.-.1*k*step(.5,fract(uv.y*220.)); c=mix(c,c*vec3(1.05,.98,.94)+.035,k);`],
  crt: ['Old TV', 'Retro', `vec2 r=q*(1.+dot(q,q)*.42*k); vec2 u=.5+r; c=s(u); float l=.5+.5*sin(u.y*900.); vec3 m=mod(gl_FragCoord.x,3.)<1.?vec3(1.2,.85,.85):mod(gl_FragCoord.x,3.)<2.?vec3(.85,1.2,.85):vec3(.85,.85,1.2); c=mix(c,c*m*(.72+.4*l)*1.12,k); c*=step(max(abs(r.x),abs(r.y)),.5)*(1.-dot(q,q)*.9*k);`],
  oldfilm: ['Old film', 'Retro', `vec2 u=uv+vec2(0.,(h21(vec2(floor(T*12.),2.))-.5)*.012*k); float l=lum(s(u)); c=mix(s(u),vec3(l)*vec3(1.08,.96,.76)+vec3(.05,.03,0.),k); float x=h21(vec2(floor(T*9.),5.)); c+=smoothstep(.0016,0.,abs(uv.x-x))*.35*k; c+=(h21(uv*640.+fract(T*3.7)*30.)-.5)*.2*k; c-=smoothstep(.02,.0,length((uv-vec2(h21(vec2(floor(T*10.),8.)),h21(vec2(floor(T*10.),9.))))*vec2(R,1.))-.006)*.5*k; c*=(1.-dot(q,q)*1.25*k)*(1.-.12*k*h21(vec2(floor(T*14.),1.)));`],
  pixel: ['Pixels', 'Retro', `float n=mix(200.,26.,k); vec2 g=vec2(n*R,n); c=s((floor(uv*g)+.5)/g); c=mix(c,floor(c*7.+.5)/7.,k*.6);`],
  arcade: ['Arcade', 'Retro', `float n=mix(220.,90.,k); vec2 g=vec2(n*R,n),f=fract(uv*g)-.5; c=s((floor(uv*g)+.5)/g); c=floor(c*5.+.5)/5.; c*=1.-smoothstep(.32,.5,max(abs(f.x),abs(f.y)))*.55*k;`],
  comic: ['Comic book', 'Look', `float e=edge(uv); vec3 p=floor(c*5.+.5)/5.; float l=lum(c); vec2 g=mat2(.866,.5,-.5,.866)*uv*vec2(R,1.)*110.; p*=mix(1.,.8,step(length(fract(g)-.5),(1.-l)*.6)*step(l,.62)); p=mix(vec3(lum(p)),p,1.5); c=mix(c,p*(1.-smoothstep(.14,.34,e)),k);`],
  neon: ['Neon edges', 'Look', `float e=smoothstep(.06,.5,edge(uv)); vec3 h=.5+.5*cos(6.283*(uv.x*.6+uv.y*.4+T*.15+vec3(0.,.33,.67))); c=mix(c,c*.1+h*e*1.5,k);`],
  sketch: ['Pencil', 'Look', `float e=edge(uv),l=lum(c),h=step(.5,fract((uv.x*R+uv.y)*90.))*step(l,.42)+step(.5,fract((uv.x*R-uv.y)*90.))*step(l,.22); vec3 p=vec3(.96,.94,.9)-smoothstep(.05,.4,e)*.85-h*.22-(1.-l)*.12; p+=(ns(uv*400.)-.5)*.08; c=mix(c,p,k);`],
  night: ['Night vision', 'Look', `float l=lum(c)*1.7+.05; l+=(h21(uv*500.+fract(T*5.)*40.)-.5)*.3; l*=1.-.14*step(.5,fract(uv.y*200.)); float d=length(q*vec2(R,1.)); c=mix(c,vec3(.16,1.,.32)*l*smoothstep(.62,.4,d),k);`],
  thermal: ['Heat camera', 'Look', `float l=lum(c); vec3 h=l<.25?mix(vec3(.02,0.,.2),vec3(.35,0.,.6),l*4.):l<.5?mix(vec3(.35,0.,.6),vec3(.93,.15,.3),l*4.-1.):l<.75?mix(vec3(.93,.15,.3),vec3(1.,.65,.05),l*4.-2.):mix(vec3(1.,.65,.05),vec3(1.,1.,.8),l*4.-3.); c=mix(c,h,k);`],
  duo: ['Two tone', 'Look', `float l=smoothstep(.05,.92,lum(c)); c=mix(c,mix(vec3(.16,.05,.36),vec3(1.,.78,.42),l),k);`],
  invert: ['Negative', 'Look', `c=mix(c,1.-c,k);`],
  disco: ['Colour cycle', 'Look', `float g=T*2.6; vec3 a=vec3(.57735); vec3 r=c*cos(g)+cross(a,c)*sin(g)+a*dot(a,c)*(1.-cos(g)); c=mix(c,r,k);`],
  glow: ['Dream glow', 'Look', `vec3 b=soft(uv,.045*k+.006); c=mix(c,1.-(1.-c)*(1.-b*b*1.15),k);`],
  tilt: ['Tiny world', 'Look', `float d=smoothstep(.08,.42,abs(q.y+.04)); vec3 b=soft(uv,.03*k*d+.0001); c=mix(vec3(lum(b)),b,1.+.35*k);`],
  spot: ['Spotlight', 'Look', `vec2 p=vec2(sin(T*.9)*.16,cos(T*.7)*.08); float d=length((q-p)*vec2(R,1.)); c*=mix(1.,smoothstep(.5,.2,d)*1.15+.06,k);`],
  bars: ['Cinema bars', 'Look', `c*=step(abs(q.y),.5-.13*k);`],
  mirror: ['Mirror', 'Split', `c=mix(c,s(vec2(.5-abs(q.x),uv.y)),step(.01,k));`],
  flipm: ['Lake mirror', 'Split', `c=uv.y<.5?s(vec2(uv.x+sin(uv.y*70.+T*4.)*.006*k,1.-uv.y))*(1.-.3*k):c;`],
  quad: ['Four up', 'Split', `c=s(fract(uv*2.)); vec2 g=floor(uv*2.); float n=mod(g.x+g.y*2.+floor(T*2.),4.); c=mix(c,c*(n<1.?vec3(1.25,.8,.8):n<2.?vec3(.8,1.15,.9):n<3.?vec3(.8,.9,1.3):vec3(1.2,1.1,.7)),k*.7);`],
  tri: ['Three strips', 'Split', `float n=floor(uv.y*3.); c=s(vec2(uv.x+(n-1.)*.03*k*sin(T*2.),fract(uv.y*3.)/3.+.3333)); c*=smoothstep(0.,.012,.5-abs(fract(uv.y*3.)-.5));`],
  kaleido: ['Kaleidoscope', 'Split', `vec2 r=q*vec2(R,1.); float a=atan(r.y,r.x)+T*.25,n=6.2831853/8.; a=abs(mod(a,n)-n*.5); c=mix(c,s(.5+length(r)*vec2(cos(a),sin(a))/vec2(R,1.)*1.1),step(.01,k));`],
  fisheye: ['Fisheye', 'Split', `vec2 r=q*vec2(R,1.); float d=length(r)/.72; c=s(.5+q*mix(1.,.42+.58*d*d,k)); c*=1.-smoothstep(.9,1.35,d)*k;`],
  wave: ['Underwater', 'Split', `vec2 u=uv+vec2(sin(uv.y*13.+T*2.6),cos(uv.x*11.+T*2.1))*.013*k; c=s(u)*mix(vec3(1.),vec3(.72,1.,1.14),k); float r=pow(ns(vec2(uv.x*7.+uv.y*3.+T*.3,T*.35)),3.)*uv.y; c+=r*.35*k;`],
  rain: ['Rain', 'Weather', `for(int i=0;i<3;i++){ float z=1.+float(i)*.7; vec2 u=vec2(uv.x*R+uv.y*.1,uv.y)*vec2(36.*z,3.2*z); u.y+=T*(9.+2.*z)+h21(vec2(floor(u.x),z))*9.; float n=h21(floor(u)); c+=step(.8,n)*smoothstep(.12,0.,abs(fract(u.x)-.5))*smoothstep(0.,.6,fract(u.y))*.2*k/z*2.; } c=mix(c,c*vec3(.82,.92,1.06),k);`],
  snowy: ['Snow', 'Weather', `for(int i=0;i<4;i++){ float z=4.+float(i)*3.5; vec2 u=vec2(uv.x*R+sin(T*.6+float(i)*2.+uv.y*3.)*.05,uv.y+T*(.32-.05*float(i)))*z,g=floor(u); float n=h21(g+float(i)*7.); vec2 p=vec2(h21(g+3.),h21(g+5.))*.6+.2; c+=step(.45,n)*smoothstep(.13,.02,length(fract(u)-p))*k*.85; }`],
  sparkle: ['Sparkles', 'Weather', `for(int i=0;i<3;i++){ vec2 u=vec2(uv.x*R,uv.y)*(5.+float(i)*3.),g=floor(u); float n=h21(g+float(i)*11.),w=pow(max(0.,sin(T*(1.6+n*2.5)+n*40.)),6.); vec2 p=fract(u)-vec2(.3+.4*h21(g+1.),.3+.4*h21(g+2.)); float st=max(smoothstep(.022,0.,abs(p.x))*smoothstep(.24,0.,abs(p.y)),smoothstep(.022,0.,abs(p.y))*smoothstep(.24,0.,abs(p.x)))+smoothstep(.06,0.,length(p)); c+=step(.5,n)*st*w*vec3(1.,.93,.72)*k; }`],
  embers: ['Embers', 'Weather', `for(int i=0;i<4;i++){ float z=5.+float(i)*3.; vec2 u=vec2(uv.x*R+sin(uv.y*6.+T+float(i))*.05,uv.y-T*(.18+.05*float(i)))*z,g=floor(u); float n=h21(g+float(i)*5.); vec2 p=vec2(h21(g+3.),h21(g+5.))*.7+.15; c+=step(.6,n)*smoothstep(.085,0.,length(fract(u)-p))*vec3(1.,.45,.12)*k*(.6+.4*sin(T*9.+n*50.)); } c+=vec3(.5,.16,.02)*pow(1.-uv.y,3.)*.55*k*(.85+.15*ns(vec2(T*6.,1.)));`],
  hearts: ['Floating hearts', 'Weather', `for(int i=0;i<3;i++){ float z=3.6+float(i)*2.; vec2 u=vec2(uv.x*R+sin(T*.9+float(i)*2.+uv.y*4.)*.04,uv.y-T*(.17+.05*float(i)))*z,g=floor(u); float n=h21(g+float(i)*13.); vec2 p=(fract(u)-vec2(.3+.4*h21(g+1.),.3+.4*h21(g+2.)))/(.13+.08*n); p.x=abs(p.x); p.y+=.1; float d=p.y+p.x>1.?length(p-vec2(.25,.75))-.3535:max(length(p-vec2(0.,1.))-0.,0.)<0.?0.:sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)),dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y); c=mix(c,mix(vec3(1.,.3,.45),vec3(1.,.62,.7),n),step(.5,n)*smoothstep(.06,-.02,d)*k*.9); }`],
};
const vfxSrc = b => HEAD + `uniform sampler2D tex; uniform float T,k,R,op,B; uniform vec2 px; uniform vec4 M,Mc;
${SHAPE_FN}vec3 s(vec2 u){ return texture(tex,abs(mod(u-1.,2.)-1.)).rgb; }
float edge(vec2 u){ vec2 w=px*1.3; float a=lum(s(u+vec2(-w.x,w.y))),b=lum(s(u+vec2(w.x,w.y))),d=lum(s(u-vec2(w.x,w.y))),e=lum(s(u+vec2(w.x,-w.y))),l=lum(s(u-vec2(w.x,0.))),r=lum(s(u+vec2(w.x,0.))),t=lum(s(u+vec2(0.,w.y))),m=lum(s(u-vec2(0.,w.y))); return length(vec2(b+2.*r+e-a-2.*l-d,a+2.*t+b-d-2.*m-e)); }
vec3 soft(vec2 u,float r){ vec3 a=vec3(0.); for(int i=0;i<40;i++){ float f=float(i),g=f*2.39996; a+=s(u+vec2(cos(g)/R,sin(g))*r*sqrt((f+.5)/40.)); } return a/40.; }
void main(){ vec2 q=uv-.5; vec3 c=s(uv); ${b} float mk=op; if(M.x>0.){ vec2 z=(uv-.5-Mc.xy)*vec2(R,1.); float e2=smoothstep(M.z*.5+.002,-M.z*.5-.002,shape(z)); mk*=M.w>0.?1.-e2:e2; } o=vec4(clamp(c,0.,1.)*mk,mk); }`;
const VFX_CATS = ['Motion', 'Retro', 'Look', 'Split', 'Weather'];

Object.assign(LOOKS, {
  'Pop': { vib: .7, contrast: .22, sat: .12, sharpen: .25 }, 'Crisp game': { vib: .35, contrast: .28, sharpen: .6, highlights: -.1, shadows: .1 }, 'Soft skin': { exposure: .1, contrast: -.12, temp: .1, highlights: .1, fade: .08, blur: 0 }, 'Milk tea': { temp: .28, sat: -.2, fade: .3, exposure: .1, contrast: -.05 }, 'Tasty': { temp: .22, sat: .28, vib: .3, contrast: .12, sharpen: .3 }, 'Deep sea': { temp: -.45, tint: -.1, sat: .08, contrast: .2, shadows: -.1 },
  'Blockbuster': { temp: .1, tint: -.06, contrast: .42, sat: -.12, vignette: .35, shadows: -.15, sharpen: .2 }, 'Purple rain': { tint: .5, temp: -.22, contrast: .16, vib: .2 }, 'Matcha': { tint: -.42, temp: .14, sat: -.24, fade: .24 }, 'Disposable': { exposure: .14, contrast: .3, temp: .16, grain: .35, vignette: .35, sat: .12 }, 'Winter': { temp: -.3, exposure: .16, sat: -.3, highlights: .15 }, 'Noir': { sat: -1, contrast: .7, vignette: .55, grain: .2, exposure: -.05 }, 'Rose': { tint: .3, temp: .2, fade: .2, exposure: .06, sat: -.06 }, 'Acid': { hue: .28, vib: .6, contrast: .25 },
});
const LOOK_CATS = { All: null, Everyday: ['Clean', 'Pop', 'Soft skin', 'Tasty', 'Postcard', 'Candy', 'Crisp game'], Film: ['Faded print', 'Disposable', 'Blockbuster', 'Teal hour', 'Tape rip', 'Milk tea', 'Rose'], Outdoors: ['Late sun', 'Forest', 'Matcha', 'Winter', 'Deep sea'], Dark: ['Night shift', 'Noir', 'Newsprint', 'Silver', 'Purple rain', 'Acid'] };

Object.assign(TRANS, {
  flash: ['White flash', `float k=pow(sin(p*3.14159),3.); vec4 a=p<.5?ta(uv):tb(uv); o=vec4(mix(a.rgb,vec3(1.),k),max(a.a,k));`],
  pullout: ['Pull back', `vec4 s=vec4(0.); float b=sin(p*3.14159)*.24; vec2 q=uv-.5; for(int i=0;i<16;i++){ float k=float(i)/15.*b; s+=p<.5?ta(.5+q*(1.+p*1.2+k)):tb(.5+q*(1.-(1.-p)*.7+k)); } o=s/16.;`],
  pushr: ['Push right', `float x=uv.x-e; o=x>0.?ta(vec2(x,uv.y)):tb(vec2(x+1.,uv.y));`],
  clock: ['Clock wipe', `vec2 q=(uv-.5)*vec2(R,1.); float a=(atan(-q.x,-q.y)+3.14159265)/6.2831853; o=mix(ta(uv),tb(uv),smoothstep(0.,.012,p*1.02-a));`],
  heart: ['Heart', `vec2 q=(uv-.5)*vec2(R,1.); q.y+=.06*e; q/=max(.001,e*2.1); q.x=abs(q.x); float d=length(q-vec2(.24,.22))-.34; float b=max((q.x*.8+abs(q.y)*.6)-.42,q.y-.2); o=min(d,b)<0.||e>.985?tb(uv):ta(uv);`],
  doors: ['Doors', `float d=abs(uv.x-.5); o=d<e*.5?tb(uv)*(1.-.35*(1.-e)):ta(vec2(uv.x<.5?uv.x+e*.5:uv.x-e*.5,uv.y)); o.a=1.;`],
  pixels: ['Pixel melt', `float n=mix(260.,9.,sin(p*3.14159)); vec2 g=vec2(n*R,n),u=(floor(uv*g)+.5)/g; o=mix(ta(u),tb(u),smoothstep(.4,.6,p));`],
  cube: ['Cube turn', `float x=uv.x+e; if(x<1.){ float k=(1.-x)/(1.-e+1e-4),z=mix(1.,.72,e*k); vec2 u=vec2(x,(uv.y-.5)/z+.5); o=u.y<0.||u.y>1.?vec4(0.,0.,0.,1.):ta(u)*(1.-.4*e); } else { float k=(x-1.)/(e+1e-4),z=mix(1.,.72,(1.-e)*k); vec2 u=vec2(x-1.,(uv.y-.5)/z+.5); o=u.y<0.||u.y>1.?vec4(0.,0.,0.,1.):tb(u)*(1.-.4*(1.-e)); } o.a=1.;`],
  shakecut: ['Shake cut', `float k=sin(p*3.14159); vec2 d=vec2(ns(vec2(p*38.,1.))-.5,ns(vec2(p*38.,9.))-.5)*.2*k; vec4 s=vec4(0.); for(int i=0;i<8;i++){ vec2 u=uv+d*(.6+.1*float(i)); s+=p<.5?ta(u):tb(u); } o=s/8.;`],
  roll: ['Film roll', `float y=uv.y+e*3.; float n=floor(y),f=fract(y); vec4 s=vec4(0.); float b=sin(p*3.14159)*.12; for(int i=0;i<10;i++){ float yy=y+(float(i)/9.-.5)*b; s+=yy>=2.5?tb(vec2(uv.x,fract(yy))):ta(vec2(uv.x,fract(yy))); } o=s/10.;`],
  swirl: ['Swirl', `vec2 q=(uv-.5)*vec2(R,1.); float d=length(q),g=sin(p*3.14159)*7.*max(0.,.75-d); q=mat2(cos(g),sin(g),-sin(g),cos(g))*q; vec2 u=.5+q/vec2(R,1.); o=mix(ta(u),tb(u),smoothstep(.35,.65,p));`],
  split2: ['Split apart', `float d=uv.y-.5; float t=e*.5; o=abs(d)<t?tb(uv):ta(vec2(uv.x,uv.y-sign(d)*t));`],
});
Object.assign(MOVES, {
  slideup: ['Slide up', k => ({ dy: (1 - k) * 1.05 })], slidedown: ['Slide down', k => ({ dy: -(1 - k) * 1.05 })], slidel: ['Slide in', k => ({ dx: -(1 - k) * 1.05 })], swing: ['Swing', (k, r) => ({ rot: 34 * Math.cos(r * 11) * (1 - r) ** 2, op: Math.min(1, r * 6) })], stamp: ['Stamp', (k, r) => ({ s: r < .45 ? 3 - 2.1 * (r / .45) : .9 + .1 * EASES.back(Math.min(1, (r - .45) / .55)), op: Math.min(1, r * 3), rot: r < .45 ? (1 - r / .45) * -14 : 0 })], rush: ['Rush in', k => ({ s: 2.6 - 1.6 * k, blur: (1 - k) * .7, op: k })], tumble: ['Tumble', k => ({ rot: (1 - k) * 180, dy: -(1 - k) * .4, op: k })],
});
Object.assign(LOOPS, {
  wiggle: ['Wiggle', t => ({ rot: 5 * Math.sign(Math.sin(t * 12)) })], heartbeat: ['Heartbeat', t => { const x = t * 1.4 % 1; return { s: 1 + .14 * Math.exp(-((x - .1) ** 2) * 300) + .09 * Math.exp(-((x - .3) ** 2) * 300) }; }], turn: ['Keep turning', t => ({ rot: t * 90 % 360 })], hop: ['Hop', t => ({ dy: -.035 * Math.abs(Math.sin(t * 5)) })], blinkl: ['Blink', t => ({ op: t * 1.4 % 1 < .6 ? 1 : .08 })], swim: ['Swim', t => ({ dx: .02 * Math.sin(t * 1.6), dy: .012 * Math.sin(t * 2.9), rot: 3 * Math.sin(t * 2.1) })],
});

/** Put an effect on its own track over whatever is at the playhead. */
function addFx(id) { const bpm = musicClip() && media.get(musicClip().media)?.bpm; return place({ type: 'adjust', fx: id, dur: Math.max(.5, Math.min(3, (projDur() - S.t) || 3)), p: {}, ...(bpm ? { bpm } : {}) }); }
/** A filter goes on the selected clip, or on a filter layer when nothing is selected. */
const LOOK_KEYS = () => [...new Set(Object.values(LOOKS).flatMap(Object.keys))];
function setLook(c, n, amt = 1) { for (const k of LOOK_KEYS()) { setP(c, k, +(DEF[k] + ((LOOKS[n][k] ?? DEF[k]) - DEF[k]) * amt).toFixed(4)); if (c.kf) delete c.kf[k]; } if (n === 'None') delete c.look; else c.look = { n, amt }; }
function applyLook(n, all) {
  const sel = all ? S.p.clips.filter(c => ['video', 'image', 'scene'].includes(c.type)) : selected().filter(isVisual);
  if (sel.length) { sel.forEach(c => setLook(c, n)); commit(); return; } if (n === 'None') return; const c = { type: 'adjust', dur: Math.max(1, projDur() - S.t || 4), p: {} }; setLook(c, n); place(c);
}
/** One tap: read the picture and set light, contrast and colour from it. */
function autoAdjust(cs = selected().filter(isVisual)) {
  if (!cs.length) return toast('Select a clip first.'); const keep = {}; for (const c of cs) { keep[c.id] = clone(c.p || {}); setLook(c, 'None'); } draw(); requestAnimationFrame(() => requestAnimationFrame(() => {
    const cv = document.createElement('canvas'); cv.width = 96; cv.height = 54; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage($('#view'), 0, 0, 96, 54); const d = g.getImageData(0, 0, 96, 54).data, L = [], a = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { L.push((d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722) / 255); for (let k = 0; k < 3; k++) a[k] += d[i + k]; } L.sort((x, y) => x - y); const at = f => L[Math.floor(f * (L.length - 1))], md = at(.5), lo = at(.03), hi = at(.97), tot = a[0] + a[1] + a[2] || 1, cast = (a[2] - a[0]) / tot;
    for (const c of cs) { setP(c, 'exposure', +clamp((.46 - md) * .7, -.35, .4).toFixed(3)); setP(c, 'contrast', +clamp((.86 - (hi - lo)) * .7, -.05, .45).toFixed(3)); setP(c, 'temp', +clamp(cast * .8, -.25, .25).toFixed(3)); setP(c, 'vib', .22); setP(c, 'sharpen', .22); if (lo < .04) setP(c, 'shadows', .14); if (hi > .97) setP(c, 'highlights', -.16); } commit(); toast('Light and colour set', ['Undo', undo]);
  }));
}

/* Entreprise Gatti : rendu du mur en brique foraine (WebGL2, repli WebGL1 puis canvas 2D).
   Moteur commun repris du prototype motion « Lumière rasante » (motion/src/engine.js),
   chargé uniquement sur l'accueil (hero) et sur la page Chantiers (avant/après). */
/* Gatti, rendu procédural de mur en brique foraine (moteur commun aux prototypes).
   Principe : la matière (albédo + hauteur 16 bits + occlusion + brillance) est calculée
   UNE fois sur le GPU dans deux textures ; chaque image ne fait ensuite qu'un passage
   d'éclairage (normale dérivée de la hauteur, ombre portée par marche de rayon courte,
   diffus + ciel + spéculaire léger, tone mapping filmique). */
const GW = (() => {
  'use strict';

  const VS2 = `#version 300 es
in vec2 aP; out vec2 vUv;
void main(){ vUv = aP*.5+.5; gl_Position = vec4(aP,0.,1.); }`;
  const VS1 = `attribute vec2 aP; varying vec2 vUv;
void main(){ vUv = aP*.5+.5; gl_Position = vec4(aP,0.,1.); }`;
  const H2 = `#version 300 es
precision highp float;
#define TEX texture
#define TEXLOD textureLod
#define VARY in
out vec4 fragOut_;
#define OUT fragOut_
`;
  const H1 = `#extension GL_EXT_shader_texture_lod : enable
precision highp float;
#define TEX texture2D
#ifdef GL_EXT_shader_texture_lod
#define TEXLOD texture2DLodEXT
#else
#define TEXLOD(s,u,l) texture2D(s,u)
#endif
#define VARY varying
#define OUT gl_FragColor
`;

  /* ---------------- Bruits ---------------- */
  const NOISE = `
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float gn(vec2 p){
  vec2 i=floor(p), f=fract(p); vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  float a0=hash12(i)*6.2831853, a1=hash12(i+vec2(1,0))*6.2831853, a2=hash12(i+vec2(0,1))*6.2831853, a3=hash12(i+vec2(1,1))*6.2831853;
  float a=dot(vec2(cos(a0),sin(a0)),f), b=dot(vec2(cos(a1),sin(a1)),f-vec2(1,0));
  float c=dot(vec2(cos(a2),sin(a2)),f-vec2(0,1)), d=dot(vec2(cos(a3),sin(a3)),f-vec2(1,1));
  return mix(mix(a,b,u.x),mix(c,d,u.x),u.y)*1.45;
}
uniform float uPx; /* pixels par cm : limite la bande des octaves */
float bw(float fr){ return 1.-smoothstep(.22,.5,fr/uPx); }
float fbm(vec2 p, float f0, int n){
  float s=0., a=.5, w=0., fr=f0;
  for(int i=0;i<7;i++){ if(i>=n) break; float k=bw(fr); s+=a*k*gn(p*fr+float(i)*17.31); w+=a; fr*=2.03; a*=.5; }
  return s/w;
}
vec3 wor(vec2 p){
  vec2 i=floor(p), f=fract(p); float d1=8., d2=8.; vec2 id=i;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g=vec2(float(x),float(y)); vec2 o=hash22(i+g); vec2 r=g+o-f; float d=dot(r,r);
    if(d<d1){ d2=d1; d1=d; id=i+g; } else if(d<d2) d2=d;
  }
  return vec3(sqrt(d1),sqrt(d2),hash12(id));
}
float sdBox(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
`;

  /* ---------------- Scène : mur de clôture lauragais ----------------
     Unités : cm. x vers la droite, y vers le haut (0 = sol), z vers l'observateur.
     Brique foraine vue en parement : 42 x 5 cm, joints de chaux de ~2 cm en creux. */
  const SCENE = `
uniform vec4 uRegion;   /* x0,y0,x1,y1 en cm */
uniform vec2 uRes;
uniform float uMode;
uniform float uWallH;   /* hauteur de la maçonnerie (haut du dernier rang) */
uniform vec2 uWallX;    /* extrémités du mur en x */
uniform float uGround;  /* 1 = bande de sol visible sous le mur */
uniform float uSeed;
uniform vec4 uFiss;    /* état « avant » : x>0.5 = joints ciment + briques salies + fissure ; y = x de la fissure en haut, z = haut, w = bas (cm) */
const float CP = 7.0;   /* pas des rangs */
const float LB = 44.0;  /* pas des briques (42 + joint) */
const float PT = 19.0;  /* pas des tuiles canal */

struct Br { float sd; vec2 c; vec2 hs; vec2 id; };

float vj(float k, float row){ return 1.55 + hash12(vec2(k,row)+vec2(3.3,uSeed))*.9; }   /* largeur du joint vertical */
float bx(float k, float row){ return k*LB + (hash12(vec2(k,row)+vec2(.37,uSeed))-.5)*3.2; }

Br brick(vec2 p, float row){
  Br b;
  float rs = hash12(vec2(row,7.1+uSeed));
  float shift = mod(row,2.)*21. + (rs-.5)*7.;
  float xs = p.x - uWallX.x + shift;
  float k = floor(xs/LB);
  float b0 = bx(k,row), b1 = bx(k+1.,row);
  if(xs<b0){ k-=1.; b1=b0; b0=bx(k,row); } else if(xs>=b1){ k+=1.; b0=b1; b1=bx(k+1.,row); }
  float xl = b0 + vj(k,row)*.5, xr = b1 - vj(k+1.,row)*.5;
  xl = max(xl, shift + .9); /* about du mur à gauche */
  float yb = row*CP + 1.0 + (hash12(vec2(k,row)+5.1)-.5)*.45;
  float yt = yb + 4.85 + (hash12(vec2(k,row)+9.7)-.5)*.7;
  vec2 lo = vec2(xl - shift + uWallX.x, yb), hi = vec2(xr - shift + uWallX.x, yt);
  lo.x = max(lo.x, uWallX.x + .9); hi.x = min(hi.x, uWallX.y - .9);
  b.c = (lo+hi)*.5; b.hs = max((hi-lo)*.5, vec2(.01));
  b.id = vec2(k,row);
  /* arêtes irrégulières de brique moulée main + épaufrures */
  float r = .5;
  float sd = sdBox(p-b.c, b.hs-r) - r;
  vec2 q = p + b.id*13.1;
  sd += gn(q*.45)*.16 + gn(q*1.6)*.02;
  float chip = smoothstep(.45,.9, gn(q*.28+3.7)) * smoothstep(-1.6,-.1, sd);
  sd += chip*1.0;
  b.sd = sd;
  return b;
}

/* Résultat de la scène */
float S_h; vec3 S_a; float S_ao; float S_sp; float S_m;

void lime(vec2 p, float depth){
  /* chaux grasse au sable de Garonne : granulats colorés, fines porosités */
  vec3 w = wor(p*3.2);
  vec3 base = vec3(.745,.705,.640);
  float g = smoothstep(.42,.12,w.x);
  vec3 grain = mix(vec3(.74,.62,.46), vec3(.62,.60,.56), step(.5,w.z));
  grain = mix(grain, vec3(.93,.91,.86), step(.82,w.z));
  float tone = fbm(p,.6,5);
  S_a = base*(1.+tone*.10);
  S_a = mix(S_a, S_a*vec3(1.03,.98,.92), smoothstep(-.3,.5,fbm(p+9.,.08,3)));
  S_a = mix(S_a, grain, g*.45*bw(3.2));
  float pore = smoothstep(.12,.03, wor(p*6.5+11.).x)*bw(6.5);
  S_a *= 1.-pore*.25;
  S_a *= 1. + (hash12(floor(p*uPx*.9)+7.) - .5)*.12;
  S_h = depth + g*.09*bw(3.2) - pore*.08 + fbm(p,1.2,5)*.07;
  S_sp = .05;
}

void shadeBrick(vec2 p, Br b, float jh, vec3 ja, float jao){
  if(b.sd < .35){
    float d = max(-b.sd, 0.);
    vec2 lp = p - b.c;
    float h1 = hash12(b.id+vec2(uSeed,1.7)), h2 = hash12(b.id+2.9), h3 = hash12(b.id+4.4), h4 = hash12(b.id+8.8);
    /* arête émoussée */
    float R = .9 + .5*h2 + gn(p*.7)*.25;
    float e = -R*.38*pow(1.-smoothstep(0.,R*1.6,d), 2.) - max(b.sd,0.)*4.;
    float fade = smoothstep(.0,.8,d); /* le grain de surface s'éteint sur l'arête */
    /* face : léger dévers, gauchissement, peau sablée, trous de cuisson */
    float h = e + lp.x*(h3-.5)*.010 + lp.y*(h4-.5)*.05 + (h1-.5)*.25;
    h += gn(p*.18+b.id)*.10 + fbm(p,1.4,6)*.055*fade;
    vec3 wp = wor(p*1.35 + b.id*7.);
    float pit = smoothstep(.13,.0,wp.x)*step(.80,wp.z)*bw(1.35);
    h -= pit*.07;
    /* épaufrures et érosion de surface (briques anciennes) */
    float spall = smoothstep(.50,.68, gn(p*.11+b.id*3.1)) * step(.45,h2);
    h -= spall*(.28 + fbm(p,.9,5)*.10);
    h += smoothstep(.2,.8,fbm(p+b.id,.06,3))*.10;
    /* teintes foraine : rose saumon, rose orangé, rouge cuit, pâle sous-cuite, rare surcuite */
    float t = h1;
    vec3 c = mix(vec3(.74,.50,.41), vec3(.66,.42,.34), smoothstep(.0,1.,t));
    c = mix(c, vec3(.77,.57,.47), step(.86,t)*.6);
    c = mix(c, vec3(.56,.35,.29), step(t,.07)*.6);
    /* flammé de cuisson vers une extrémité, nuages internes */
    float fl = smoothstep(-1.,1., lp.x/b.hs.x*(h3>.5?1.:-1.) + gn(p*.09+b.id)*.9);
    c *= 1. - fl*.08*h2;
    c *= 1. + fbm(p+b.id*3.,.12,4)*.16;
    c = mix(vec3(dot(c,vec3(.3,.5,.2))), c, .9) * vec3(.97,.93,.93);
    c = mix(c, c*vec3(1.05,.93,.88), smoothstep(.1,.6,gn(p*.07+b.id*.3))*.5);
    /* grains de chamotte et taches de fer */
    vec3 wg = wor(p*4.2+b.id);
    c *= 1. - smoothstep(.2,.05,wg.x)*step(.75,wg.z)*.07*bw(4.2);
    c = mix(c, vec3(.86,.77,.66), smoothstep(.17,.05,wg.x)*step(.94,wg.z)*.15*bw(4.2));
    c *= 1. - pit*.06;
    float sand = (hash12(floor(p*uPx*.9)+b.id) - .5);
    c *= 1. + sand*.06 + fbm(p,2.,4)*.07;
    c = mix(c, c*vec3(.93,.86,.83), spall*.6);
    /* voile de chaux (efflorescence) près des joints et bavures de beurrage */
    float smear = smoothstep(.9,0.,d) * smoothstep(.15,.6, fbm(p+b.id,.5,4)+.15);
    c = mix(c, uFiss.x > .5 ? vec3(.62,.61,.58) : vec3(.83,.79,.72), smear*.55);
    float eff = smoothstep(.35,.85, gn(p*.11+b.id*1.7)) * smoothstep(3.,0.,d)*.22;
    c = mix(c, vec3(.88,.84,.78), eff);
    /* le mortier recouvre l'arête là où il est plus haut */
    /* contour régulier : mélange piloté par la distance lisse, pas par le bruit */
    float w = smoothstep(.10,-.10, b.sd);
    float kk = .18;
    float hh = max(h, jh) + kk*.25*pow(max(kk-abs(h-jh),0.)/kk, 2.);
    S_h = mix(jh, hh, w);
    S_a = mix(ja, c, w); S_ao = mix(jao, .82 + .18*smoothstep(0.,.9,d), w); S_sp = mix(.05, .10 + fbm(p,.8,3)*.05, w);
  } else { S_h = jh; S_a = ja; S_ao = jao; }
}

void wall(vec2 p0){
  vec2 p = p0 + vec2(0., gn(vec2(p0.x*.008, 2.))*.9 + gn(vec2(p0.x*.03, 5.))*.25);
  float row = floor(p.y/CP);
  Br b = brick(p,row);
  Br bu = brick(p,row+1.); Br bd = brick(p,row-1.);
  float sdm = min(b.sd, min(bu.sd, bd.sd));  /* distance à la brique la plus proche */

  /* ---- joint de chaux en creux, légèrement concave (fer à joint) ---- */
  float jd = max(sdm,0.);
  lime(p, -.42 - .14*smoothstep(0.,1.1,jd) + fbm(p+40.,.05,3)*.30 + fbm(p+90.,.4,3)*.06);
  if(uFiss.x > .5){
    /* joint au ciment gris (#9A968F), beurré presque à fleur, avec bavures */
    /* même relief que la chaux (les briques se raccordent à la séparation), seule la matière change */
    S_a = vec3(.604,.588,.561) * (1. + fbm(p+3.,.5,4)*.06) * (1. + (hash12(floor(p*uPx*.9)+5.)-.5)*.05);
    S_sp = .03;
  }
  float jh = S_h; vec3 ja = S_a;
  ja *= .93 + .07*smoothstep(0.,.8,jd);
  float jao = .62 + .38*smoothstep(0.,1.,jd);

  shadeBrick(p, b, jh, ja, jao);

  if(uFiss.x > .5){
    /* briques salies : voile de ciment et crasse, bavures sur les arêtes */
    float sale = smoothstep(-.2,.6, fbm(p*.7+b.id,.06,4)+.1);
    S_a = mix(S_a, S_a*vec3(.78,.77,.76), .3 + .35*sale);
    /* fissure en escalier, tracée exactement dans les joints : à chaque rang elle descend
       dans le joint vertical le plus proche de sa course, puis longe le joint de lit
       jusqu'au joint vertical du rang inférieur (la course dérive lentement vers la droite : zigzag d’un joint vertical à l’autre) */
    float yr = smoothstep(uFiss.w, uFiss.w + 2., p.y) * smoothstep(uFiss.z, uFiss.z - 2., p.y);
    float rowc = floor(p.y/CP), rTop = floor(uFiss.z/CP);
    /* on suit la fissure rang par rang depuis le haut : à chaque rang elle rejoint
       le joint vertical le plus proche de celui du rang du dessus (palier d'une demi-brique au plus) */
    float xc = uFiss.y, xj1 = uFiss.y, xj2 = uFiss.y;
    for(int i = 0; i < 14; i++){
      float r = rTop - float(i);
      Br jb = brick(vec2(xc + 1., r*CP + 3.5), r);
      float xj = (xc + 1.) < jb.c.x ? jb.c.x - jb.hs.x - .85 : jb.c.x + jb.hs.x + .85;
      if(r == rowc) xj1 = xj;
      if(r == rowc - 1.){ xj2 = xj; break; }
      xc = xj;
    }
    float ylit = rowc*CP + .2;
    float dv = abs(p.x - xj1) + max(0., max(ylit - p.y, p.y - (ylit + CP)));
    float dh = abs(p.y - ylit) + max(0., max(min(xj1,xj2) - p.x, p.x - max(xj1,xj2)));
    float dc = min(dv, dh) + gn(p*1.4)*.10;
    float ouv = .55 + .45*smoothstep(-.3, .4, gn(vec2(p.x*.12 + p.y*.3, 11.)));   /* ouverture variable */
    float cr = smoothstep(.17 + .06*ouv, .03, dc) * yr * ouv;
    S_a = mix(S_a, vec3(.18,.15,.13), cr*.85);
    S_h -= cr*.25;
  }

  /* ---- vieillissement : coulures sous chaperon, crasse de pied de mur ---- */
  float fromTop = uWallH - p.y;
  float xc = mod(p.x - uWallX.x + 4., PT) - PT*.5 + gn(vec2(p.y*.05, floor((p.x - uWallX.x + 4.)/PT)))*2.;
  float idc = hash12(vec2(floor((p.x - uWallX.x + 4.)/PT), 3.));
  float len = 18. + idc*55.;
  float streak = exp(-xc*xc/(6.+idc*10.)) * smoothstep(len, 0., fromTop) * step(0.,fromTop) * (.35 + .65*idc);
  streak *= .6 + .4*fbm(vec2(p.x*.6, p.y*.05),1.,3);
  S_a *= 1. - streak*.16;
  S_a = mix(S_a, S_a*vec3(.9,.92,.95), streak*.5);
  float g = smoothstep(26., 2., p.y + fbm(vec2(p.x*.6,p.y), .05, 4)*14.);
  S_a *= 1. - g*.20 - g*(1.-step(.5, S_sp*4.))*.0;
  S_a = mix(S_a, S_a*vec3(.80,.78,.72), g*step(S_sp,.06)*.6);
  S_a = mix(S_a, vec3(dot(S_a,vec3(.33)))*vec3(.96,.98,.93), g*.35);
  S_ao *= .6 + .4*smoothstep(0.,4.,p.y);
  /* remontée capillaire : bande humide irrégulière, liseré de sel au bord */
  float wl = 13. + fbm(vec2(p.x*.5, 1.), .04, 4)*9.;
  float damp = smoothstep(wl, wl - 5., p.y);
  S_a = mix(S_a, S_a*vec3(.80,.79,.78), damp*.7);
  S_a = mix(S_a, vec3(.86,.84,.80), exp(-pow((p.y - wl)/.9, 2.))*.18);
  /* éclaboussures de terre au pied */
  vec3 sp = wor(p*vec2(.9,1.4)+31.);
  S_a *= 1. - smoothstep(.15,.05,sp.x)*step(.55,sp.z)*smoothstep(12.,1.,p.y)*.35*bw(1.4);
  /* patine générale */
  S_a *= 1. - smoothstep(-.2,.6, fbm(p*.5,.02,3))*.07;
}

vec3 tuile(vec2 q, float j){
  /* terre cuite vieillie : marbrures, noircissements, plages saumon */
  vec3 a = j<.4 ? mix(vec3(.74,.49,.40), vec3(.68,.44,.35), j/.4)
         : j<.75 ? mix(vec3(.73,.52,.40), vec3(.66,.46,.35), (j-.4)/.35)
         : mix(vec3(.56,.34,.27), vec3(.47,.30,.25), (j-.75)/.25);
  a *= 1. + fbm(q,.18,5)*.22;
  a = mix(a, vec3(.36,.25,.21), smoothstep(.05,.6,fbm(q+5.,.09,4))*.45);
  a = mix(a, vec3(.80,.60,.49), smoothstep(.25,.7,fbm(q+11.,.14,4))*.35);
  return a;
}
float lichen(vec2 q){
  float f = fbm(q,.35,5);
  return smoothstep(.28,.42,f) * smoothstep(.1,.5,fbm(q+21.,.07,3)+.25);
}
void chaperon(vec2 p){
  /* couronnement : un rang de briques foraines posées de chant (5 x 14 cm vus de face),
     débord de 2 cm, joints de chaux, glacis de chaux au-dessus */
  float y0 = uWallH;
  float yb = y0 + 1.2, yt = yb + 11.;
  float xo = uWallX.x - 2.;
  if(p.x < xo - .5){ S_m = 0.; S_h = -4.; S_a = vec3(0.); return; }
  float pitch = 6.7;
  float k = floor((p.x - xo)/pitch);
  float c0 = xo + k*pitch;
  float jw0 = .8 + hash12(vec2(k,31.))*.5, jw1 = .8 + hash12(vec2(k+1.,31.))*.5;
  vec2 lo = vec2(c0 + jw0*.5, yb + (hash12(vec2(k,32.))-.5)*.3);
  vec2 hi = vec2(c0 + pitch - jw1*.5, yt + (hash12(vec2(k,33.))-.5)*.5);
  lo.x = max(lo.x, xo + .3);
  Br b; b.c = (lo+hi)*.5; b.hs = (hi-lo)*.5; b.id = vec2(k, 101.);
  vec2 q = p + b.id*13.1;
  b.sd = sdBox(p-b.c, b.hs-.4) - .4 + gn(q*.45)*.10 + gn(q*1.6)*.02;
  float jd = max(b.sd,0.);
  lime(p+50., -.42 - .14*smoothstep(0.,.8,jd) + fbm(p+40.,.05,3)*.2);
  float jh = S_h; vec3 ja = S_a*.95; float jao = .62 + .38*smoothstep(0.,.8,jd);
  /* teinte : on réutilise exactement le rendu des briques du mur (repère tourné) */
  shadeBrick(p, b, jh, ja, jao);
  S_h += 2.0;                                       /* débord */
  if(p.y < yb){ lime(p+60., 1.6); S_a *= .9; S_ao = .7; }
  /* glacis de chaux : pente qui fuit vers l'arrière, bord irrégulier */
  float yg = yt - .2 + gn(vec2(p.x*.15, 3.))*.25;
  float gt = yg + 3.2 + gn(vec2(p.x*.06, 5.))*.5;
  if(p.y > yg){
    float v = clamp((p.y - yg)/(gt - yg), 0., 1.);
    lime(p+90., 2.25 - v*2.6 + fbm(p,.2,4)*.15);
    S_a *= .88 - v*.04;
    S_a = mix(S_a, S_a*vec3(.80,.80,.78), smoothstep(.1,.7,fbm(p,.07,3)+.2)*.5);
    S_ao = .9; S_sp = .05;
    if(p.y > gt + .3) S_h = min(S_h, -1.);
    S_m = clamp((gt - p.y)*uPx + .5, 0., 1.);
  }
  S_m *= clamp((p.x - xo)*uPx + .5, 0., 1.);
}

void groundF(vec2 p){
  /* terre argileuse tassée et gravier fin (fBm, sans cellules), herbe sèche au pied */
  float f1 = fbm(p*vec2(1.,2.), .5, 6), f2 = fbm(p*vec2(1.,2.)+17., 1.6, 4);
  vec3 soil = mix(vec3(.45,.37,.29), vec3(.56,.48,.38), smoothstep(-.4,.4,f1));
  soil *= 1. + (hash12(floor(p*uPx*.9)+3.)-.5)*.10;
  float grav = smoothstep(.25,.55,f2);
  vec3 gc = mix(vec3(.66,.62,.55), vec3(.58,.53,.47), smoothstep(-.3,.3,fbm(p+40.,2.,3)));
  S_a = mix(soil, gc, grav*.55);
  S_h = -.35 - p.y*.9 + (grav*.18 + f1*.15 + f2*.06)*smoothstep(0.,-2.,p.y);
  S_ao = (.8 + .2*grav) * (.5 + .5*smoothstep(-.2,-4.,p.y)); S_sp = .03; S_m = .5;
}
float grassH(float x){
  float n = gn(vec2(x*2.7, 4.)), c = smoothstep(.15,.75, gn(vec2(x*.08, 9.)));
  return c * smoothstep(.2,.9,n) * (2.0 + 2.5*hash12(vec2(floor(x*3.),2.)));
}
void grass(vec2 p, float gh){
  float t = clamp(p.y/gh, 0., 1.);
  S_a = mix(vec3(.52,.47,.34), vec3(.74,.67,.48), t) * (1. + (hash12(vec2(floor(p.x*uPx),1.))-.5)*.2);
  S_h = .3 + t*.3; S_ao = .85 + .15*t; S_sp = .03; S_m = 1.;
}

void scene(vec2 p){
  S_m = 1.; S_ao = 1.; S_sp = .05;
  float yg = gn(vec2(p.x*.12, 3.))*.35 - .2;
  if(uGround > .5 && p.y < yg){ groundF(p); return; }
  if(p.x < uWallX.x - 3. || p.x > uWallX.y + 3.){ S_m = 0.; S_h = -4.; S_a = vec3(0.); return; }
  if(p.y < uWallH){
    if(p.x < uWallX.x - 1. || p.x > uWallX.y + 1.){ S_m = 0.; S_h = -4.; S_a = vec3(0.); return; }
    wall(p);
    S_m = clamp((p.x - uWallX.x)*uPx + .5, 0., 1.) * clamp((uWallX.y - p.x)*uPx + .5, 0., 1.);
  } else chaperon(p);
}
`;

  const BAKE_FS = NOISE + SCENE + `
VARY vec2 vUv;
void main(){
  vec2 p = mix(uRegion.xy, uRegion.zw, gl_FragCoord.xy/uRes);
  scene(p);
  if(uMode < .5){
    OUT = vec4(clamp(S_a,0.,1.), S_m);
  } else if(uMode > 1.5){
    float hs = clamp((S_h+1.5)/11.5, 0., 1.);
    OUT = vec4(hs, hs, hs, 1.);
  } else {
    float hn = clamp((S_h+4.)/20., 0., 1.);
    float hi = floor(hn*255.)/255.;
    float lo = fract(hn*255.);
    OUT = vec4(hi, lo, clamp(S_ao,0.,1.), clamp(S_sp*4.,0.,1.));
  }
}`;

  /* ---------------- Éclairage ---------------- */
  const LIGHT_FS = `
uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uC;
uniform vec2 uTexel;      /* 1/taille de la texture */
uniform float uCmPx;      /* cm par texel */
uniform vec3 uL;          /* direction vers le soleil */
uniform vec3 uSun; uniform vec3 uSky; uniform vec3 uBounce;
uniform float uExpo;
uniform vec4 uOcc;        /* ombre d'un obstacle hors champ : normale (xy), décalage, flou */
uniform float uFlat;      /* 0 = éclairage complet, 1 = albédo à plat (P2) */
uniform vec3 uBg; uniform float uBgA; uniform vec3 uBgTop;
uniform float uSat;
uniform vec4 uGF;   /* fondu du sol : hauteur (uv), x du bout de mur (uv), largeur (uv) */
VARY vec2 vUv;
float H(vec2 uv){ vec4 b = TEX(uB,uv); return (b.r + b.g/255.)*20. - 4.; }
float hash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec2 uv = vUv;
  vec4 A = TEX(uA,uv);
  vec4 B = TEX(uB,uv);
  float h0 = (B.r + B.g/255.)*20. - 4.;
  vec2 tx = uTexel;
  float h00=H(uv-tx), h10=H(uv+vec2(0.,-tx.y)), h20=H(uv+vec2(tx.x,-tx.y));
  float h01=H(uv-vec2(tx.x,0.)), h21=H(uv+vec2(tx.x,0.));
  float h02=H(uv+vec2(-tx.x,tx.y)), h12=H(uv+vec2(0.,tx.y)), h22=H(uv+tx);
  float gx = (h20+2.*h21+h22)-(h00+2.*h01+h02), gy = (h02+2.*h12+h22)-(h00+2.*h10+h20);
  vec3 n = normalize(vec3(-gx/(8.*uCmPx), -gy/(8.*uCmPx), 1.));
  /* occlusion fine : hauteur locale vs voisinage */
  float r = 2.5;
  float hm = (H(uv+vec2(r*tx.x,0.))+H(uv-vec2(r*tx.x,0.))+H(uv+vec2(0.,r*tx.y))+H(uv-vec2(0.,r*tx.y)))*.25;
  float cav = clamp(1. + (h0-hm)*.9, .55, 1.08);
  vec3 L = normalize(uL);
  /* ombre portée : marche de rayon dans la carte de hauteur */
  vec2 d2 = normalize(L.xy + 1e-5);
  float tanE = L.z/max(length(L.xy),1e-4);
  float sh = 1.;
  float hz = TEX(uC,uv).r*11.5 - 1.5;
  for(int i=1;i<=16;i++){
    float t = .10*pow(float(i),1.62);
    vec2 o = uv + d2*(t/uCmPx)*tx;
    float hs = TEX(uC,o).r*11.5 - 1.5;
    float rz = hz + t*tanE + .03;
    sh = min(sh, clamp(3.2*(rz-hs)/t + .5, 0., 1.));
  }
  sh = sh*sh*(3.-2.*sh);
  /* obstacle hors champ (bord d'avant-toit) */
  vec2 sp = gl_FragCoord.xy;
  float occ = smoothstep(-uOcc.w, uOcc.w, dot(sp, uOcc.xy) - uOcc.z);
  float ndl = max(dot(n,L),0.);
  vec3 alb = pow(A.rgb, vec3(2.2));
  float ao = B.b*cav;
  vec3 sun = uSun * ndl * sh * occ;
  vec3 amb = uSky*(.55 + .45*n.y)*ao + uBounce*(.5 - .5*n.y)*ao;
  vec3 Hh = normalize(L + vec3(0.,0.,1.));
  float spec = B.a*.25*pow(max(dot(n,Hh),0.),18.)*sh*occ;
  vec3 col = alb*(sun + amb) + spec*uSun*.35;
  vec3 flatc = alb*(uSky*1.7 + uSun*.18);
  col = mix(col, flatc, uFlat);
  col = aces(col*uExpo);
  float lum = dot(col, vec3(.2126,.7152,.0722));
  col = mix(vec3(lum), col, uSat);
  col = pow(col, vec3(1./2.2));
  col += (hash(sp)-.5)/255.;
  /* fond (ciel / papier) */
  float fy = clamp(vUv.y,0.,1.);
  vec3 bg = mix(uBg, uBgTop, smoothstep(.55,1.,fy));
  float isG = 1. - step(.015, abs(A.a-.5));
  float m = A.a;
  if(isG > .5) m = 1.;
  if(uGF.x > 0.){ float gf = smoothstep(0., uGF.x, vUv.y) * smoothstep(uGF.y - uGF.z, uGF.y + uGF.z*.2, vUv.x); m *= mix(1., gf, isG); }
  float oa = mix(uBgA, 1., m);
  OUT = vec4(mix(bg*uBgA, col, m), oa);
}`;

  const COMP_FS = `
uniform sampler2D uS0; uniform sampler2D uS1; uniform sampler2D uS2; uniform sampler2D uL0; uniform sampler2D uL1; uniform sampler2D uL2;
uniform float uK; uniform vec4 uOcc;
VARY vec2 vUv;
void main(){
  float occ = smoothstep(-uOcc.w, uOcc.w, dot(gl_FragCoord.xy, uOcc.xy) - uOcc.z);
  float a = clamp(uK*2.,0.,1.), b = clamp(uK*2.-1.,0.,1.);
  vec4 sh = uK < .5 ? mix(TEX(uS0,vUv), TEX(uS1,vUv), a) : mix(TEX(uS1,vUv), TEX(uS2,vUv), b);
  vec4 li = uK < .5 ? mix(TEX(uL0,vUv), TEX(uL1,vUv), a) : mix(TEX(uL1,vUv), TEX(uL2,vUv), b);
  OUT = mix(sh, li, occ);
}`;
  function hdr(v2) { return v2 ? H2 : H1; }

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(log);
    }
    return s;
  }
  function program(ctx, fs) {
    const { gl, v2 } = ctx;
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, v2 ? VS2 : VS1));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, hdr(v2) + fs));
    gl.bindAttribLocation(p, 0, 'aP');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }

  function init(canvas) {
    const opt = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' };
    let gl = canvas.getContext('webgl2', opt), v2 = !!gl;
    if (!gl) { gl = canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt); if (gl) gl.getExtension('EXT_shader_texture_lod'); }
    if (!gl) return null;
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!hp || hp.precision < 16) return null;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ctx = { gl, v2, canvas };
    try {
      ctx.bake = program(ctx, BAKE_FS);
      ctx.light = program(ctx, LIGHT_FS);
      ctx.comp = program(ctx, COMP_FS);
    } catch (e) { console.warn('GW shader', e); return null; }
    return ctx;
  }

  function tex(gl, w, h, mip) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function fbo(gl, t) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return f;
  }

  /* Cuisson de la matière : scène -> 2 textures (w x h texels pour la région en cm) */
  function bake(ctx, w, h, region, scene) {
    const { gl } = ctx;
    const A = tex(gl, w, h), B = tex(gl, w, h);
    gl.bindTexture(gl.TEXTURE_2D, B);   /* hauteur codée sur 2 octets : pas d'interpolation */
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const { p, u } = ctx.bake;
    gl.useProgram(p);
    gl.disable(gl.BLEND);
    gl.uniform4f(u.uRegion, region[0], region[1], region[2], region[3]);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform1f(u.uPx, w / (region[2] - region[0]));
    gl.uniform1f(u.uWallH, scene.wallH);
    gl.uniform2f(u.uWallX, scene.x0, scene.x1);
    gl.uniform1f(u.uGround, scene.ground ? 1 : 0);
    gl.uniform1f(u.uSeed, scene.seed || 0);
    if (u.uFiss) gl.uniform4fv(u.uFiss, scene.fiss || [0, 0, 0, 0]);
    gl.viewport(0, 0, w, h);
    const fa = fbo(gl, A);
    gl.uniform1f(u.uMode, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const fb = fbo(gl, B);
    gl.uniform1f(u.uMode, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const C = tex(gl, w, h);
    const fc = fbo(gl, C);
    gl.uniform1f(u.uMode, 2); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fa); gl.deleteFramebuffer(fb); gl.deleteFramebuffer(fc);
    return { A, B, C, w, h, cmPx: (region[2] - region[0]) / w, region };
  }

  /* Passage d'éclairage, vers l'écran (target null) ou une texture */
  function light(ctx, mat, P, target) {
    const { gl } = ctx;
    const { p, u } = ctx.light;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mat.A);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mat.B);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, mat.C);
    gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uC, 2);
    gl.uniform2f(u.uTexel, 1 / mat.w, 1 / mat.h);
    gl.uniform1f(u.uCmPx, mat.cmPx);
    gl.uniform3fv(u.uL, P.L);
    gl.uniform3fv(u.uSun, P.sun);
    gl.uniform3fv(u.uSky, P.sky);
    gl.uniform3fv(u.uBounce, P.bounce || [0.1, 0.08, 0.06]);
    gl.uniform1f(u.uExpo, P.expo || 1);
    gl.uniform4fv(u.uOcc, P.occ || [0, 1, -1e5, 1]);
    gl.uniform1f(u.uFlat, P.flat || 0);
    gl.uniform3fv(u.uBg, P.bg || [0, 0, 0]);
    gl.uniform3fv(u.uBgTop, P.bgTop || P.bg || [0, 0, 0]);
    gl.uniform1f(u.uBgA, P.bgA == null ? 0 : P.bgA);
    gl.uniform1f(u.uSat, P.sat == null ? 1 : P.sat);
    gl.uniform4fv(u.uGF, P.gf || [0, 0, 0, 0]);
    let f = null;
    if (target) { f = fbo(gl, target.t); gl.viewport(0, 0, target.w, target.h); }
    else gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (f) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); }
  }

  const ease = {
    io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,      /* cubique entrée-sortie */
    out: t => 1 - Math.pow(1 - t, 3),
    sine: t => -(Math.cos(Math.PI * t) - 1) / 2,
    expoOut: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
  };
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const seg = (t, a, b) => clamp01((t - a) / (b - a));
  const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
  const srgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

  /* Mesure du temps par image (exposée pour les tests) */
  function meter() {
    const m = { frames: [], last: 0 };
    m.tick = now => { if (m.last) m.frames.push(now - m.last); m.last = now; };
    m.stats = () => { const f = m.frames; if (!f.length) return null; const s = f.reduce((a, b) => a + b, 0); return { n: f.length, avg: s / f.length, worst: Math.max(...f) }; };
    return m;
  }

  /* Composition par image : 4 textures précalculées, 4 lectures par pixel */
  function comp(ctx, T, k, occ) {
    const { gl } = ctx; const { p, u } = ctx.comp;
    gl.useProgram(p);
    ['uS0', 'uS1', 'uS2', 'uL0', 'uL1', 'uL2'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, T[i]); gl.uniform1i(u[n], i); });
    gl.uniform1f(u.uK, k); gl.uniform4fv(u.uOcc, occ);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { init, bake, light, comp, tex, fbo, program, hdr, NOISE, ease, seg, mix, clamp01, srgb, meter };
})();

/* Repli sans WebGL : image fixe en canvas 2D (teinte par brique, joints en creux, lumière rasante simulée). */
function gwFallback2D(canvas, region, scene, opts) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width, H = canvas.height;
  const sx = W / (region[2] - region[0]), sy = H / (region[3] - region[1]);
  const X = x => (x - region[0]) * sx, Y = y => H - (y - region[1]) * sy;
  let s = 1234567;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  ctx.clearRect(0, 0, W, H);
  const x0 = Math.max(scene.x0, region[0] - 50), x1 = Math.min(scene.x1, region[2] + 50);
  const ciment = opts && opts.ciment;
  ctx.fillStyle = ciment ? '#9A968F' : '#c9bfae';
  ctx.fillRect(X(x0), Y(scene.wallH + 1.9), X(x1) - X(x0), Y(0) - Y(scene.wallH + 1.9));
  const pal = ['#c48068', '#bd735a', '#ad664f', '#d29b80', '#a95d48', '#cf8c6d'];
  for (let r = 0; r * 7 < scene.wallH - 3; r++) {
    let x = x0 - (r % 2 ? 21 : 0);
    while (x < x1) {
      const l = 42 + (rnd() - .5) * 3, a = Math.max(x, x0) + .9, b = Math.min(x + l, x1) - .9;
      if (b > a) {
        ctx.fillStyle = pal[(rnd() * pal.length) | 0];
        ctx.fillRect(X(a), Y(r * 7 + 5.9), X(b) - X(a), Y(r * 7 + 1) - Y(r * 7 + 5.9));
        ctx.fillStyle = 'rgba(40,20,10,.28)';
        ctx.fillRect(X(a), Y(r * 7 + 1) - Math.max(1, sy * .5), X(b) - X(a), Math.max(1, sy * .5));
      }
      x += l + 2;
    }
  }
  /* couronnement : briques posées de chant (5 x 14 cm vues de face) */
  for (let x = x0 - 2; x < x1; x += 6.7) {
    ctx.fillStyle = pal[(rnd() * pal.length) | 0];
    ctx.fillRect(X(x + .5), Y(scene.wallH + 12.2), X(x + 6.2) - X(x + .5), Y(scene.wallH + 1.2) - Y(scene.wallH + 12.2));
  }
  if (ciment) {   /* briques salies et fissure en escalier dans les joints */
    ctx.fillStyle = 'rgba(90,88,84,.22)'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(30,25,22,.8)'; ctx.lineWidth = Math.max(1, sx * .4); ctx.beginPath();
    let cx = region[0] + (region[2] - region[0]) * .95;
    ctx.moveTo(X(cx), Y(region[3]));
    for (let r = Math.floor(region[3] / 7); r * 7 > region[1]; r--) { cx -= 9.1; ctx.lineTo(X(cx + 4), Y(r * 7)); ctx.lineTo(X(cx), Y(r * 7)); }
    ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(255,230,190,.10)'); g.addColorStop(1, 'rgba(40,25,20,.18)');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
}


/* ==========================================================================
   Pilotes du moteur (chargés seulement sur l'accueil et la page Chantiers)
   ========================================================================== */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { ease, seg, mix } = GW;
  const deg = Math.PI / 180;
  window.__gw = { done: false };

  /* Lumière pour s = 0 (aube) ou 1 (fin de journée), soleil présent ou non */
  function lumiere(s, sunOn, gfade) {
    const rake = mix(6.5, 26, s) * deg, dir = mix(18, 47, s) * deg;
    const sunI = mix(1.7, 2.7, s) * (sunOn ? 1 : 0);
    return {
      L: [-Math.cos(rake) * Math.cos(dir), Math.cos(rake) * Math.sin(dir), Math.sin(rake)],
      sun: mix([1.0, .70, .47], [1.0, .84, .66], s).map(v => v * sunI),
      sky: mix([.34, .38, .46], [.40, .41, .44], s).map(v => v * (sunOn ? 1 : 1.9)),
      bounce: mix([.05, .05, .06], [.12, .09, .07], s),
      expo: mix(1.0, .86, s), sat: sunOn ? mix(.82, 1, s) : mix(.78, .9, s),
      bg: [.945, .922, .886], bgA: 1, gf: gfade || [0, 0, 0, 0],
    };
  }
  const taille = (canvas, box) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = box.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    canvas.width = w; canvas.height = h;
    return [w, h];
  };
  const repli = (canvas, region, scene, opts) => {
    const c2 = document.createElement('canvas');
    c2.width = canvas.width; c2.height = canvas.height;
    c2.className = canvas.className;
    ['role', 'aria-label'].forEach(a => canvas.hasAttribute(a) && c2.setAttribute(a, canvas.getAttribute(a)));
    canvas.replaceWith(c2);
    gwFallback2D(c2, region, scene, opts);
    return c2;
  };

  /* ---------- Hero : « lumière rasante » ----------
     Le mur est d'abord dans l'ombre bleutée du matin ; la lumière rasante descend
     en diagonale et révèle le relief des joints. 5,2 s, une fois, puis image fixe. */
  const canvasHero = document.getElementById('mur');
  if (canvasHero) {
    let canvas = canvasHero;
    const box = canvas.parentElement;
    const T = 5.2;
    const scene = { wallH: 70, x0: 0, x1: 5000, ground: true, seed: 3 };
    let ctx = null, mat = null, tex4 = null, t0 = 0, raf = 0, pret = false;

    const region = (w, h) => {
      const ch = 95, cw = ch * w / h;                      /* 95 cm de haut à l'image */
      const x0 = -Math.min(10, cw * .06);
      return [x0, -7, x0 + cw, ch - 7];
    };
    /* limite d'ombre de l'obstacle hors champ */
    const occ = (t, W, H) => {
      const sw = ease.io(seg(t, .55, 4.1)), n = [-.62, .78], diag = Math.hypot(W, H);
      return [n[0], n[1], mix(n[1] * H + diag * .12, n[0] * W + diag * .17, sw), diag * .07];
    };
    const dessiner = t => { const gl = ctx.gl; GW.comp(ctx, tex4, ease.io(seg(t, .35, 4.6)), occ(t, gl.drawingBufferWidth, gl.drawingBufferHeight)); };
    const construire = () => {
      const [w, h] = taille(canvas, box), reg = region(w, h);
      if (!ctx) ctx = GW.init(canvas);
      if (!ctx) { canvas = repli(canvas, reg, scene); window.__gw.done = true; return false; }
      const gl = ctx.gl;
      if (mat) [mat.A, mat.B, mat.C].forEach(t => gl.deleteTexture(t));
      if (tex4) tex4.forEach(t => gl.deleteTexture(t));
      mat = GW.bake(ctx, w, h, reg, scene);
      const cw = reg[2] - reg[0], ch = reg[3] - reg[1];
      const gfade = [1.2 / ch, (scene.x0 - reg[0]) / cw, 6 / cw, 0];
      tex4 = [[0, false], [.5, false], [1, false], [0, true], [.5, true], [1, true]].map(([s, on]) => {
        const t = GW.tex(gl, w, h);
        GW.light(ctx, mat, lumiere(s, on, gfade), { t, w, h });
        return t;
      });
      return true;
    };
    const image = now => {
      const t = (now - t0) / 1000;
      dessiner(Math.min(t, T));
      if (t < T) raf = requestAnimationFrame(image); else window.__gw.done = true;   /* la boucle s'arrête */
    };
    if (construire()) {
      pret = true;
      dessiner(reduce ? T : 0);
      if (reduce) window.__gw.done = true;
    }
    const jouer = () => { if (!pret || reduce) return; requestAnimationFrame(n => { t0 = n; raf = requestAnimationFrame(image); }); };
    let rt = 0;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => { if (!ctx) return; cancelAnimationFrame(raf); construire(); dessiner(T); window.__gw.done = true; }, 200);
    });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); });
    canvas.addEventListener('webglcontextrestored', () => { ctx = null; mat = null; tex4 = null; construire(); dessiner(T); });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); jouer(); } }, { threshold: .25 });
      io.observe(box);
    } else jouer();
  }

  /* ---------- Avant / après (page Chantiers) ----------
     Le même pan de mur rendu deux fois par le moteur : avant = joints au ciment gris,
     briques salies, fissure en escalier ; après = joints à la chaux. Lumière fixe de fin
     de journée. La séparation se fait glisser ; un seul balayage doux au premier affichage. */
  document.querySelectorAll('[data-avap]').forEach(fig => {
    const cadre = fig.querySelector('.avap__cadre'), range = fig.querySelector('.avap__range');
    const toiles = { avant: fig.querySelector('.avap__avant'), apres: fig.querySelector('.avap__apres') };
    const FIN = 58;
    const poser = v => {
      cadre.style.setProperty('--p', v + '%');
      range.value = Math.round(v);
      range.setAttribute('aria-valuetext', `${Math.round(v)} % des joints refaits à la chaux`);
    };
    let balayage = 0;
    range.addEventListener('input', () => { cancelAnimationFrame(balayage); balayage = -1; poser(+range.value); });

    const scene = { wallH: 400, x0: -2000, x1: 5000, ground: false, seed: 5 };
    const region = (w, h) => { const ch = 56, cw = ch * w / h; return [20, 40, 20 + cw, 40 + ch]; };
    const contextes = [];
    const rendre = () => {
      Object.entries(toiles).forEach(([cote, cv]) => {
        if (!cv.isConnected) return;
        const [w, h] = taille(cv, cadre), reg = region(w, h);
        const cw = reg[2] - reg[0];
        /* fissure : part du haut au tiers droit et descend d'une demi-brique par rang */
        const sc = Object.assign({}, scene, { fiss: cote === 'avant' ? [1, reg[0] + cw * .7, reg[3] - 1, reg[1] + 2] : [0, 0, 0, 0] });
        let ctx = contextes[cote];
        if (ctx === undefined) ctx = contextes[cote] = GW.init(cv);
        if (!ctx) { toiles[cote] = repli(cv, reg, sc, { ciment: cote === 'avant' }); return; }
        const mat = GW.bake(ctx, w, h, reg, sc);
        GW.light(ctx, mat, Object.assign(lumiere(1, true), { bgA: 0 }), null);
        [mat.A, mat.B, mat.C].forEach(t => ctx.gl.deleteTexture(t));
      });
    };
    rendre();
    let rt = 0;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(rendre, 200); });

    if (reduce) { poser(FIN); return; }
    poser(0);
    /* Un seul balayage doux (cubique entrée-sortie, 1,6 s) quand la figure est visible */
    const io = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      io.disconnect();
      if (balayage === -1) return;                         /* l'utilisateur a déjà fait glisser */
      const D = 1600; let t0 = 0;
      const pas = now => {
        if (!t0) t0 = now;
        const k = Math.min(1, (now - t0) / D);
        poser(FIN * ease.io(k));
        if (k < 1) balayage = requestAnimationFrame(pas);
      };
      balayage = requestAnimationFrame(pas);
    }, { threshold: .5 });
    io.observe(cadre);
  });
})();

// Couches WebGL ajoutees a MapLibre : sol en blocs et ombres, batiments et arbres en cubes, monuments, vehicule.
import { MX0, MY0, UNITE, versLocal } from './geo.js';
import { Batisseur, PAS } from './batir.js';
import { C, rvb } from './palette.js';

// ---- Matrices 4 x 4, en double precision
const fois = (a, b) => { const o = new Float64Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3]; return o; };
function inverse(m) { const a = Array.from({ length: 4 }, (_, i) => [m[i], m[4 + i], m[8 + i], m[12 + i], +(i === 0), +(i === 1), +(i === 2), +(i === 3)]); for (let i = 0; i < 4; i++) { let p = i; for (let k = i + 1; k < 4; k++) if (Math.abs(a[k][i]) > Math.abs(a[p][i])) p = k; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i] || 1e-30; for (let j = 0; j < 8; j++) a[i][j] /= d; for (let k = 0; k < 4; k++) if (k !== i) { const f = a[k][i]; if (f) for (let j = 0; j < 8; j++) a[k][j] -= f * a[i][j]; } } const o = new Float64Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = a[i][4 + j]; return o; }
const locale = (x, y, z = 0, e = 1) => new Float64Array([UNITE * e, 0, 0, 0, 0, -UNITE * e, 0, 0, 0, 0, UNITE * e, 0, MX0 + x * UNITE, MY0 - y * UNITE, z * UNITE, 1]);

const SOLEIL = (() => { const az = (232 * Math.PI) / 180, el = (47 * Math.PI) / 180; return [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)]; })(); // vers le soleil : sud-ouest
const OMBRE = [-SOLEIL[0] / SOLEIL[2], -SOLEIL[1] / SOLEIL[2]];
const COMMUN = `#version 300 es
precision highp float; precision highp int;
uniform vec3 u_soleil; uniform vec4 u_brume; uniform vec2 u_loin; uniform float u_nuit;
const vec3 LUNE=vec3(.352,.336,.318);
float bruit(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13+p.y*3.7); }
`;
const VS_BLOC = COMMUN + `
layout(location=0) in vec3 a_c; layout(location=1) in vec2 a_pos; layout(location=2) in vec2 a_zh; layout(location=3) in vec2 a_demi; layout(location=4) in vec2 a_rot; layout(location=5) in vec4 a_coul; layout(location=6) in vec4 a_haut; layout(location=7) in vec4 a_plus;
uniform mat4 u_m; uniform vec3 u_cam; uniform float u_h, u_coupe, u_arbre, u_rue; uniform vec2 u_ombre; uniform int u_passe;
out vec3 v_c; out vec3 v_t; out vec2 v_q; flat out vec2 v_dim; out float v_d; flat out ivec4 v_f; flat out vec2 v_n; flat out float v_g; flat out float v_ch;
void main(){
  vec2 r=a_rot/32767.; float z0=a_zh.x*.01, z1=z0+a_zh.y*.01; vec2 d=a_demi*.01;
  if(u_arbre>.5){ float k=mix(1.,u_rue,a_plus.z); z0*=k; z1*=k; d*=k; } float lim=mix(400.,u_arbre>.5?0.:2.6,u_coupe*a_plus.x); z0=min(z0,lim)*u_h; z1=min(z1,lim)*u_h;
  vec2 vue=u_passe==1?u_soleil.xy:u_cam.xy-a_pos; vec2 l=vec2(dot(vue,r),dot(vue,vec2(-r.y,r.x))); vec2 s=vec2(l.x>0.?1.:-1.,l.y>0.?1.:-1.);
  vec3 p; vec2 n=vec2(0.); int f=int(a_c.z+.5); v_dim=vec2(0.);
  if(f==0){ p=vec3((a_c.xy*2.-1.)*d,z1); v_q=(a_c.xy*2.)*d; v_dim=2.*d; }
  else if(f==1){ p=vec3(s.x*d.x,(a_c.x*2.-1.)*d.y,mix(z0,z1,a_c.y)); n=vec2(s.x,0.); v_q=vec2(a_c.x*2.*d.y,p.z); v_dim=vec2(2.*d.y,z1); }
  else { p=vec3((a_c.x*2.-1.)*d.x,s.y*d.y,mix(z0,z1,a_c.y)); n=vec2(0.,s.y); v_q=vec2(a_c.x*2.*d.x,p.z); v_dim=vec2(2.*d.x,z1); }
  vec3 w=vec3(a_pos+vec2(p.x*r.x-p.y*r.y,p.x*r.y+p.y*r.x),p.z); v_n=vec2(n.x*r.x-n.y*r.y,n.x*r.y+n.y*r.x);
  v_c=a_coul.rgb; v_t=a_haut.rgb; v_f=ivec4(int(a_coul.a*255.+.5),f,0,0); v_g=a_haut.a*255.; v_ch=a_plus.y; v_d=length(w-u_cam);
  if(u_passe==1){ w.xy+=u_ombre*w.z; w.z=0.; }
  gl_Position=u_m*vec4(w,1.); if((z1-z0<.004&&f!=0)||(u_arbre>.5&&u_coupe*a_plus.x>.5)) gl_Position=vec4(2.,2.,2.,1.);
}`;
const FS_BLOC = COMMUN + `
in vec3 v_c; in vec3 v_t; in vec2 v_q; flat in vec2 v_dim; in float v_d; flat in ivec4 v_f; flat in vec2 v_n; flat in float v_g; flat in float v_ch; uniform int u_passe; out vec4 o;
void main(){
  if(u_passe==1){ o=vec4(1.,0.,0.,1.); return; }
  int m=v_f.x, f=v_f.y; bool cote=f!=0; vec3 c=(!cote||(m==6&&f==2)||m==5)?v_t:v_c; vec2 q=v_q, w=fwidth(q); float px=max(w.x,w.y);
  if(m==7&&cote) c=v_c;
  float t=m==7?.8:1.; vec2 b=floor(q/t+.001); float net=1.-smoothstep(.22,.75,px/t);
  c*=1.+(bruit(b+vec2(v_g*1.7+float(f)*13.,v_g*.9))-.5)*(m==7?.13:m==5||m==6?.085:.045)*net;
  vec2 j=min(fract(q/t),1.-fract(q/t))*t/max(w,vec2(1e-4)); float joint=(1.-smoothstep(.3,1.3,min(j.x,j.y)))*(1.-smoothstep(.04,.2,px)); c*=1.-joint*(m==7?.05:.035);
  if(cote){
    float h=v_dim.y, L=v_dim.x, vit=1.-smoothstep(.28,.85,px), N=max(1.,floor(L+.5)), u=q.x/L*N, col=floor(u), fu=fract(u); float moy=0.; vec3 verre=vec3(.60,.595,.575); float allume=u_nuit>.5&&bruit(vec2(col+v_g*3.1+float(f)*31.,floor(q.y/2.9)*7.+v_g))<.36?1.:0.; vec3 lueur=vec3(1.,.80,.50)*2.45;
    if(m==1&&N>=3.&&h>2.65){ float e=floor(q.y/2.9), z=q.y-e*2.9; bool ok=mod(col,3.)==1.&&col<N-1.&&q.y<h-.35; bool ha=z>.95&&z<2.25; moy=.14;
      vec3 k=c; if(ok&&ha) k=allume>.5?lueur:mix(verre,vec3(.78,.78,.76),step(1.6,z)*.55)*(abs(fu-.5)<.05?1.25:1.); else if(ok&&z>.78&&z<=.95) k=min(c*1.05,vec3(1.)); else { float dg=mod(col,3.)==0.&&col+1.<N-1.?1.-fu:mod(col,3.)==2.&&col>0.&&col-1.<N-1.?fu:9.; if(dg<.36&&ha&&q.y<h-.35&&col<N) k=mix(c,mod(v_g,3.)<1.?vec3(.70,.69,.64):mod(v_g,3.)<2.?vec3(.62,.64,.62):vec3(.78,.71,.60),.75); }
      c=mix(mix(c,verre,moy),k,vit); }
    else if((m==2||m==4)&&N>=3.&&h>2.65){ float e=floor(q.y/2.9), z=q.y-e*2.9; float pas=m==4?3.:2.; bool ok=(m==4?mod(col,3.)!=2.:mod(col,2.)==1.)&&col<N-1.&&q.y<h-.3; moy=m==4?.24:.2; vec3 k=c;
      if(ok&&z>.7&&z<2.35) k=allume>.5?lueur:mix(verre,vec3(.80,.80,.78),step(1.55,z)*.5)*(abs(fu-.5)<.05?1.2:1.); else if(z<.16&&e>0.) k=c*.93; else if(m==2&&mod(v_g,2.)<1.&&z>.16&&z<.72&&e>0.&&mod(col,4.)<2.) k=mix(c,vec3(.72,.70,.66),.6);
      c=mix(mix(c,verre,moy),k,vit); }
    else if(m==3&&N>=4.&&h>3.4){ bool ok=mod(col,4.)!=0.&&q.y>h-1.9&&q.y<h-.8; c=mix(mix(c,verre,.1),ok?mix(verre,vec3(.8),.25):c,vit); }
    float lit=clamp(dot(v_n,normalize(u_soleil.xy)),0.,1.); c*=mix(vec3(.815,.812,.825),vec3(1.,.992,.968),lit);
    if(m<10&&m!=7){ c*=mix(.83,1.,smoothstep(0.,1.7,q.y)); if(m<5||m==9) c*=mix(.9,1.,smoothstep(0.,.55,h-q.y)); }
  }
  if(u_nuit>.5) c=m==10?vec3(1.,.86,.60):m==11?c:c*LUNE;
  if(v_ch>.5){ bool to=!cote||m==5; c=mix(c,to?vec3(.13,.35,.87)*(cote?.80:1.):vec3(.20,.42,.90),to?.88:.10); }
  float a=smoothstep(u_loin.x,u_loin.y,v_d); o=vec4(mix(c,u_brume.rgb,a*u_brume.a),1.);
}`;
const VS_PIED = COMMUN + `
layout(location=0) in vec3 a_c; layout(location=1) in vec2 a_pos; layout(location=2) in vec2 a_zh; layout(location=3) in vec2 a_demi; layout(location=4) in vec2 a_rot; layout(location=5) in vec4 a_coul; uniform mat4 u_m; uniform float u_marge, u_lampe; out vec2 v_p; flat out vec2 v_h;
void main(){ vec2 r=a_rot/32767., d=a_demi*.01; int m=int(a_coul.a*255.+.5); vec2 p=(a_c.xy*2.-1.)*(d+u_marge); v_p=p; v_h=d; gl_Position=u_m*vec4(a_pos+vec2(p.x*r.x-p.y*r.y,p.x*r.y+p.y*r.x),0.,1.); if(u_lampe>.5?m!=10:(a_zh.x>.5||a_c.z>.5||(m==0&&a_zh.y<100.))) gl_Position=vec4(2.,2.,2.,1.); }`;
const FS_PIED = COMMUN + `in vec2 v_p; flat in vec2 v_h; uniform float u_marge, u_lampe; out vec4 o; void main(){ float d=length(max(abs(v_p)-v_h,0.)); float a=clamp(1.-d/u_marge,0.,1.); o=u_lampe>.5?vec4(0.,0.,a*a,1.):vec4(0.,a*a,0.,1.); }`;
const VS_SOL = COMMUN + `layout(location=0) in vec3 a_c; uniform mat4 u_m; uniform float u_r; out vec2 v_p; void main(){ v_p=(a_c.xy*2.-1.)*u_r; gl_Position=u_m*vec4(v_p,0.,1.); }`;
const FS_SOL = COMMUN + `in vec2 v_p; uniform vec2 u_dec, u_vue; uniform vec3 u_cam; uniform sampler2D u_masque; uniform vec4 u_emp; uniform float u_ob, u_p; uniform int u_passe; out vec4 o;
void main(){
  float d=length(vec3(v_p,0.)-u_cam); float a=smoothstep(u_loin.x,u_loin.y,d);
  if(u_passe==2){ vec2 uv=gl_FragCoord.xy/u_vue; o=vec4(vec3(1.,.74,.42)*texture(u_masque,uv).b*.34*(1.-a),0.); return; }
  if(u_passe==1){ o=vec4(u_brume.rgb*a*u_brume.a,a*u_brume.a); return; }
  vec2 bo=max(u_emp.xy-v_p,v_p-u_emp.zw); if(max(bo.x,bo.y)>0.){ vec2 e=max(vec2(v_p.x-u_emp.z,v_p.y-u_emp.w),0.); bool cote=(v_p.x>u_emp.z&&v_p.y>u_emp.y+u_p*.8)||(v_p.y>u_emp.w&&v_p.x>u_emp.x+u_p*.8); float k=cote?1.-smoothstep(0.,u_p*2.2,length(e)):0.; o=vec4(vec3(1.-.13*k*(1.-a)),1.); return; }
  vec2 p=v_p+u_dec; float fw=max(length(dFdx(p)),length(dFdy(p))); float n=max(0.,log2(fw*5.)), k=floor(n), t=n-k; float s=exp2(k);
  float g=mix(bruit(floor(p/s)),bruit(floor(p/(s*2.))+7.),t); float g2=bruit(floor(p/(s*4.))+19.);
  vec3 c=vec3(1.-(g*.032+g2*.018)*(1.-a));
  if(u_ob>0.){ vec2 uv=gl_FragCoord.xy/u_vue, e=.75/u_vue*2.; vec2 m=(texture(u_masque,uv+e*vec2(-1.,-.4)).rg+texture(u_masque,uv+e*vec2(.4,-1.)).rg+texture(u_masque,uv+e*vec2(1.,.4)).rg+texture(u_masque,uv+e*vec2(-.4,1.)).rg)*.25; m*=u_ob*(1.-a); c*=mix(vec3(1.),u_nuit>.5?vec3(.80,.80,.82):vec3(.862,.852,.846),m.r); c*=1.-.16*m.g; }
  o=vec4(c,1.);
}`;
const VS_SOCLE = COMMUN + `layout(location=0) in vec3 a_c; uniform mat4 u_m; uniform vec4 u_emp; uniform vec3 u_cam; uniform float u_p; out vec2 v_q; out float v_d; flat out float v_l;
void main(){ int f=int(a_c.z+.5); vec3 p; if(f==1){ p=vec3(u_cam.x>u_emp.z?u_emp.z:u_emp.x,mix(u_emp.y,u_emp.w,a_c.x),-u_p*(1.-a_c.y)); v_q=vec2(p.y,-p.z); v_l=p.x>0.?.9:1.; } else { p=vec3(mix(u_emp.x,u_emp.z,a_c.x),u_cam.y>u_emp.w?u_emp.w:u_emp.y,-u_p*(1.-a_c.y)); v_q=vec2(p.x,-p.z); v_l=.965; } v_d=length(p-u_cam); gl_Position=u_m*vec4(p,1.); if(f==0) gl_Position=vec4(2.,2.,2.,1.); }`;
const FS_SOCLE = COMMUN + `in vec2 v_q; in float v_d; flat in float v_l; uniform float u_p; uniform vec2 u_dec2; out vec4 o; void main(){ float s=u_p/9.; vec2 q=v_q+vec2(u_dec2.x,0.), b=floor(q/s+.001); float r=bruit(b), n=b.y+floor(r*1.9); vec3 c=n<1.?vec3(.855,.865,.775):n<3.?vec3(.868,.812,.704):n<4.?vec3(.82,.76,.655):n<7.?vec3(.80,.772,.72):vec3(.74,.715,.675); vec2 w=fwidth(q); vec2 j=min(fract(q/s),1.-fract(q/s))*s/max(w,vec2(1e-4)); c*=(1.+(bruit(b+5.)-.5)*.07)*(1.-(1.-smoothstep(.3,1.3,min(j.x,j.y)))*.07); c*=v_l; if(u_nuit>.5) c*=LUNE; float a=smoothstep(u_loin.x,u_loin.y,v_d); o=vec4(mix(c,u_brume.rgb,a*u_brume.a),1.); }`;
const VS_MOD = COMMUN + `
layout(location=0) in vec3 a_p; layout(location=1) in float a_n; layout(location=2) in vec4 a_col; uniform mat4 u_m; uniform vec4 u_lieu; uniform vec3 u_dim; uniform vec2 u_ombre; uniform vec3 u_cam; uniform int u_passe; uniform float u_h; out vec3 v_c; out vec3 v_p; out float v_d; flat out vec3 v_n; flat out vec3 v_l;
void main(){ float c=cos(u_lieu.z), s=sin(u_lieu.z); vec3 l=a_p-vec3(u_dim.xy*.5,0.); v_l=vec3(0.); int n=int(a_n+.5); vec3 k=n<2?vec3(n==0?1.:-1.,0.,0.):n<4?vec3(0.,n==2?1.:-1.,0.):vec3(0.,0.,1.); v_l=k; v_n=vec3(k.x*c-k.y*s,k.x*s+k.y*c,k.z); v_p=a_p;
  vec3 w=vec3(l.x*c-l.y*s,l.x*s+l.y*c,l.z*u_h)*u_lieu.w; float ao=1.-a_col.a*255.*.066; v_c=a_col.rgb*ao; v_d=length(w-u_cam); if(u_passe==1){ w.xy+=u_ombre*w.z; w.z=0.; } gl_Position=u_m*vec4(w,1.); }`;
const FS_MOD = COMMUN + `in vec3 v_c; in vec3 v_p; in float v_d; flat in vec3 v_n; flat in vec3 v_l; uniform int u_passe; uniform float u_vif, u_choisi; out vec4 o;
void main(){ if(u_passe==1){ o=vec4(1.,.0,0.,1.); return; } vec3 b=floor(v_p-v_l*.5+.001); vec3 w3=fwidth(v_p); float px=max(w3.x,max(w3.y,w3.z)); float net=1.-smoothstep(.3,.9,px); vec3 c=v_c*(1.+(bruit(b.xy+b.z*vec2(3.1,7.7))-.5)*.06*net); float so=1.-smoothstep(.50,.68,max(v_c.r,v_c.b)); c=mix(c,vec3(.13,.35,.87)*(.62+.6*c.r),u_choisi*mix(.06,.66,so));
  vec3 e=min(fract(v_p),1.-fract(v_p))/max(w3,vec3(1e-4)); e+=abs(v_l)*99.; c*=1.-(1.-smoothstep(.3,1.3,min(e.x,min(e.y,e.z))))*.05*(1.-smoothstep(.05,.3,px));
  if(v_l.z<.5){ float lit=clamp(dot(v_n.xy,normalize(u_soleil.xy)),0.,1.); c*=mix(mix(vec3(.80,.80,.82),vec3(.80,.82,.9),u_vif),vec3(1.,.992,.97),lit); }
  if(u_nuit>.5&&u_vif<.5) c=mix(c*LUNE,c,u_choisi*.7*so); float a=smoothstep(u_loin.x,u_loin.y,v_d)*(1.-u_vif); o=vec4(mix(c,u_brume.rgb,a*u_brume.a),1.); }`;
const FS_HALO = COMMUN + `in vec2 v_p; uniform float u_r; uniform vec4 u_teinte; uniform int u_forme; out vec4 o; void main(){ float d=u_forme==1?max(abs(v_p.x),abs(v_p.y))/u_r:length(v_p)/u_r; float w=fwidth(d); if(u_forme==1){ float k=(1.-smoothstep(1.-w*1.5,1.,d))*u_teinte.a; o=vec4(u_teinte.rgb*k,k); return; } if(u_forme==2){ float a=1.-smoothstep(1.-w*1.5,1.,d); vec3 t=mix(u_teinte.rgb,vec3(1.),smoothstep(.66-w,.66+w,d)); t=mix(t,vec3(.35,.38,.45),smoothstep(.93-w,.93+w,d)*.55); o=vec4(t*a,a); return; } float a=(1.-smoothstep(1.-w*1.5,1.,d)); float b=smoothstep(1.-w*3.5-.04,1.-w*2.-.04,d); vec3 t=mix(vec3(.80,.87,1.),u_teinte.rgb,b); float k=a*mix(.8,1.,b)*u_teinte.a; o=vec4(t*k,k); }`;

function programme(gl, vs, fs) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error('Shader : ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Programme : ' + gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u }; }

export class Cubes {
  constructor(donnees) {
    this.bat = new Batisseur(donnees.batiments, donnees.arbres, donnees.mobilier); this.mod = donnees.modeles; this.mon = donnees.batiments.monuments.map((m) => ({ mod: donnees.batiments.modeles[m[0]], x: m[1], y: m[2], a: m[3], e: m[4], nom: m[5], rang: m[6], sm: m[7] })); for (const [mod, x, y, nom] of donnees.batiments.reperes || []) this.mon.push({ mod, x, y, a: 0, e: 0, nom, rang: 2, sm: 1, temporaire: true });
    this.lots = new Map(); this.version = 0; this.relief = 1; this.reliefVoulu = 1; this.nuit = false; this.discret = 1; this.coupe = 0; this.coupeVoulue = 0; this.vehicule = null; this.drapeau = null; this.enAttente = false; this.budget = 7; this.images = 0; this.qualite = 2; this.mesures = 0; this.cadence = null; this.stats = {}; this.emprise = [...versLocal(2.447, 48.775), ...versLocal(2.537, 48.825)];
  }
  // couches a inserer dans la carte
  couches() {
    const moi = this;
    return {
      sol: { id: 'cubes-sol', type: 'custom', renderingMode: '2d', onAdd(map, gl) { moi.demarrer(map, gl); }, prerender(gl, a) { moi.preparer(gl, a); }, render(gl, a) { moi.dessinerSol(gl, a); } },
      cubes: { id: 'cubes-3d', type: 'custom', renderingMode: '3d', onAdd() {}, render(gl, a) { moi.dessinerCubes(gl, a); } },
      vehicule: { id: 'cubes-vehicule', type: 'custom', renderingMode: '3d', onAdd() {}, render(gl, a) { moi.dessinerVehicule(gl, a); } },
    };
  }
  // A appeler a chaque image en mouvement : si l'appareil peine, on simplifie le decor lointain, jamais les rues
  mesurer(ms) { if (ms > 250) return; this.cadence = this.cadence == null ? ms : this.cadence * 0.95 + ms * 0.05; if (++this.mesures < 60) return; this.mesures = 0; if (this.cadence > 30 && this.qualite > 0) { this.qualite--; this.cadence = null; if (!this.qualite) this.map.setPixelRatio(Math.min(devicePixelRatio, 1.25)); } }
  demarrer(map, gl) {
    if (this.gl === gl) return; this.map = map; this.gl = gl; this.P = { bloc: programme(gl, VS_BLOC, FS_BLOC), pied: programme(gl, VS_PIED, FS_PIED), sol: programme(gl, VS_SOL, FS_SOL), mod: programme(gl, VS_MOD, FS_MOD), socle: programme(gl, VS_SOCLE, FS_SOCLE), halo: programme(gl, VS_SOL, FS_HALO) };
    const s = []; for (let f = 0; f < 3; f++) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) s.push(x, y, f); const i = []; for (let f = 0; f < 3; f++) i.push(f * 4, f * 4 + 1, f * 4 + 2, f * 4, f * 4 + 2, f * 4 + 3);
    this.coins = this._tampon(gl.ARRAY_BUFFER, new Float32Array(s)); this.indices = this._tampon(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(i)); this.lots.clear();
    this.vaSol = gl.createVertexArray(); gl.bindVertexArray(this.vaSol); gl.bindBuffer(gl.ARRAY_BUFFER, this.coins); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    const m = this.mod; this.vaMod = gl.createVertexArray(); gl.bindVertexArray(this.vaMod); this._tampon(gl.ARRAY_BUFFER, m.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_BYTE, false, 0, 0); this._tampon(gl.ARRAY_BUFFER, m.nor); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.UNSIGNED_BYTE, false, 0, 0); const col = m.col.slice(); this._tampon(gl.ARRAY_BUFFER, col); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    const ind = new Uint32Array(m.ind.length); m.noms.forEach((_, k) => { for (let q = m.debut[k]; q < m.debut[k + 1]; q++) ind[q] = m.ind[q] + m.sommets[k]; }); this._tampon(gl.ELEMENT_ARRAY_BUFFER, ind); gl.bindVertexArray(null);
    this.fbo = null;
  }
  _tampon(type, d) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, d, gl.STATIC_DRAW); return b; }
  _lot(t, genre, fin) { // tampon d'instances d'un carreau, fabrique a la demande dans un budget de temps par image
    const cle = `${t.cle}/${genre}/${fin ? 1 : 0}`; let l = this.lots.get(cle); if (l && (l.version === this.version || genre === 'mob' || genre === 'pon')) { l.vu = this.images; return l; }
    if (t[genre][0] === t[genre][1]) return null;
    if (performance.now() - this.debut > this.budget) { this.enAttente = true; if (l) { l.vu = this.images; return l; } const autre = this.lots.get(`${t.cle}/${genre}/${fin ? 0 : 1}`); if (autre) autre.vu = this.images; return autre || null; }
    const gl = this.gl, B = genre === 'bat' ? this.bat.batiments(t, fin) : genre === 'arb' ? this.bat.arbres(t, fin) : genre === 'mob' ? this.bat.mobilier(t) : this.bat.ponts(t);
    if (!l) { l = { va: gl.createVertexArray(), b: gl.createBuffer() }; gl.bindVertexArray(l.va); gl.bindBuffer(gl.ARRAY_BUFFER, this.coins); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, l.b); const at = (i, n, ty, norm, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, ty, norm, PAS, off); gl.vertexAttribDivisor(i, 1); }; at(1, 2, gl.FLOAT, false, 0); at(2, 2, gl.UNSIGNED_SHORT, false, 8); at(3, 2, gl.UNSIGNED_SHORT, false, 12); at(4, 2, gl.SHORT, false, 16); at(5, 4, gl.UNSIGNED_BYTE, true, 20); at(6, 4, gl.UNSIGNED_BYTE, true, 24); at(7, 4, gl.UNSIGNED_BYTE, true, 28); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices); gl.bindVertexArray(null); }
    gl.bindBuffer(gl.ARRAY_BUFFER, l.b); gl.bufferData(gl.ARRAY_BUFFER, B.octets(), gl.STATIC_DRAW); l.n = B.n; l.version = this.version; l.vu = this.images; this.lots.set(cle, l); return l;
  }
  _purger() { if (this.lots.size < 260) return; const a = [...this.lots].sort((x, y) => x[1].vu - y[1].vu).slice(0, 80); for (const [k, l] of a) { if (l.vu >= this.images - 2) break; this.gl.deleteBuffer(l.b); this.gl.deleteVertexArray(l.va); this.lots.delete(k); } }
  // Vue courante : camera, carreaux visibles et niveau de detail
  _vue(gl, args) {
    const M = args.defaultProjectionData.mainMatrix, map = this.map, tr = map.transform; this.M = M; const c = map.getCenter(); const mx = (c.lng + 180) / 360, my = 0.5 - Math.log(Math.tan(Math.PI / 4 + (c.lat * Math.PI) / 360)) / (2 * Math.PI);
    const z = map.getZoom(); this.z = z; this.cx = (mx - MX0) / UNITE; this.cy = (MY0 - my) / UNITE; this.M0 = fois(M, locale(this.cx, this.cy)); const I = inverse(this.M0); this.cam = [I[8] / I[11], I[9] / I[11], I[10] / I[11]]; // relative au centre
    this.dc = Math.hypot(...this.cam); this.foc = tr.height / 2 / Math.tan(((map.getVerticalFieldOfView?.() ?? 36.87) * Math.PI) / 360); this.loin = [this.dc * 1.75, this.dc * 4.2];
    const base = Math.min(1, Math.max(0, (z - 14.65) / 0.55)); const haut = Math.min(1, Math.max(0, (z - 15.5) / 1.4)); this.h = base * base * (3 - 2 * base) * (0.5 + 0.5 * haut * haut * (3 - 2 * haut)) * Math.max(0.012, this.relief); this.rue = 0.5 + 0.5 * Math.min(1, Math.max(0, (z - 16.6) / 1.2)); if (this.conduite) this.rue = Math.min(this.rue, 0.62); const pe = Math.min(1, Math.max(0, (map.getPitch() - 10) / 18)); this.debout = this.relief * pe * pe * (3 - 2 * pe); this.visibles = [];
    if (z >= 14.65) for (const t of this.bat.car.values()) {
      const X = t.x - this.cx, Y = t.y - this.cy, d = Math.hypot(X - this.cam[0], Y - this.cam[1], this.cam[2]); const dm = Math.max(1, d - 200); if (dm > this.loin[1] * 1.02) continue;
      let g = 0, dr = 0, b = 0, ha = 0, av = 0; for (let k = 0; k < 8; k++) { const x = X + (k & 1 ? 215 : -215), y = Y + (k & 2 ? 215 : -215), h = k & 4 ? 45 : 0, m = this.M0, cx = m[0] * x + m[4] * y + m[8] * h + m[12], cy = m[1] * x + m[5] * y + m[9] * h + m[13], w = m[3] * x + m[7] * y + m[11] * h + m[15]; if (cx < -w) g++; if (cx > w) dr++; if (cy < -w) b++; if (cy > w) ha++; if (w < 0) av++; }
      if (g === 8 || dr === 8 || b === 8 || ha === 8 || av === 8) continue; const px = this.foc / dm; this.visibles.push({ t, X, Y, d, px });
    }
    this.visibles.sort((a, b) => a.d - b.d);
  }
  _uniformes(gl, P, passe) { gl.uniform3fv(P.u.u_soleil, SOLEIL); if (P.u.u_nuit) gl.uniform1f(P.u.u_nuit, this.nuit ? 1 : 0); if (P.u.u_arbre) gl.uniform1f(P.u.u_arbre, 0); if (P.u.u_rue) gl.uniform1f(P.u.u_rue, this.rue); if (P.u.u_lampe) gl.uniform1f(P.u.u_lampe, 0); if (P.u.u_brume) gl.uniform4f(P.u.u_brume, ...rvb(this.nuit ? '#262421' : C.sol).map((v) => v / 255), 0.92); if (P.u.u_loin) gl.uniform2fv(P.u.u_loin, this.loin); if (P.u.u_ombre) gl.uniform2fv(P.u.u_ombre, OMBRE); if (P.u.u_passe) gl.uniform1i(P.u.u_passe, passe); if (P.u.u_h) gl.uniform1f(P.u.u_h, this.h); if (P.u.u_coupe) gl.uniform1f(P.u.u_coupe, this.coupe); }
  _emprise(gl, P) { const e = this.emprise; gl.uniform4f(P.u.u_emp, e[0] - this.cx, e[1] - this.cy, e[2] - this.cx, e[3] - this.cy); gl.uniform1f(P.u.u_p, Math.max(36, 24 / (1.93962e-5 * 2 ** this.z)) * Math.max(0.05, this.relief)); }
  _place(gl, P, v) { gl.uniformMatrix4fv(P.u.u_m, false, new Float32Array(fois(this.M, locale(v.t.x, v.t.y)))); if (P.u.u_cam) gl.uniform3f(P.u.u_cam, this.cam[0] - v.X, this.cam[1] - v.Y, this.cam[2]); }
  _echelleMon(m) { const mpp = 1 / (1.93962e-5 * 2 ** this.z); if (m.temporaire) { const f = Math.min(1, Math.max(0, (this.z - 13.5) * 3)) * Math.min(1, Math.max(0, (16.15 - this.z) * 3)); return (f * 33 * this.discret * this.debout * mpp) / Math.max(...this.mod.dims[this.mod.noms.indexOf(m.mod)].slice(0, 2)); } const cible = this.z >= 16.4 ? 0 : 46 + 12 * Math.max(0, Math.min(1, (this.z - 12.5) / 3)); const d = this.mod.dims[this.mod.noms.indexOf(m.mod)], t = Math.max(d[0], d[1]); const f = (m.sm ? (m.mod === 'mairie' ? 1.25 : m.rang > 1 ? 0.78 : 1) : 0.62) * this.discret; return Math.max(m.e, (cible * f * this.debout * mpp) / t); }
  _monuments(gl, P, passe) {
    gl.bindVertexArray(this.vaMod); const m = this.mod; this.affiches = [];
    for (const q of this.mon) { if (this.z < 12.2 || (q.rang > 1 && this.z < 13.4) || (!q.sm && this.z < 14.3 && q.rang > 1)) continue; const X = q.x - this.cx, Y = q.y - this.cy, d = Math.hypot(X - this.cam[0], Y - this.cam[1], this.cam[2]); if (d > this.loin[1]) continue; const k = m.noms.indexOf(q.mod), e = this._echelleMon(q); if (e < 0.02) continue; gl.uniformMatrix4fv(P.u.u_m, false, new Float32Array(fois(this.M, locale(q.x, q.y)))); gl.uniform4f(P.u.u_lieu, 0, 0, q.a, e); gl.uniform3f(P.u.u_dim, ...m.dims[k]); gl.uniform3f(P.u.u_cam, this.cam[0] - X, this.cam[1] - Y, this.cam[2]); gl.uniform1f(P.u.u_h, Math.max(0.02, this.relief)); if (P.u.u_vif) { gl.uniform1f(P.u.u_vif, 0); gl.uniform1f(P.u.u_choisi, q === this.monChoisi ? 1 : 0); } gl.drawElements(gl.TRIANGLES, m.debut[k + 1] - m.debut[k], gl.UNSIGNED_INT, m.debut[k] * 4); this.affiches.push(q); }
  }
  preparer(gl, args) { // passe hors ecran : masque des ombres portees et des ombres de contact, a mi-resolution
    this.debut = performance.now(); this.images++; this.enAttente = false; this._vue(gl, args); const W = Math.max(2, gl.drawingBufferWidth >> 1), H = Math.max(2, gl.drawingBufferHeight >> 1);
    if (!this.fbo || this.fbo.W !== W || this.fbo.H !== H) { if (this.fbo) { gl.deleteTexture(this.fbo.t); gl.deleteFramebuffer(this.fbo.f); } const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); this.fbo = { W, H, t, f }; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.f); gl.viewport(0, 0, W, H); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    this.ombres = this.relief > 0.02 && this.z > 12.2;
    if (this.ombres) {
      const fin = [2.6, 1.6, 1.05][this.qualite], pres = this.visibles.filter((v) => v.px > [1.4, 0.8, 0.5][this.qualite]); let P = this.P.bloc; gl.useProgram(P.p); this._uniformes(gl, P, 1);
      for (const v of pres) { this._place(gl, P, v); for (const g of ['bat', 'arb', 'pon', 'mob']) { if ((g === 'arb' && (this.z < 15.3 || !this.qualite)) || (g === 'mob' && (v.px < 2.6 || this.qualite < 2))) continue; if (P.u.u_arbre) gl.uniform1f(P.u.u_arbre, g === 'arb' ? 1 : 0); const l = this._lot(v.t, g, v.px > fin); if (l) { gl.bindVertexArray(l.va); gl.drawElementsInstanced(gl.TRIANGLES, 18, gl.UNSIGNED_SHORT, 0, l.n); } } }
      P = this.P.mod; gl.useProgram(P.p); this._uniformes(gl, P, 1); this._monuments(gl, P, 1);
      if (this.z > 15) { P = this.P.pied; gl.useProgram(P.p); this._uniformes(gl, P, 0); gl.uniform1f(P.u.u_marge, 1.7); if (this.nuit && this.z > 15.8) { gl.uniform1f(P.u.u_lampe, 1); gl.uniform1f(P.u.u_marge, 9); for (const v of pres) { if (v.px < 0.9) continue; this._place(gl, P, v); const l = this._lot(v.t, 'mob', true); if (l) { gl.bindVertexArray(l.va); gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, l.n); } } gl.uniform1f(P.u.u_lampe, 0); gl.uniform1f(P.u.u_marge, 1.7); } for (const v of pres) { if (v.px < 1) continue; this._place(gl, P, v); for (const g of ['bat', 'arb']) { const l = this._lot(v.t, g, v.px > fin); if (l) { gl.bindVertexArray(l.va); gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, l.n); } } } }
    }
    gl.bindVertexArray(null); gl.blendEquation(gl.FUNC_ADD); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  dessinerSol(gl) {
    const P = this.P.sol; gl.useProgram(P.p); this._uniformes(gl, P, 0); gl.bindVertexArray(this.vaSol); gl.uniformMatrix4fv(P.u.u_m, false, new Float32Array(this.M0)); gl.uniform1f(P.u.u_r, Math.min(9000, this.dc * 14)); gl.uniform2f(P.u.u_dec, this.cx % 4096, this.cy % 4096); gl.uniform3fv(P.u.u_cam, this.cam); gl.uniform2f(P.u.u_vue, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fbo.t); gl.uniform1i(P.u.u_masque, 0); gl.uniform1f(P.u.u_ob, this.ombres ? 1 : 0); this._emprise(gl, P);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.DST_COLOR, gl.ZERO, gl.ZERO, gl.ONE); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    if (this.nuit && this.ombres && this.z > 15.8) { gl.uniform1i(P.u.u_passe, 2); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); }
    gl.uniform1i(P.u.u_passe, 1); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); this._plaque(gl); gl.bindVertexArray(null);
  }
  _plaque(gl) { // dalle bleue au pied du batiment choisi : elle suit son contour reel, rectangle par rectangle
    const q = this.monChoisi, b = this.batChoisi, D = []; if ((!q && !b) || this.z < 13) return;
    if (q) { const e = this._echelleMon(q), d = this.mod.dims[this.mod.noms.indexOf(q.mod)]; D.push([q.x, q.y, q.a, (d[0] / 2) * e, (d[1] / 2) * e]); }
    else { const B = this.bat.bat, r = B.r, cw = b.w / B.nx[b.i], cd = b.d / B.ny[b.i], c = Math.cos(b.a), s = Math.sin(b.a); for (let k = 0; k < B.rn[b.i]; k++) { const o = (this.bat.ro[b.i] + k) * 4, u = (r[o] + r[o + 2] / 2) * cw - b.w / 2, v = (r[o + 1] + r[o + 3] / 2) * cd - b.d / 2; D.push([b.x + u * c - v * s, b.y + u * s + v * c, b.a, (r[o + 2] * cw) / 2, (r[o + 3] * cd) / 2]); } }
    const pix = this.dc / this.foc, P = this.P.halo; gl.useProgram(P.p); gl.bindVertexArray(this.vaSol); gl.uniform1f(P.u.u_r, 1); gl.uniform1i(P.u.u_forme, 1); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const [m, teinte] of [[5 * pix, rvb(C.email)], [2.7 * pix, [214, 226, 255]]]) { gl.uniform4f(P.u.u_teinte, ...teinte.map((v) => v / 255), 1); for (const [x, y, a, hx, hy] of D) { const c = Math.cos(a), s = Math.sin(a), T = new Float64Array([c * (hx + m), s * (hx + m), 0, 0, -s * (hy + m), c * (hy + m), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); gl.uniformMatrix4fv(P.u.u_m, false, new Float32Array(fois(fois(this.M, locale(x, y)), T))); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); } }
  }
  dessinerCubes(gl) {
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); let n = 0, k = 0; { const P = this.P.socle; gl.useProgram(P.p); this._uniformes(gl, P, 0); this._emprise(gl, P); gl.uniformMatrix4fv(P.u.u_m, false, new Float32Array(this.M0)); gl.uniform3fv(P.u.u_cam, this.cam); gl.uniform2f(P.u.u_dec2, 0, 0); gl.bindVertexArray(this.vaSol); gl.drawElements(gl.TRIANGLES, 18, gl.UNSIGNED_SHORT, 0); }
    if (this.h > 0.004) { const P = this.P.bloc; gl.useProgram(P.p); this._uniformes(gl, P, 0); for (const v of this.visibles) { if (v.px < [0.5, 0.3, 0.2][this.qualite]) continue; this._place(gl, P, v); for (const g of ['bat', 'pon', 'arb', 'mob']) { if (g === 'mob' && v.px < [3.4, 2.4, 1.7][this.qualite]) continue; gl.uniform1f(P.u.u_arbre, g === 'arb' ? 1 : 0); if (g === 'arb' && (v.px < [1, 0.7, 0.5][this.qualite] || this.z < 15.1)) continue; const l = this._lot(v.t, g, v.px > [2.6, 1.6, 1.05][this.qualite]); if (!l) continue; gl.bindVertexArray(l.va); gl.drawElementsInstanced(gl.TRIANGLES, 18, gl.UNSIGNED_SHORT, 0, l.n); n += l.n; k++; } } }
    const P = this.P.mod; gl.useProgram(P.p); this._uniformes(gl, P, 0); this._monuments(gl, P, 0); gl.bindVertexArray(null); this.stats = { blocs: n, lots: k, visibles: this.visibles.length, ms: +(performance.now() - this.debut).toFixed(1) }; this._purger();
    let anime = false; for (const [a, b] of [['relief', 'reliefVoulu'], ['coupe', 'coupeVoulue']]) if (this[a] !== this[b]) { const d = this[b] - this[a]; this[a] = Math.abs(d) < 0.02 ? this[b] : this[a] + d * 0.16; anime = true; } if (anime || this.enAttente) this.map.triggerRepaint();
  }
  dessinerVehicule(gl) { // vehicule et drapeau : toujours visibles, meme derriere un immeuble
    if (!this.vehicule && !this.drapeau) return; gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); const mpp = this.dc / this.foc, V = this.vehicule;
    if (V) { const P = this.P.halo, r = Math.max(V.precision || 0, (V.modele ? 34 : 20) * mpp); gl.useProgram(P.p); gl.bindVertexArray(this.vaSol); gl.uniformMatrix4fv(P.u.u_m, false, new Float32Array(fois(this.M, locale(V.x, V.y)))); gl.uniform1f(P.u.u_r, r); gl.uniform4f(P.u.u_teinte, ...rvb(C.email).map((v) => v / 255), 0.85); gl.uniform1i(P.u.u_forme, 0); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (!V.modele) gl.uniform4f(P.u.u_teinte, ...rvb(C.email).map((v) => v / 255), 0.4); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); if (!V.modele) { gl.uniform1i(P.u.u_forme, 2); gl.uniform4f(P.u.u_teinte, ...rvb(C.email).map((v) => v / 255), 1); gl.uniform1f(P.u.u_r, 11 * mpp); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); } }
    const P = this.P.mod; gl.useProgram(P.p); this._uniformes(gl, P, 0); gl.bindVertexArray(this.vaMod); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.uniform1f(P.u.u_vif, 1); gl.uniform1f(P.u.u_choisi, 0); gl.uniform1f(P.u.u_h, 1);
    const pose = (nom, x, y, a, px) => { const m = this.mod, k = m.noms.indexOf(nom), d = m.dims[k], X = x - this.cx, Y = y - this.cy; const dist = Math.hypot(X - this.cam[0], Y - this.cam[1], this.cam[2]); const e = Math.max((px * dist) / this.foc / Math.max(...d), 0.25); gl.uniformMatrix4fv(P.u.u_m, false, new Float32Array(fois(this.M, locale(x, y)))); gl.uniform4f(P.u.u_lieu, 0, 0, a, e); gl.uniform3f(P.u.u_dim, ...d); gl.uniform3f(P.u.u_cam, this.cam[0] - X, this.cam[1] - Y, this.cam[2]); gl.drawElements(gl.TRIANGLES, m.debut[k + 1] - m.debut[k], gl.UNSIGNED_INT, m.debut[k] * 4); };
    if (this.drapeau) pose('drapeau', this.drapeau.x, this.drapeau.y, ((-this.map.getBearing()) * Math.PI) / 180, 50); if (V && V.modele) pose(V.modele, V.x, V.y, (-V.cap * Math.PI) / 180, V.modele === 'voiture' ? 62 : 60); gl.bindVertexArray(null);
  }
  // Couloir de l'itineraire : les batiments qui le bordent sont coupes a hauteur d'homme pour laisser voir la rue
  corridor(points) {
    if (!points) { if (this.bat.corridor) { this.bat.corridor = null; this.version++; } return this.map?.triggerRepaint(); }
    const G = new Map(), c = 40, cle = (i, j) => (i + 4000) * 10000 + j + 4000; for (let i = 0; i + 1 < points.length; i++) { const [ax, ay] = points[i], [bx, by] = points[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 25)); for (let k = 0; k <= n; k++) { const q = cle(Math.floor((ax + ((bx - ax) * k) / n) / c), Math.floor((ay + ((by - ay) * k) / n) / c)); let l = G.get(q); if (!l) G.set(q, (l = new Set())); l.add(i); } }
    this.bat.corridor = (x, y, petit, grand) => { const i0 = Math.floor(x / c), j0 = Math.floor(y / c), lim = 14 + (petit + grand) / 2; for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const s of G.get(cle(i, j)) || []) { const [ax, ay] = points[s], [bx, by] = points[s + 1], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < lim) return true; } return false; }; this.version++; this.map?.triggerRepaint();
  }
  choisir(x, y, bat = null) { // met en bleu le batiment vise, ou le monument qui le remplace
    this.monChoisi = x == null ? null : this.mon.find((q) => !q.temporaire && Math.hypot(q.x - x, q.y - y) < 34 * Math.max(0.8, q.e)) || null; const b = x == null || this.monChoisi ? null : (bat && this.bat.trouver(bat[0], bat[1], 3)) || this.bat.trouver(x, y), i = b ? b.i : -1; this.batChoisi = b; if (i !== this.bat.choix) { this.bat.choix = i; this.version++; } this.map?.triggerRepaint(); return b;
  }
  // Monument affiche sous un point de l'ecran
  toucher(px, py, versLL) { let m = null, d = 1e9; for (const q of this.affiches || []) { const p = this.map.project(versLL(q.x, q.y)), dx = Math.abs(p.x - px), dy = py - p.y; if (dx < 30 && dy < 20 && dy > -52 && dx + Math.abs(dy) < d) { d = dx + Math.abs(dy); m = q; } } return m; }
}

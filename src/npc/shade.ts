/** Shading of people up close: skin, eyes, hair, cloth and shoes. All of it is worked out in the fragment shader from the pictures that were already there and the shared noise sheet, so nobody costs an extra download. */
const NZ = '\n#define NZ(p) texture2D(uNz,(p)/64.)\n';
export const HEAD = `#include <common>
uniform float uNight,uWet;uniform sampler2D uNz;varying vec3 vRest;${NZ}float reH=0.,reF=0.;`;
/** Tilts the normal by the slope of reH, a height in metres. Its strength fades with distance through reF. */
export const RELIEF = `#include <normal_fragment_maps>
{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(dFdx(reH)*r1+dFdy(reH)*r2);normal=normalize(abs(dt)*normal-gr*reF);}`;
/** Pale skin and white cloth in full sun keep their detail: what is brighter than paper is rolled off, with its colour. */
export const ROLL = 'outgoingLight*=.86;{float l=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));outgoingLight*=l>.62?(.62+(1.-exp(-(l-.62)*1.25))*.42)/l:1.;}';
/** Skin: light that went in under the surface comes out red just past the shadow edge, which is what keeps faces from looking like plastic. */
export const SSS = `\n#if NUM_DIR_LIGHTS>0\n{float nl=dot(normal,directionalLights[0].direction);outgoingLight+=diffuseColor.rgb*vec3(1.,.30,.17)*(smoothstep(-.5,.3,nl)-clamp(nl,0.,1.)*.8)*.34*min(directionalLights[0].color,vec3(3.));}\n#endif`;
/** Where the features are on the skin sheet, the same for every skin: eyes at u .8375, v .481 and .552, mouth at .909, .517. The head runs from crown (small u) to chin. */
export const SKIN = `{vec2 q=vMapUv;float fw=length(fwidth(q));float cl=1.-smoothstep(.0006,.0026,fw),blot=NZ(q*230.).r,fine=NZ(q*3300.).b;
bool head=q.x>.64&&q.y>.17&&q.y<.87;
diffuseColor.rgb*=mix(vec3(1.),vec3(1.+.16*(blot-.5),1.-.10*(blot-.5),1.-.12*(blot-.5)),cl);diffuseColor.rgb*=1.-.10*cl*(1.-fine);
if(head){vec2 m=vec2(q.x,abs(q.y-.5165));vec2 e=(m-vec2(.8375,.0355))/vec2(.0068,.0165);float d=length(e),up=smoothstep(.5,-.7,e.x);
 float lash=smoothstep(.62,.86,d)*(1.-smoothstep(1.0,1.42,d))*up;diffuseColor.rgb*=1.-.80*lash;/* lashes along the upper lid */
 diffuseColor.rgb*=1.-.20*exp(-dot(e-vec2(-.9,0.),e-vec2(-.9,0.))*.42);/* the socket */
 vec2 c=(m-vec2(.879,.066))/vec2(.021,.026);diffuseColor.rgb*=mix(vec3(1.),vec3(1.05,.90,.88),exp(-dot(c,c)));/* cheek */
 vec2 o=(m-vec2(.9085,0.))/vec2(.0115,.0215);float lp=1.-smoothstep(.75,1.1,length(o));diffuseColor.rgb*=mix(vec3(1.),vec3(.96,.80,.80),lp);diffuseColor.rgb*=1.-.5*exp(-pow((q.x-.9085)*1500.,2.))*step(m.y,.020);/* the line between the lips */
 vec2 s=(m-vec2(.905,0.))/vec2(.016,.03);diffuseColor.rgb*=1.-.05*exp(-dot(s,s));
 skinSmooth=lp*.22+.10*exp(-dot(vec2(q.x-.80,m.y)*vec2(22.,14.),vec2(q.x-.80,m.y)*vec2(22.,14.)));}
reH=fine*.00016+NZ(q*1500.).g*.00016;reF=cl;}`;
/** An eye drawn from scratch: white with a warm rim, fibres in the iris, a dark ring around it, and the shade of the upper lid. The catch light is in GLINT. */
export const EYE = (c: string) => `{vec2 q=vMapUv,a=q-vec2(.7065,.2985),b=q-vec2(.2905,.709),e=dot(a,a)<dot(b,b)?a:b;float d=length(e)/.1165,an=atan(e.y,e.x);vec3 ir=${c};
float fib=NZ(vec2(an*22.,d*3.)).g*.6+NZ(vec2(an*9.,d*2.+7.)).r*.4;vec3 iris=ir*(.45+1.35*fib)*(.75+.85*smoothstep(.35,.75,d));iris=mix(iris,ir*vec3(1.5,1.15,.7),.35*(1.-smoothstep(.34,.55,d)));
iris*=1.-.82*smoothstep(.74,.98,d);iris=mix(vec3(.004),iris,smoothstep(.31,.37,d));vec3 wh=vec3(.60,.56,.53)*(1.-.30*smoothstep(1.2,2.3,d));wh=mix(wh,vec3(.52,.28,.24),.35*smoothstep(1.6,2.4,d));
diffuseColor.rgb=mix(iris,wh,smoothstep(.95,1.08,d));eyeIn=1.-smoothstep(.9,1.1,d);}`;
export const GLINT = `{vec3 v=normalize(vViewPosition),r=reflect(-v,normal),up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;outgoingLight*=mix(.62,1.,smoothstep(.62,-.02,dot(normal,up)));
float g=pow(max(dot(r,normalize(vec3(-.32,.42,.85))),0.),260.)*1.0+pow(max(dot(r,normalize(vec3(.35,-.12,.92))),0.),90.)*.05;outgoingLight+=vec3(g)*(.25+.75*eyeIn)*mix(.85,.22,uNight);}`;
/** Hair: the card picture, strands that run from the crown down, darker roots, lighter ends, and two highlights across the strands, one pale and thin, one in the hair's own colour. */
export const HAIR = `vec4 hm=texture2D(map,vMapUv);float strand=clamp(hm.g/.39,.35,1.7),strandHi=clamp(texture2D(map,vMapUv,-1.5).g/.39,.35,1.7);diffuseColor.a*=hm.a;
float az=atan(vRest.x,vRest.z+.12),fst=1.-smoothstep(.02,.12,fwidth(az));vec4 hs=NZ(vec2(az*120.,vRest.y*3.+sin(az*5.)*.6)),hb=NZ(vec2(az*26.,vRest.y*1.6));
float hair1=mix(.5,hs.g,fst),lock=hb.g;strand=mix(strand,strand*(.55+.9*hair1),.55);
diffuseColor.rgb*=(.24+.76*pow(strandHi,1.35))*(.70+.60*hair1)*(.78+.44*lock)*mix(1.12,.60,smoothstep(-.1,1.,vRest.y));diffuseColor.rgb*=mix(vec3(.94,1.,1.06),vec3(1.10,1.,.88),lock);
reH=hair1*.0011+strandHi*.0008;reF=.8;`;
export const HAIR_LIGHT = `#if NUM_DIR_LIGHTS>0
{vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),v=normalize(vViewPosition),tg=up-normal*dot(up,normal);tg=normalize(tg+normal*((strand-1.)*.30+(hair1-.5)*.22));vec3 ld=directionalLights[0].direction,h=normalize(ld+v);
float q=dot(normalize(tg-normal*.10),h),q2=dot(normalize(tg+normal*.14),h),k=sqrt(max(0.,1.-q*q)),k2=sqrt(max(0.,1.-q2*q2)),w=clamp(dot(normal,ld)*.7+.3,0.,1.),br=.35+1.3*hair1*lock;
outgoingLight+=(diffuseColor.rgb*.62*pow(k2,16.)+(vec3(.022)+diffuseColor.rgb*.10)*pow(k,110.))*w*br*min(directionalLights[0].color,vec3(2.));
float bk=pow(clamp(dot(-v,ld),0.,1.),3.);outgoingLight+=diffuseColor.rgb*bk*.35*directionalLights[0].color*.4*pow(1.-max(dot(v,normal),0.),2.);}
#endif`;
/** Cloth: weave up close, soft creases, a little wear, and fibres that catch light along the outline. twill: diagonal ribs, for trousers. */
export const CLOTH = (dyed: boolean) => `{vec2 q=vMapUv;float fw=length(fwidth(q)),cl=1.-smoothstep(.0005,.0015,fw),mid=1.-smoothstep(.006,.02,fw);vec4 cr=NZ(q*vec2(34.,21.)+NZ(q*17.).gb*2.5),wr=NZ(q*160.);
float legs=${dyed ? 'step(1.5,vDye)' : '0.'};float rib=sin((q.x+q.y*mix(0.,1.,legs))*3000.)*.5+.5,knit=sin(q.y*2700.)*.5+.5,wv=mix(rib*.55+knit*.45,rib*rib,legs);
float fold=1.-abs(cr.g*2.-1.);diffuseColor.rgb*=mix(1.,.84+.28*wv*mix(.8,1.25,wr.b),cl*mix(.6,.9,legs))*mix(1.,.90+.14*cr.r+.05*wr.r,mid);diffuseColor.rgb*=1.-.10*mid*smoothstep(.80,1.,fold);
reH=wv*.00022*cl+smoothstep(.45,1.,fold)*.0019+cr.g*.0030;reF=mid;}`;
export const SHEEN = `{float sh=pow(1.-max(dot(normalize(vViewPosition),normal),0.),4.);outgoingLight+=mix(diffuseColor.rgb,vec3(.4),.4)*sh*.14*(1.-uNight*.8);}`;
/** Shoes: a rubber sole with a welt line over it, and scuffs. vRest.y runs from -1 at the ground to 1. */
export const SHOE = `{float so=1.-smoothstep(-.80,-.765,vRest.y),we=smoothstep(.05,.0,abs(vRest.y+.75)),sc=NZ(vRest.xz*9.+vRest.y*4.).r;float lum=dot(diffuseColor.rgb,vec3(.33));vec3 rub=mix(vec3(.035),vec3(.50,.49,.46),smoothstep(.10,.32,lum));diffuseColor.rgb=mix(diffuseColor.rgb*(.86+.28*sc),rub*(.72+.4*sc),so);diffuseColor.rgb*=1.-.55*we;reH=(1.-we)*.0012+so*sin(vRest.z*70.)*.0004;reF=1.-smoothstep(.01,.05,length(fwidth(vRest)));}`;
/** Eye colours, linear, and who gets which: brown for dark skins, a spread for the others, always the same for the same look. */
const IRIS = ['vec3(.060,.024,.010)', 'vec3(.105,.048,.017)', 'vec3(.110,.095,.035)', 'vec3(.080,.135,.195)', 'vec3(.085,.120,.070)'];
export const irisOf = (l: { skin: number; hair: number; shape: string; hairTint?: string }) => { if ([1, 2, 5].includes(((l.skin % 6) + 6) % 6)) return IRIS[Math.abs(l.hair) % 2]; const t = l.hairTint ?? ''; return IRIS[(t.charCodeAt(1) * 7 + t.charCodeAt(4) * 3 + Math.abs(l.hair) * 2 + l.shape.charCodeAt(1) + l.skin || 0) % 5]; };
/** Brows take only their shape from the picture, which is drawn in black ink. */
export const BROW = 'vec4 bm=texture2D(map,vMapUv);diffuseColor.a*=bm.a*.92;diffuseColor.rgb*=.75+.5*NZ(vMapUv*900.).g;';
/** Hair and cloth lose the pale film that a smooth plastic surface has at a flat angle. */
export const DULL = '#include <lights_physical_fragment>\nmaterial.specularColor*=.45;material.specularColorBlended*=.45;material.specularF90=.22;';

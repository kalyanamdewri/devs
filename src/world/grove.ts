/**
 * Exterior landscape. All coordinates here are local to the front edge of the
 * portico at z=0. The player walks towards decreasing z. See research/grove.md.
 * Geometry and fallback maps are synchronous. Only the optional local material
 * relief sets use the browser image decoder, with no network service required.
 */
import * as T from 'three'
import { solarVector } from '../visual/daylight'
import { plan } from './plan'
import { GroveMaterials } from './grove-materials'
import { MeadowProbe } from './grove-probe'

export interface GroveOptions {
  start: number
  halfWidth: number
  depth: number
  low?: boolean
}
export type GroveObstacle = { id: string; x: number; z: number; r: number }

const TAU = Math.PI * 2
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const ease = (a: number, b: number, n: number) => {
  const t = clamp((n - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const pad = (i: number) => String(i + 1).padStart(3, '0')

function randomStream(seed: number) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }
}
function hash(x: number, y: number) {
  let v = Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x54bcecdb)
  v = Math.imul(v ^ (v >>> 16), 0x7feb352d)
  v = Math.imul(v ^ (v >>> 15), 0x846ca68b)
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296
}
/** Smooth, optionally periodic field. The integer periods keep tiled UVs continuous. */
function field(x: number, y: number, periodX = 0, periodY = 0) {
  let i = Math.floor(x), j = Math.floor(y)
  const u = ease(0, 1, x - i), v = ease(0, 1, y - j)
  if (periodX) i = (i % periodX + periodX) % periodX
  if (periodY) j = (j % periodY + periodY) % periodY
  const ii = periodX && i + 1 === periodX ? 0 : i + 1
  const jj = periodY && j + 1 === periodY ? 0 : j + 1
  return (hash(i,j)*(1-u) + hash(ii,j)*u)*(1-v) + (hash(i,jj)*(1-u) + hash(ii,jj)*u)*v
}

type RGB = [number, number, number]
const shade = (n: number, g = 1, b = 1): RGB => [n, n*g, n*b]

/** Small antialiased stroke rasterizer for our bark, duff, grass and needle maps.
 *  Cutout textures have unassociated alpha. Grow the edge color into transparent
 *  texels to avoid black fringes when the card mip chain is filtered. */
class Paint {
  readonly p: Uint8ClampedArray
  constructor(readonly w: number, readonly h: number) {
    this.p = new Uint8ClampedArray(w * h * 4)
  }
  fill(f: (u:number, v:number) => RGB) {
    for (let y = 0, i = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = f(x / this.w, y / this.h)
        this.p[i++] = c[0]; this.p[i++] = c[1]; this.p[i++] = c[2]; this.p[i++] = 255
      }
    }
    return this
  }
  line(x: number, y: number, X: number, Y: number, radius: number, c: RGB, tile = false) {
    const dx = X - x, dy = Y - y, len2 = Math.max(1e-8, dx*dx + dy*dy)
    const r = radius + .6
    const right = Math.ceil(Math.max(x, X) + r), top = Math.ceil(Math.max(y, Y) + r)
    const left = Math.floor(Math.min(x, X) - r)
    for (let j = Math.floor(Math.min(y, Y) - r); j <= top; j++) {
      for (let i = left; i <= right; i++) {
        if (!tile && (i < 0 || j < 0 || i >= this.w || j >= this.h)) continue
        const t = clamp(((i-x)*dx + (j-y)*dy) / len2)
        const rx = i-x-t*dx, ry = j-y-t*dy
        const a = clamp(r - Math.sqrt(rx*rx + ry*ry))
        if (!a) continue
        const at = tile ? (((j+this.h)%this.h)*this.w + (i+this.w)%this.w)*4 : (j*this.w+i)*4
        const b = (1 - a) * this.p[at+3] / 255
        for (let k = 0; k < 3; k++) this.p[at+k] = (c[k]*a + this.p[at+k]*b) / (a + b)
        this.p[at+3] = 255 * (a + b)
      }
    }
  }
  map(name: string, mode: 'tile'|'cut'|'normal'|'env' = 'tile') {
    if (mode === 'cut') {
      for (let i = this.w*4; i < this.p.length-this.w*4; i+=4) {
        if (this.p[i+3]) continue
        // Dilate the visible silhouettes by one pixel into the transparent edge.
        for (const d of [-4,4,-4*this.w,4*this.w]) {
          if (!this.p[i+d+3]) continue
          this.p[i] = this.p[i+d]; this.p[i+1] = this.p[i+d+1]; this.p[i+2] = this.p[i+d+2]
          break
        }
      }
    }
    const tex = new T.DataTexture(new Uint8Array(this.p.buffer), this.w, this.h)
    tex.name = 'GROVE/' + name
    if (mode === 'env') tex.mapping = T.EquirectangularReflectionMapping
    if (mode !== 'normal') tex.colorSpace = T.SRGBColorSpace
    if (mode === 'tile' || mode === 'normal') tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.generateMipmaps = true
    tex.minFilter = T.LinearMipmapLinearFilter
    tex.magFilter = T.LinearFilter
    tex.anisotropy = mode === 'tile' ? 4 : 1
    tex.needsUpdate = true
    return tex
  }
}

function canopyGaps() {
  const p=new Paint(512,512).fill((u,v)=>{
    const b = field(u*8,v*9,8,9)*.52 + field(u*19,v*17,19,17)*.31 + field(u*81,v*92,81,92)*.17
    const g = field(u*29,v*31,29,31)*.43 + field(u*76,v*95,76,95)*.34 + field(u*166,v*146,166,146)*.23
    return [b*255,g*255,121]
  })
  // Closely spaced dry stems in the fourth channel add overlapping tufts
  // at aerial distances. Keep these independent of the wider thatch marks.
  const random=randomStream(3599)
  for(let j=0;j<14500;j++){
    const x=random()*p.w,y=random()*p.h
    const theta=.13+1.82*field(4*x/p.w,4*y/p.h,4,4)+.65*random()
    const length=1+4*random()
    const index=(Math.floor(y)*p.w+Math.floor(x))*4
    const brightness=18+212*random()**.89
    p.line(x,y,x+Math.cos(theta)*length,y+Math.sin(theta)*length,.34+.72*random(),
      [p.p[index],p.p[index+1],brightness],true)
  }
  for(let i=3;i<p.p.length;i+=4)p.p[i]=83+58*random()
  for(let i=0;i<4370;i++){
    const x=random()*p.w,y=random()*p.h
    const angle=.57+.68*field(7*x/p.w,6*y/p.h,7,6)+.56*random()
    const vigour=.49+.51*random()
    for(let j=0;j<7;j++){
      const theta=angle+(j-3)*.27+(random()-.5)*.51
      const length=3+11*vigour*random(),bend=(random()-.5)*.46
      const tone=71+157*random()
      for(let k=0;k<length;k++){
        const u=k/length,a=theta+u*bend
        const X=Math.floor(x+k*Math.cos(a)+p.w)%p.w
        const Y=Math.floor(y+k*Math.sin(a)+p.h)%p.h
        p.p[(Y*p.w+X)*4+3]=tone*(.33+.99*u)
      }
    }
  }
  const tex=p.map('swaying-cover','normal')
  tex.anisotropy=4
  return tex
}

function bark() {
  const rand = randomStream(47)
  // Pinch wandering low frequencies into long fissures, then add split fibres.
  const p = new Paint(512, 512).fill((u, v) => {
    const w = u + .045*field(u*6, v*3, 6, 3) + .011*field(u*23, v*7, 23, 7)
    const cut = Math.abs(field(w*35, v*5, 35, 5) - .5)
    const flake = field(w*90, v*17, 90, 17)
    const grain = field(w*193, v*25, 193, 25)
    const warm = field(w*12, v*4, 12, 4)
    const tone = (56 + 49*ease(.01,.13,cut) + 48*flake + 44*grain + 36*(rand()-.5)) *
      (.68 + .46*warm) * (.72 + .46*field(w*32,v*3,32,3))
    return [tone*.743, tone*(.459+.105*grain), tone*(.305+.144*flake)]
  })
  for (let i = 0; i < 3100; i++) {
    const x = rand()*512, y = rand()*512, k = 1+rand()*11
    p.line(x,y,x+rand()*1.8-.9,y+k,.14+.23*rand(), shade(rand()>.28 ? 46 : 142, .68, .49), true)
  }
  return p.map('redwood-rind')
}

function duff() {
  const rand = randomStream(28)
  const p = new Paint(512,512).fill((u,v) => {
    const dust = field(u*96, v*96,96,96)
    const val = 147 + 41*field(u*8, v*8,8,8) + 41*dust + 61*(rand()-.5)
    return shade(val,1,1.02-.05*dust)
  })
  for (let k = 0; k < 11600; k++) {
    const x = rand()*512, y = rand()*512, angle = rand()*TAU
    const rock = rand() < .22
    const len = rock ? 1.3*rand() : 1+rand()**3*12
    const dx = Math.cos(angle)*len, dy = Math.sin(angle)*len
    const r = rock ? .24+rand()**3*1.5 : rand()*.38
    const l = 145 + rand()*110
    p.line(x+.55,y-.53,x+dx+.55,y+dy-.53,r+.14,shade(87),true)
    p.line(x,y,x+dx,y+dy,r,rock ? shade(l) : shade(l,.92,.78),true)
  }
  return p.map('path-fines')
}

// Eight small assemblages of shed needles, splintered bark and furled
// leaves. The same cutouts fit the low tilted patches at a tree base
// and the curled litter on the footpath. The margins keep adjacent
// cells separate under mip filtering.
function forestLitter(){
  const w=224,h=112,p=new Paint(4*w,2*h)
  for(let cell=0;cell<8;cell++){
    const rng=randomStream(4821+369*cell),ox=cell%4*w,oy=(cell>>2)*h
    const stroke=(x:number,y:number,X:number,Y:number,r:number,v:number)=>{
      p.line(ox+x,oy+y,ox+X,oy+Y,r,shade(v,.94+.08*rng(),.82+.21*rng()))
    }
    // Layer the darker old needles under a few intact sprays. Neighbouring
    // scales share a fall direction, but each has its own bend and value.
    for(let j=0;j<64;j++){
      const x=35+rng()*128,y=55+(rng()-.5)*62
      const dx=5+32*rng(),dy=(rng()-.5)*34
      const size=.4+rng()**2*1.67,ink=83+147*rng()
      stroke(x,y+1.54,x+dx,y+dy+1.49,size+.62,ink*.36)
      stroke(x,y,x+dx*.61,y+dy*.48,size,ink)
      stroke(x+dx*.61,y+dy*.48,x+dx,y+dy,size*.61,ink*.9)
    }
    if(cell===1||cell===3||cell===6){
      // Broken, twisted strips separate into pale fibres along the grain.
      for(let j=0;j<7;j++){
        const x0=14+65*rng(),len=52+68*rng(),y0=23+60*rng()
        const rise=(rng()-.5)*26,bend=(rng()-.5)*17,size=1.9+4.2*rng()
        const ink=159+91*rng()
        for(let k=0;k<9;k++){
          const u=k/9,v=(k+1)/9
          const edge=(t:number)=>y0+rise*t+bend*Math.sin(t*3.14)
          const x=x0+len*u,X=x0+len*v,y=edge(u),Y=edge(v)
          const r=size*(.24+.76*Math.sin(Math.PI*v))
          stroke(x,y+2,X,Y+2,r+1,ink*.44)
          stroke(x,y,X,Y,r,ink*(.70+.26*rng()))
          stroke(x,y-r*.43,X,Y-r*.43,.78,ink*(.89+.26*rng()))
        }
      }
    }else{
      const sway=(rng()-.5)*27,rise=(rng()-.5)*20
      const axis=(t:number)=>55+rise*t+sway*Math.sin(t*3.4)
      for(let j=0;j<24;j++){
        const u=j/24,v=(j+1)/24,x=11+195*u,X=11+195*v,y=axis(u),Y=axis(v)
        const thick=3.8-2.7*u
        stroke(x,y+1.82,X,Y+1.82,thick+.6,79)
        stroke(x,y,X,Y,thick,186)
        stroke(x,y-.61,X,Y-.61,.73,240)
        if(j<2)continue
        for(const sign of [-1,1]){
          if(rng()<.15)continue
          const dx=6+9*rng(),dy=sign*(16+21*rng())*(1-.79*u*u)
          const ink=125+129*rng()
          stroke(x,y+1,x+dx,y+dy*.73,2.24,85)
          stroke(x,y,x+.47*dx,y+dy*.63,1.95,ink)
          stroke(x+.47*dx,y+dy*.63,x+dx,y+dy,1.27,ink*.88)
        }
      }
    }
  }
  // Fill transparent pixels with a midtone to preserve the fine tips at
  // walking distance while keeping their coverage strictly alpha-tested.
  for(let i=0;i<p.p.length;i+=4)if(!p.p[i+3]){
    p.p[i]=162;p.p[i+1]=151;p.p[i+2]=139
  }
  const map=p.map('needle-fall','cut')
  map.anisotropy=4
  return map
}

// Draw forked branchlets over a skeleton. An oblique needle fan reads both
// at eye height on a sapling and overhead looking into a large crown.
function bough(p: Paint, rng: () => number, x:number, y:number, X:number, Y:number, weight:number) {
  const dx = X - x, dy = Y - y
  const tone = 142 + 70*rng()
  const sag = Math.abs(dx)*(.08 + rng()*.12)
  let px = x, py = y
  const count = 8 + Math.floor(Math.abs(dx)/13)
  for (let i = 1; i <= count; i++) {
    const t = i/count, a = x + dx*t, b = y + dy*t - sag*4*t*(1-t)
    p.line(px, py, a,b, weight*(1.1-t*.78), shade(71, .89, .61))
    px = a; py = b
    const size = Math.abs(dx)*(.16+.22*rng())*(1.08-.77*t)
    const bias = (i%2 === 0 ? .78 : -.55) + .34*(rng()-.5)
    const bx = Math.sign(dx)*size*.63, by = size*bias
    const bud = tone * (.77 + .42*rng())
    p.line(a,b,a+bx,b+by,.4+weight*.46, shade(bud*.68,1.1,.74))
    for (let k = 1; k < 10; k++) {
      const u = k*.1, reach = (.05+.15*rng())*size + 1.5
      const sx = a+bx*u, sy = b+by*u
      const dot = bud*(.61+.38*u+.36*rng())
      p.line(sx,sy,sx+Math.sign(dx)*reach,sy+reach*(rng()*2.4-1.2),
        weight*.35+.44,shade(dot,1.09,.8))
    }
  }
}
// Nested sprays carry irregular clumps, each built from many short strokes.
// Shapes are independent of the research photographs.
function leaves(p:Paint, rng:()=>number, x:number,y:number,rx:number,ry:number, exposure:number) {
  const shadeValue=exposure*(.63+.5*rng())
  for (let i=0;i<10;i++) {
    const a=rng()*TAU, r=Math.sqrt(rng()), cx=x+rx*r*Math.sin(a), cy=y+ry*r*Math.cos(a)
    const m=shadeValue*(.71+r*Math.cos(a)*.26+.55*rng())
    const size=Math.max(.34,rx*.039)
    for (let j=0; j<14; j++) {
      const angle=rng()*TAU, t=Math.sqrt(rng())
      const X=cx+rx*t*.36*Math.cos(angle), Y=cy+ry*t*.41*Math.sin(angle)
      const hue=(m*(.63+.74*rng()))
      p.line(X,Y,X+size*3.1*Math.cos(angle),Y+size*2.5*Math.sin(angle),size*(.29+.83*rng()),shade(hue,1.05,.88))
    }
  }
}

function needles() {
  const p = new Paint(512,768), rng = randomStream(390)
  {
    let x=256, y=0
    for(let i=0;i<16;i++){
      const X=x+rng()*6-2, Y=y+46
      p.line(x,y,X,Y,4.2-i*.23,[94,81,58])
      x=X; y=Y
    }
    // The lower boughs droop under their own weight. Stagger branch heights
    // and hide most of the central stem behind overlapping needle clouds.
    for (let i=0; i<116; i++) {
      const u=i/116, y=u*657+73
      const dx=(i%2 ? -1 : 1)*(18+190*Math.pow(1-u,.63))*(.3+.7*rng())
      const X=257+dx, Y=y+Math.abs(dx)*(.61*rng()-.42)+7
      bough(p,rng,257,y,X,Y,.72+1.3*(1-u))
      const hue=167+32*rng()
      for(let j=0;j<5;j++){
        const k=rng(), span=(.59+.6*rng())*(.7+.3*k)*(1.07-.62*u)
        leaves(p,rng,257+dx*k,y+(Y-y)*k-15*rng(),span*34,span*29,hue)
      }
    }
  }
  return p.map('crown','cut')
}

/** A redwood lateral measured in local, normalized length. The main axis
 * ramifies into drooping side stems, each with short alternating combs of
 * needles. Sparse areas near the attachment expose the woody support. */
function feather() {
  const w=896,h=576
  const p=new Paint(w,h),rand=randomStream(47720)
  const stem=(t:number)=>[5+852*t,288+7*Math.sin(t*8.47)+9*Math.sin(t*3.5)]
  const needle=(x:number,y:number,theta:number,length:number,lit:number)=>{
    const dx=Math.cos(theta),dy=Math.sin(theta)
    p.line(x,y,x+dx*length,y+dy*length,.58+.36*rand(),shade(lit,.994+.13*rand(),.71+.18*rand()))
  }
  const comb=(x:number,y:number,theta:number,span:number,lit:number)=>{
    const dx=span*Math.cos(theta),dy=span*Math.sin(theta)
    p.line(x,y,x+dx,y+dy,.72,shade(lit*.66,1.11,.64))
    const number=Math.floor(span*.44)
    for(let j=0;j<number;j++){
      const f=j/number,k=1.-.61*f*f
      const length=(5+rand()*8)*k
      const turn=theta+(j%2?-1:1)*(.64+.77*rand())*(1.08-.4*f)
      needle(x+f*dx,y+f*dy,turn,length,lit*(.54+.69*rand()+.23*f))
    }
  }
  for(let i=0;i<51;i++){
    const [x,y]=stem(i/51),[X,Y]=stem((i+1)/51)
    p.line(x,y,X,Y,5.1*(1-i/51)+.56,shade(136+rand()*18,.81,.68))
  }
  for(let i=0;i<43;i++){
    const t=(i+.45*rand())/43
    const [x,y]=stem(t)
    const sign=i%2?-1:1
    const reach=(103+149*rand())*(1-.76*t*t)*(.47+.53*ease(0,.23,t))
    const tilt=sign*(.65+.68*rand())*(1.03-.37*t)
    const extent=Math.min(reach,(w-x-23)/Math.cos(tilt))
    const light=140+74*rand()
    let a=x,b=y
    for(let node=1;node<15;node++){
      const f=node/14
      const r=tilt*(1.-.23*f)
      const span=extent/14
      const u=a+span*Math.cos(r),v=b+span*Math.sin(r)
      p.line(a,b,u,v,1.54-f,shade(122+38*f,1.06,.73))
      const len=(18+52*rand())*(1.-.63*f)*(.69+.37*extent/199)
      for(const k of [-1,1]){
        if(node<3&&rand()<.53)continue
        comb(u,v,r+k*(.63+.79*rand()),len*(.71+.53*rand()),light*(.72+.44*rand()))
      }
      if(node===14)comb(u,v,r+.24*sign,26,light*1.08)
      a=u;b=v
    }
  }
  return p.map('redwood-needle-rows','cut')
}

/** Four independent branch skeletons. Each leader has its own taper, bare
 * sections and partly dead lower boughs. The outboard sprays are lighter
 * than the shaded wood. Empty space between tiers keeps the whorls visible
 * after mip filtering. Each instanced tree uses one quarter of this map. */
function woodlandCrown() {
  const tile=256, p=new Paint(tile*4,512)
  for(let cell=0;cell<4;cell++){
    const rng=randomStream(83194+cell*317)
    const foot=[.16,.33,.25,.11][cell],taper=[.72,.59,.87,.79][cell]
    const n=[24,17,19,27][cell],twist=[-.16,.11,.29,.05][cell]
    const axis=(u:number)=>tile*(cell+.5)+9*u*Math.sin(6*u+cell*2.3)
    for(let i=0;i<32;i++){
      const u=i/32,v=(i+1)/32
      p.line(axis(u),u*501,axis(v),v*501,4.6*(1-u)**.86+.53,shade(92+41*u,.81,.65))
    }
    for(let i=0;i<n;i++){
      const band=(i+.31*rng())/(n+.35), u=foot+band*(1-foot)
      const spread=(1.01-band)**taper
      const fan=1.04+.19*Math.sin(1.87*i+cell)
      for(let j=0;j<5;j++){
        const sign=(j+i)%2?1:-1
        if(j>1&&rng()<.32||i<n*.31&&rng()<.35)continue
        const level=u+(rng()-.5)*.021, x=axis(level), y=499*level
        const length=Math.min(94,100*spread*fan)*(j<2?.72+.28*rng():.16+.61*rng())+2
        const reach=length*sign
        const rise=length*(twist+.33*(band-.5)+.28*(rng()-.45))+band**4*5
        bough(p,rng,x,y,x+reach,y+rise,.72+.89*spread)
        if(i<2&&rng()<.45)continue
        const count=3+Math.round(length*.081)
        const light=146+39*rng()+13*band
        for(let k=0;k<count;k++){
          const d=(k+.19+.65*rng())/count
          const size=(5.4+7.1*rng())*(.27+.86*spread**.62)*(1.29-.53*d)
          const sag=length*.113*Math.sin(Math.PI*d)
          const tone=light*(.63+.48*d+.16*rng())
          leaves(p,rng,x+reach*d,y+rise*d-sag,size,size*(.43+.45*rng()),tone)
        }
      }
    }
    // Young leaders break through the cap of last season's whorls.
    // One damaged leader has a short, double tip.
    for(let i=0;i<16;i++){
      const y=475+1.77*i,x=axis(y/501)
      const width=1.8+(1-i/16)*(cell===1?12:7)
      const tip=(i%2?1:-1)*width
      p.line(x,y-2,x+tip,y+2,.61,shade(161,1.04,.77))
      leaves(p,rng,x+tip*.49,y+2,width*.68,3.5,185)
    }
  }
  return p.map('mature-stands','cut')
}

/** Multi-stem evergreen scrub at the bright forest margin. The lowest
 * inclined woody branches split near ground level and interlock. */
function thicket(){
  const p=new Paint(512,384),rng=randomStream(7203)
  const leavesAt:{x:number,y:number,r:number}[]=[]
  const twig=(x:number,y:number,angle:number,length:number,level:number)=>{
    const curl=angle+(rng()-.49)*.46
    const X=x+Math.sin(curl)*length,Y=y+Math.cos(curl)*length
    p.line(x,y,X,Y,.52+level*.68,shade(107+51*rng(),.91,.61))
    if(level===0||X<52||X>461||Y>306){
      leavesAt.push({x:X,y:Y,r:10+19*rng()})
      return
    }
    const turn=.26+.57*rng()
    for(const sign of [-1,1]){
      twig(X,Y,curl*.76+sign*turn,length*(.61+.33*rng()),level-1)
    }
    if(level===1&&rng()<.83)twig(X,Y,curl*.74,length*.71,0)
  }
  for(let i=0;i<11;i++){
    const u=i/10
    twig(152+192*u,0,(u-.5)*1.51,46+71*rng(),4)
  }
  leavesAt.sort((a,b)=>a.y-b.y)
  for(const {x,y,r} of leavesAt){
    for(let j=0;j<4;j++){
      const light=51+84*y/p.h+95*rng()**1.4
      leaves(p,rng,x+r*(rng()-.5),y+r*(rng()-.5),r,r*.84,light)
    }
  }
  return p.map('scrub','cut')
}

function laurel() {
  const p=new Paint(512,512), rng=randomStream(951)
  const buds:{x:number,y:number,r:number}[]=[]
  // Compound crotches and uneven oval clumps for the mixed hardwood margins.
  function fork(x:number,y:number,h:number,a:number,d:number) {
    const X=x+Math.sin(a)*h, Y=y+Math.cos(a)*h
    p.line(x,y,X,Y,.38+d*1.1,shade(96,.77,.55))
    if (!d || Math.abs(X-256)>157 || Y>380) {
      buds.push({x:X,y:Y,r:24+29*rng()})
      return
    }
    for (let j=-1;j<=1;j++) fork(X,Y,h*(.59+.3*rng()),a*.63+j*(.42+.77*rng())+.38*(rng()-.5),d-1)
  }
  fork(256,0,115,.06,4)
  buds.sort((a,b)=>a.y-b.y)
  for (const {x,y,r} of buds) {
    const tone=110+69*y/512+41*rng()
    for(let i=0;i<4;i++) leaves(p,rng,x+(rng()-.5)*45,y+(rng()-.5)*30,r,r*.83,tone)
  }
  return p.map('laurel','cut')
}
/** Airy oat panicles above a denser layer of curled narrow leaves.
 * Their ribs stay attached to the sloping culm all the way up the rachis. */
function wildOats() {
  const p = new Paint(624,640), rand = randomStream(431)
  for (let i = 0; i < 166; i++) {
    const foot = 82+461*rand(), lean = (foot-312)*.145+166*(rand()-.5)
    const seed = i%6 === 0
    const h = seed ? 235+361*rand()**.72 : 45+277*rand()**1.38
    const bend = 85*(rand()-.5)
    const tint = 139+89*rand()
    const stalk = (v:number)=>foot + lean*v*v + bend*v*(1-v)
    const w = seed ? .48 : .44+.75*rand()
    let x=foot,y=0
    for (let j=1;j<=10;j++) {
      const v=j/10, nx=stalk(v)
      const ny=seed?v*h:h*(v+.64*v*(1-v))
      p.line(x,y,nx,ny,w*(1.47-.98*v),shade(tint*(.83+.33*v),.965,.86))
      x=nx; y=ny
    }
    if(seed) {
      const count=5+Math.floor(rand()*5)
      for(let j=0;j<count;j++) {
        const sign=j%2?-1:1
        const v=1-j/count*.25, n=stalk(v), py=v*h
        const spread=sign*(4+j*(2.31+rand()))
        const rise=12+rand()*23, slope=lean/h
        const tx=n+spread+slope*rise,ty=py+rise
        const ink=shade(191+64*rand(),.98,.915)
        const hook=sign*(2+4*hash(i,j)),grain=3+4.7*hash(j+2,i)
        p.line(n,py,tx,ty,.36,shade(tint))
        p.line(tx,ty,tx+hook,ty-grain,1.26,shade(tint,.89,.69))
        p.line(tx,ty,tx+hook-.61,ty-grain,.72,ink)
        p.line(tx+hook,ty-grain,tx+hook*.94,ty-grain*2.34,.22,ink)
        if(rand()<.5)p.line(tx,ty,tx+hook*1.1,ty+7,.44,ink)
      }
    }
  }
  // Preserve straw colour under mip filtering without enlarging coverage.
  // Fully transparent texels would otherwise contribute black to the average.
  for(let i=0;i<p.p.length;i+=4) if(!p.p[i+3]){
    const light=155+86*i/p.p.length
    p.p[i]=light;p.p[i+1]=light*.97;p.p[i+2]=light*.86
  }
  return p.map('oat-panicles','cut')
}

/** Procedural PMREM for Low, plus the broad indirect tint in higher presets.
 *  On High and Cinematic the local cube provides the detailed reflections. */
function markerMaterial() {
  const sky = new T.Color(0xd8e2ec), meadow = new T.Color(0xebdaa9)
  const trees = new T.Color(0x203120), tint = new T.Color(), shadow = new T.Color()
  const env = new Paint(512,256).fill((u,v) => {
    const line = .527 + .046*field(u*22,1,22) + .032*field(u*64,1,64) + .013*field(u*192,0,192)
    const grain = field(u*135,v*98,135)
    tint.copy(meadow).multiplyScalar((.57+grain*.33+.26*field(u*17,v*19,17))*
      (.33+.67*ease(.405,.463,v)))
    tint.lerp(shadow.copy(trees).multiplyScalar(.75+grain*3.3),ease(.476,.506+.018*field(u*25,0,25),v))
    tint.lerp(sky,ease(line-.01,line,v))
    // Cool occlusion on the woodland-facing edges. The asymmetry gives
    // adjacent planes distinct reflection values even under overcast light.
    const glade = .54+.32*Math.sin(u*TAU*3)+.14*Math.cos(u*TAU*8)
    const shadowPole = 1-.63*ease(.69,.92,field(u*59,v*.74,59))
    tint.multiplyScalar((.36+.75*glade)*shadowPole*(.72+.48*field(u*14,v*7,14)))
    tint.lerp(trees,.28*(1-ease(.46,.53,v))*ease(.61,.81,field(u*29,2,29)))
    tint.convertLinearToSRGB()
    return [tint.r*255,tint.g*255,tint.b*255]
  }).map('meadow-surrogate','env')
  // Formed mirror sheet. The normal is the slope of a single continuous
  // height field, giving curved coherent highlights rather than speckles.
  const w=144, h=1440
  const foil=new Float32Array(w*h)
  for(let k=0;k<foil.length;k++){
    const u=k%w/w,v=Math.floor(k/w)/h
    const stress=.22+.78*field(u*3,v*16,3,16)
    foil[k]=.0041*field(u*2,v*11,2,11)+stress*(
       .0036*field(u*5,v*37,5,37)+.0011*field(u*8,v*104,8,104)
      +.00027*field(u*21,v*201,21,201)+.000046*field(u*44,v*401,44,401))
  }
  const waves = new Paint(w,h).fill((u,v) => {
    const i=Math.round(u*w),j=Math.round(v*h)
    const x=(foil[j*w+(i+w-1)%w]-foil[j*w+(i+1)%w])*(w/(2*plan.path.posts.width))
    const y=(foil[(j+h-1)%h*w+i]-foil[(j+1)%h*w+i])*(h/(2*(plan.path.posts.height+plan.path.posts.burial)))
    return [127.5+x*127.5,127.5+y*127.5,255]
  }).map('foil-undulation','normal')
  waves.anisotropy=4
  // Three's derivative tangent frame is scaled by the taller UV gradient.
  // Account for the aspect ratio of the extruded side faces.
  return new T.MeshStandardMaterial({
    color:0xffd889,metalness:.994,roughness:.041,envMap:env,envMapIntensity:1.98,
    normalMap:waves,normalScale:new T.Vector2(.91,.91*(plan.path.posts.height+plan.path.posts.burial)/plan.path.posts.width)
  })
}

class Surface {
  xyz: number[] = []
  uv: number[] = []
  color: number[] = []
  faces: number[] = []
  point(x:number, y:number, z:number, u:number, v:number, c:T.Color) {
    this.xyz.push(x,y,z); this.uv.push(u,v); this.color.push(c.r,c.g,c.b)
    return this.xyz.length/3-1
  }
  quad(a:number,b:number,c:number,d:number) { this.faces.push(a,b,c, a,c,d) }
  finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
    g.setIndex(this.faces)
    g.computeVertexNormals()
    return g
  }
}

// Each reflective face needs a flat normal. Four 4 mm folded corners
// and two closed end plates take 44 triangles per post. UVs preserve
// the measured width across the panels, including the narrow folds.
function markerGeometry(){
  const {width,height,burial}=plan.path.posts
  const b=width*.5,t=(height+burial)*.5,s=b-.004,h=t-.004
  const g=new Surface(),white=new T.Color(0xffffff)
  for(let k=0;k<4;k++){
    const c=[1,0,-1,0][k],d=[0,1,0,-1][k]
    const p=(x:number,y:number,z:number,u:number,v:number)=>g.point(c*x+d*z,y,c*z-d*x,u,v,white)
    const v=s/width+.5,r=.004/(height+burial)
    g.quad(p(-s,-h,b,1-v,r),p(s,-h,b,v,r),p(s,h,b,v,1-r),p(-s,h,b,1-v,1-r))
    g.quad(p(s,-h,b,v,r),p(b,-h,s,1,r),p(b,h,s,1,1-r),p(s,h,b,v,1-r))
    for(const sign of [-1,1]){
      const a=p(-s*sign,h*sign,b,1-v,1-r),o=p(s*sign,h*sign,b,v,1-r)
      const u=p(s*sign,t*sign,s,v,1),w=p(-s*sign,t*sign,s,1-v,1)
      g.quad(a,o,u,w)
      g.faces.push(o,p(b*sign,h*sign,s,1,1-r),u)
    }
  }
  for(const side of [-1,1]){
    const p=(x:number,z:number)=>g.point(s*x,t*side,-s*z*side,(x+1)*.5,(z+1)*.5,white)
    g.quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1))
  }
  return g.finish()
}

interface Stand extends GroveObstacle { h: number; ring: number; angle: number; moss: number }
interface Lamp { x:number; z:number; r:number; h:number; stem:number }
const tmp = new T.Object3D()
type Instance = { x:number; y:number; z:number; yaw:number; w:number; h:number; d:number; color?:T.Color; tip?:number; lean?:number; flex?:number }
const pose = (x:number,y:number,z:number,w=1,h=1,d=w,yaw=0,color?:T.Color):Instance => ({x,y,z,w,h,d,yaw,color})

function instances<M extends T.Material>(root:T.Group, name:string, geometry:T.BufferGeometry, material:M, rows:Instance[]) {
  const m = new T.InstancedMesh(geometry,material,rows.length)
  m.name = 'GROVE/' + name
  rows.forEach((r,i) => {
    tmp.position.set(r.x,r.y,r.z)
    tmp.scale.set(r.w,r.h,r.d)
    tmp.rotation.set(r.tip ?? 0, r.yaw, r.lean ?? 0,'YXZ')
    tmp.updateMatrix()
    m.setMatrixAt(i,tmp.matrix)
    if (r.color) m.setColorAt(i,r.color)
  })
  m.instanceMatrix.needsUpdate = true
  if (m.instanceColor) m.instanceColor.needsUpdate = true
  m.computeBoundingSphere()
  root.add(m)
  return m
}

function stemGeometry(phase:number, ring:boolean, top:number) {
  const s = new Surface()
  const rows = [
    [-.33,1.64],[.04,1.45],[.34,1.18],[1.08,1.04],[1.94,1],
    [2.76,.978],[3.11,.967],[3.34,.96],[4.45,.943],[7,.9],
    [11,.82],[17,.66],[23,.49],[30,.25],[37,.045]
  ]
  const count = 28
  const tint = new T.Color()
  for (let k=0; k<rows.length; k++) {
    const [level,rad] = rows[k]
    const y = level < 3.35 ? level : 3.35+Math.pow((level-3.35)/33.65,.85)*(top-3.35)
    const glow = ring ? Math.exp(-Math.pow((y-2.55)/1.04,2)) : 0
    // The underside emits into the lower half-space. A warmer, weaker
    // return reaches the bark and flared foot below the bright collar.
    const spill = ring ? ease(-.32,.91,y)*(1-ease(2.38,3.54,y)) : 0
    for (let j=0; j<=count; j++) {
      const a = j/count*TAU
      const ridges = Math.cos(a*7+phase+.16*y)*.053 + Math.sin(a*4-.083*y)*.04
      const flare = Math.pow(.5+.5*Math.sin(a*5+phase),3)*(1-ease(-.36,.88,y))
      const radius = rad*(1+ridges + .37*flare)
      const x = radius*Math.cos(a) + .22*ease(1,24,y)*Math.sin(y*.25 + phase)
      const z = radius*Math.sin(a) + .49*ease(1,33,y)*Math.cos(phase)
      const m = (.29+.48*ease(0,1.2,y))*(1.0+2.3*ridges)*(1-.56*ease(3.2,7,y))
      tint.setRGB(m + glow*.91+spill*.46,m + glow*.73+spill*.22,m + glow*.48+spill*.061)
      const i = s.point(x,y,z,j/count*2+.024*Math.sin(y*.73+phase),y/2.22 + phase,tint)
      if (j && k) s.quad(i-count-2,i-1,i,i-count-1)
    }
  }
  const g = s.finish()
  // Smooth the angular seam while preserving the independent UVs.
  const n = g.attributes.normal
  for (let k=0; k<rows.length; k++) {
    const first = (count+1)*k, last=first+count
    const avg = new T.Vector3().fromBufferAttribute(n,first)
      .add(new T.Vector3().fromBufferAttribute(n,last)).normalize()
    n.setXYZ(first,avg.x,avg.y,avg.z); n.setXYZ(last,avg.x,avg.y,avg.z)
  }
  return g
}

function crossed(count: number, base: number, tip: number, bend = 0) {
  const s = new Surface(), dark = new T.Color(base,base,base), pale = new T.Color(tip,tip,tip)
  for (let j = 0; j < count; j++) {
    const a = j*Math.PI/count
    const x = Math.cos(a)*.5, z = Math.sin(a)*.5
    const start = s.point(-x,0,-z,0,0,dark)
    s.point(x,0,z,1,0,dark)
    s.point(x+z*bend,1,z-x*bend,1,1,pale)
    s.point(-x+z*bend,1,-z-x*bend,0,1,pale)
    s.quad(start,start+1,start+2,start+3)
  }
  return s.finish()
}

function sapling() {
  const s = new Surface(), rng=randomStream(8814), forks=randomStream(3223)
  const brown = new T.Color(1.18,.87,.53), tint = new T.Color()
  let last = -1, x=0, z=0
  for (let i=0; i<=21; i++) {
    const t=i/21
    const radius=.009*(1-t*.94)
    x+=.006*(rng()-.41); z+=.003*(rng()-.48)
    // The four trunk vertices sample the opaque main stem of the branch map.
    const start=s.xyz.length/3
    for (let k=0; k<4; k++) {
      const a=TAU*k/4
      s.point(x+radius*Math.cos(a),t,z+radius*Math.sin(a),8.5/896,289.5/576,brown)
    }
    if(last>=0) for(let k=0;k<4;k++) s.quad(last+k,start+k,start+(k+1)%4,last+(k+1)%4)
    last=start
    if (t<.14) continue
    const a=i*2.39996+.71*(rng()-.5), c=Math.cos(a), b=Math.sin(a)
    const len=(.24+.42*rng())*(1.34-t)
    const slope=(rng()-.42)*.213
    const width=len*(.19+rng()*.19)
    const up=width*(.16+.78*rng())
    const k=.58+t*.49
    tint.setRGB(k,k,k*.84)
    const j=s.point(x-b*width,t-up,z+c*width,0,0,tint)
    const drop=.106*len
    s.point(x+c*len*.53-b*width,t+.51*slope-up-drop,z+b*len*.53+c*width,.5,0,tint)
    s.point(x+c*len-b*width,t+slope-up,z+b*len+c*width,1,0,tint)
    tint.multiplyScalar(1.46)
    s.point(x+c*len+b*width,t+slope+up,z+b*len-c*width,1,1,tint)
    s.point(x+c*len*.53+b*width,t+.51*slope+up-drop,z+b*len*.53-c*width,.5,1,tint)
    s.point(x+b*width,t+up,z-c*width,0,1,tint)
    s.quad(j,j+1,j+4,j+5)
    s.quad(j+1,j+2,j+3,j+4)
    // Side shoots occupy a different plane from the parent branch. Their
    // bases sit on the central fold, leaving daylight between moving tips.
    for(const sign of [-1,1]){
      const q=a+sign*(.53+.67*forks()),f=Math.cos(q),g=Math.sin(q)
      const span=len*(.25+.32*forks())
      const reach=sign<0?.32:.56
      const lift=span*(.62*forks()-.21), roll=(forks()-.49)*.73
      const attach=slope*reach-drop*(1.-Math.abs(2*reach-1))
      const point=(u:number,v:number,m:number)=>{
        const w=v*span*.30
        const X=c*len*reach+u*span*f-g*w
        const Z=b*len*reach+u*span*g+f*w
        tint.setRGB(k*m*(.89+.21*u),k*m,k*m*.83)
        return s.point(x+X,t+attach+lift*u+roll*w,z+Z,u,(v+1)*.5,tint)
      }
      const anchor=point(0,-1,.91)
      point(1,-1,1.24); point(1,1,1.42); point(0,1,1.03)
      s.quad(anchor,anchor+1,anchor+2,anchor+3)
    }
  }
  return s.finish()
}

/** The serrated margin follows the central vein. Small tributaries curve
 * from that vein towards each tooth. The stem uses one opaque midpoint. */
function leafletSkin(fern:boolean) {
  const p=new Paint(256,112)
  for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
    const u=(i+.5)/p.w,v=(j+.5)/p.h*2-1
    const rib=v-(.047*Math.sin(5.87*u)+.02*Math.sin(11.08*u))*Math.sin(Math.PI*u)
    const side=Math.abs(rib)
    const veins=(u-(fern?.184:.112)*side**1.29)*(fern?15:11)+(rib<0?.1:.5)
    const tooth=veins-Math.floor(veins)
    const axis=Math.min(u/.49,(1-u)/.51)
    const curve=fern?.043+.84*Math.sin(Math.PI*u**.74)**.56:axis*(.93-.25*axis**2.95)
    const width=curve*(.91+.09*tooth+.044*field(u*28,v*2))
    const close=Math.min(tooth,1-tooth)
    const shade=177+33*field(u*16,v*5)+24*field(u*67,v*12)
      +32*(1-ease(0,.104,close))+36*(1-ease(0,.045,side))+7*hash(i,j)
    const index=4*(j*p.w+i)
    p.p[index]=shade*(.97+.05*u)
    p.p[index+1]=shade
    p.p[index+2]=shade*.97
    p.p[index+3]=255*ease(-.013,.012,width-side)
  }
  return p.map(fern?'fern-pinna':'hazel-leaf','cut')
}

/** Position along each central stalk sets the length, dip and spread
 * of paired leaflets. The pointed tips taper into the stalk. */
function fern() {
  const s = new Surface(), rng=randomStream(2027)
  const green = new T.Color()
  for (let j = 0; j < 9; j++) {
    const a=j*TAU/9 + .44*rng(), L=.43+.35*rng(), rise=.42+.27*rng()
    const curl=.087*(hash(j,14)-.49)
    const stem = (t:number, across:number, col:number,u=.48,v=.5) => {
      const out = L*t, side=across+t*t*.04+curl*t*t*t
      green.setRGB(col*.85, col*1.18, col*.54)
      return s.point(out*Math.sin(a)+side*Math.cos(a),
        rise*(1.74*t-1.08*t*t)-Math.abs(across)*.27+curl*across*4,
        out*Math.cos(a)-side*Math.sin(a),u,v,green)
    }
    let l=stem(0,-.005,.14), r=stem(0,.005,.14)
    for (let k=1; k<=12; k++) {
      const t=k/12, leaf = .015+(.078+.03*rng())*Math.sin(Math.PI*t**1.4)
      const u=.24+.56*t
      const nl=stem(t,-.006,u*.6), nr=stem(t,.006,u*.6)
      s.quad(l,r,nr,nl)
      for (const sign of [-1,1]) {
        const root=t-(sign<0?.036:.058)
        const tip=root+.063+.052*hash(k,j+sign)
        const reach=sign*leaf*(.82+.25*hash(k+sign,j))
        const width=.027*ease(-.2,.34,t)*(1.18-.71*t)
        const base=stem(root-width,0,u*.65,0,0)
        stem(root+width,0,u*.73,0,1)
        stem(tip+width*.67,reach,u*1.35,1,1)
        stem(tip-width*.91,reach,u*1.08,1,0)
        s.quad(base,base+1,base+2,base+3)
      }
      l=nl; r=nr
    }
  }
  return s.finish()
}

function layout({start,halfWidth,depth}:GroveOptions) {
  const trees:Stand[] = [], markers:GroveObstacle[] = [], lamps:Lamp[] = []
  // Keep the bends, anchor trees and grove edge at a fixed distance
  // from the walker while testing longer clearings.
  const edge = start - 25.38
  const rng = randomStream(1701)
  // Trunk X, distance along the approach from the start, radius and
  // diffuser height over the local soil, in metres. A lower collar
  // catches the adjacent thicket while the opposite one clears it.
  const anchors = [
    [-2.56,-4.9,.53,3.36],[3.5,-4.86,.64,2.76],[-6.36,-7.6,.42,3.09],
    [-4.58,-10.8,.51,3.45],[5.64,-10.68,.46,3.26],[3.13,-14.7,.346,2.87],
    [-1.93,-12.75,.363,3.05],[6.46,-15.66,.5,2.83],[-8.48,-18.11,.48,3.07],
    [9.57,-18.1,.44,2.78],[-11.17,-23,.46,2.94],[13.33,-22.12,.50,2.82],
    [5.79,-.12,.50,3.43],[-5.07,2.59,.50,2.83],[2.65,4.1,.61,3.44],
    [-2.52,7.11,.54,3.26],[5.38,9.44,.57,3.19],[-4.6,12.5,.67,3.5],
    [2.3,14.2,.52,2.86],[-1.83,18.8,.66,2.93],[-8.31,7.43,.65,2.93],
    [8.70,-7.20,.41,3.04],[-8.84,-2.68,.57,3.13],[9.89,3.10,.59,2.73]
  ]
  function addTree(x:number,z:number,r:number,mount?:number) {
    // Keep each tree's seed allocation and original exclusion radius
    // independent of the collar height and final rim diameter.
    const natural=.91+.21*rng()
    const h=mount ? mount/3.09 : natural, ring=mount ? Math.min(1.8,.64+r*1.64) : 0
    const id='GROVE/TRUNK/'+pad(trees.length)
    trees.push({id, x,z,r,h,ring,angle:rng()*TAU,moss:rng()})
    if (mount) lamps.push({x,z,r:ring,h:mount,stem:r})
  }
  for (const [x,d,r,h] of anchors) addTree(x,start+d,r,h)
  for (let i=0; i<445; i++) {
    const x = (rng()-.5)*54, z = edge - 3 + rng()*(start-edge+35)
    const r = .21 + rng()**1.33*.66
    if (Math.abs(x) < 1.56+r && z < start+16) continue
    if (z < edge+9 && Math.abs(x) < 9+(edge+9-z)*.82) continue
    if (trees.some(t => (t.x-x)**2+(t.z-z)**2 < (Math.max(t.r,t.ring)+r+1.39)**2)) continue
    addTree(x,z,r)
  }
  // Carry the western fringe farther round the clearing. The halo
  // stand keeps its measured relative spacing along the footpath.
  for(const t of trees){
    if(t.ring||t.x>=-11||t.z>=edge+9)continue
    const margin=ease(11,19,-t.x)*(1-ease(edge,edge+9,t.z))
    t.x-=9*margin
    t.z+=8*margin
  }
  // Narrow a few collars after spacing the stand so their ellipses
  // remain distinct even where the lamps overlap in perspective.
  lamps.forEach((lamp,i)=>{
    const tree=trees[i]
    tree.ring*=.90+.10*tree.moss
    lamp.r=tree.ring
  })
  const {XZ,collision}=plan.path.posts
  XZ.forEach(([x,z],i) => markers.push({id:'GROVE/PILLAR/'+pad(i),x,z,r:collision}))

  // Leave the promenade flat. Its shoulders rise into a leaf-covered bank.
  const radius = halfWidth + 32
  // A tongue of open grass reaches back along the west bank in GR02H.
  // The opposite side is steeper, with a mature stand closer to the trail.
  const westOpening=(x:number,z:number)=>ease(6,22,-x)*(1-ease(32,53,-x))*ease(-11,23,z)*(1-ease(edge+6,edge+24,z))
  // A shallow clearing rises again behind the bunker. Leave the
  // near grade and all casting contacts fixed at their shared datum.
  const rearMeadow=(x:number,z:number)=>ease(depth+15,depth+53,-z)*(1-ease(depth+66,depth+101,-z))*(1-ease(71,121,Math.abs(x)))
  const forest = (x:number,z:number) => {
    const rear = z < -depth*.5
    const wide=22*ease(-74,-28,z)*(1-ease(18,42,z))
    const d = Math.sqrt((x/(radius+(rear?20:0)+wide))**2 + ((z+depth*.5)/(rear ? 100 : edge+depth*.5))**2)
    return ease(.92,1.16,d+.16*(field(x*.067,z*.082)-.5)-.21*westOpening(x,z)-.55*rearMeadow(x,z))
  }
  // The bends, litter drift and clustered tree coordinates are a
  // local planting plan, originally drawn with the walker at metre 54.
  const toStand=(z:number)=>z+54-start
  const path = (z:number) => .258*Math.sin(toStand(z)*.34) + .23*Math.sin(toStand(z)*.171)
  // The tread wanders inside the clear strip. This describes wear in the
  // soil. Planting density and body clearance still follow the wider path.
  const tread = (z:number) => path(z) + ease(edge,edge+10,z)*
    (.64*Math.sin((toStand(z)-47)*.246)+.33*Math.sin((toStand(z)-42)*.48))
  const height = (x:number,z:number) => {
    const slope = ease(6.25,15,Math.abs(x)), beyond=ease(start+14,start+28,z)
    const bump = (field(x*.65,z*.67)-.5)*.044 + (field(x*2.1,z*1.8)-.5)*.018
    const rise = forest(x,z)*(.52+field(x*.081,z*.063)*2.24 + field(x*.23,z*.22)*.61)
    const bank = Math.max(slope,beyond)
    // A shoulder on one side and a much lower fold on the other carry
    // the growth on either side of the walk. Begin outside the full 12 m
    // level envelope, including interpolation across the coarse cell edges.
    const woods=ease(edge+1,edge+15,z)*(1-ease(start+16,start+39,z))
    const shelf=ease(6.34,12.7,Math.abs(x))*(1-ease(13,28,Math.abs(x)))
    const pocket=field(x*.16+.08*z,z*.095)
    const flank=woods*shelf*(x>0 ? 1.02+1.24*pocket : .24+.49*pocket)
    const returnBank=ease(start+14.6,start+22.5,z)*(1-ease(start+24,start+42,z))
      *(1-ease(7,19,Math.abs(x)))*(.68+1.2*field(x*.1,z*.12))
    // A shallow saddle behind the spine, then two forested slopes. Keep
    // the rise clear of the cast plinth. The far bank bends around the
    // meadow and carries several generations of smaller, overlapping trees.
    const skirt=ease(depth+15,depth+60,-z)
    const ridge=skirt*(3.8+3.6*field(x*.033,z*.029))
      + ease(depth+42,depth+102,-z)*(21+8*field(x*.017,z*.022))
    const arc=Math.hypot(.77*x,z+124)
    const farRise=ease(227,293,arc)*ease(2,70,z)
    const shoulder=farRise*(40+8*field(x*.012,z*.018)+6*field(x*.033,z*.019)-13*ease(-24,137,x))
    // The rear and side views meet the concrete at different heights.
    // Rise only behind the lip, returning to the original distant hills
    // beyond the rear casting. The approach and walking axis stay level.
    const rearGrade=plan.bunker.grade*Math.max(0,-z)*(1-ease(depth+20,depth+53,-z))
      *(1-ease(26,63,Math.abs(x)))
    return -.005 + bump*(.14+.86*bank) + bank*rise*(x<0 ? 1 : .57) + flank + returnBank + ridge + shoulder + rearGrade+(8.15+1.75*field(x*.032,z*.041))*rearMeadow(x,z)
  }
  // Open grassland gives way to saplings, then larger stands deeper in the
  // woods. The side groups retain tall crowns. Every view uses these same trees.
  const crownTop = (x:number,z:number) => {
    if(z>start+84)return 35
    if (z < edge-7) return 40
    // Young leaders on the central rise. Outside the low swale older
    // stands quickly reach over 30 m. One envelope serves every camera.
    const shoulder=ease(27.8,42,Math.abs(x)+.125*z)
    const age=field(x*.113,z*.109)
    const patch=ease(28,40,z)*(1-ease(57,78,z))
    const flank=patch*(ease(11,21,x)*(2.34+6.8*age)-1.92*ease(5,17,-x))
    const ageZ=z-(start-54)*(.712+.25*ease(0,11,-x))*(1-ease(start-7,start+16,z))
    const fringe=Math.max(6.91,ageZ*(.176+.041*age)+.97+flank)
    const height=fringe+shoulder*(18+8*age)
    return Math.min(40,height*(1-.51*westOpening(x,z)))
  }
  return {trees,markers,lamps,edge,forest,path,tread,height,crownTop}
}
type Layout = ReturnType<typeof layout>

/** A light field on the forest floor combines cool canopy cover, warm pools
 * beneath fixtures, contact shadows at planted objects and clear meadow sun.
 * The same field tints blades, cutout clumps, and stones so grass stays grounded. */
function fieldShadow(x:number,z:number,edge:number,filtered=field((x+.67*z)*.123,z*.041),lace=field(x*.33,z*.41)*.71 + field(x*1.24,z*.86)*.29){
  const margin=x+.166*Math.min(26,z)+1.06*Math.sin(z*.381)+1.05*Math.sin(z*.837+.4)+8.4*(filtered-.5)+5.86*(lace-.5)
  return ease(-.8,8.3,margin)*ease(-12,4,z)*(1-ease(edge-7,edge+2,z))
}
function lightField({trees,markers,forest,edge}:Layout) {
  const close = trees.filter(t => Math.abs(t.x)<18 && t.z<edge+54)
  return (x:number,z:number) => {
    const f = forest(x,z)
    const filtered = field((x+.67*z)*.123,z*.041)
    const lace = field(x*.33,z*.41)*.71 + field(x*1.24,z*.86)*.29
    const gap = ease(.38,.73,filtered*.69 + lace*.31)
    let occlusion = 1, pool = 0
    if (z > edge-6 && z < edge+56 && Math.abs(x)<21) {
      for (const t of close) {
        const dx=t.x-x, dz=t.z-z
        if (Math.abs(dx)>4 || Math.abs(dz)>4) continue
        const d=dx*dx+dz*dz
        occlusion *= .31+.69*ease(t.r*t.r,2.4+t.r,d)
        if(t.ring){
          // Circular emitter with a short umbra at the stem. Lower
          // collars cast a tighter, brighter pool on the surrounding duff.
          const spread=t.h*t.h
          const halo=1-ease(.58*t.ring*t.ring,15.6*spread,d)
          pool+=.59*halo*halo/spread
        }
      }
    }
    if (z < edge+1 && z>0 && Math.abs(x)<14) {
      for (const t of markers) occlusion *= .19+.81*ease(.015,.21,(t.x-x)**2+(t.z-z)**2)
    }
    const front = 1-.38*(1-ease(-2,2.6,z+.5*(lace-.5)))
    // GR02 has a broad cool patch crossing the field diagonally, with
    // long, broken margins. Fold its low-frequency extent into the same
    // illumination field used by stalks and ground. This soft term is
    // separate from occlusion cast by individual planted trees.
    const east=fieldShadow(x,z,edge,filtered,lace)
    const rear=ease(8,31,Math.abs(x))*(1-ease(-41,0,z))*(1-ease(69,95,-z))
    const grassPatch=field(x*.087,z*.172)
    const dapple=ease(3,14,-x)*ease(-27,-3,z)*(1-ease(edge-7,edge+7,z))
    const penumbra=.44+.44*ease(.023,.71,filtered*.72+lace*.28)
    const rearSun=1+.49*ease(26,77,-z)*ease(8,32,Math.abs(x))*(1-ease(99,142,-z))
    const sun=rearSun*(.568+.412*gap+.11*lace+.17*grassPatch)*(1-.962*east)
      *(1-.18*rear*(1-gap))*front*(1-dapple*(1-penumbra*penumbra))
    const returnShade=1-.59*ease(edge+29,edge+45,z)
    const shadow=(.23 + .31*gap + .15*lace)*returnShade + pool
    // Contact at the two long walls and the foot of the tapered rear return.
    const walls=Math.max(0,Math.abs(x)-20,-54-z,z)
    const heel=Math.max(0,Math.abs(x)-plan.bunker.footHalf,-plan.bunker.depth-plan.bunker.taper-z,z+plan.bunker.depth)
    const base=.27+.73*ease(0,3.1,Math.min(walls,heel))
    return (sun*(1-f)+shadow*f)*occlusion*(z<0?base:1)
  }
}

// UV1 spans the clearing and the lower reaches of the tree line. The
// two channels follow the actual planting, independent of the repeating
// forest-floor maps on UV0. Shape is in metres before rasterizing.
const coverSize=256,coverX=128,coverZ=coverSize-plan.path.end-5
function canopyOcclusion(groups:Instance[][]) {
  const scale=3,n=coverSize*scale
  const pixels=new Uint8Array(n*n*2).fill(255)
  const span=Math.hypot(solarVector.x,solarVector.z)
  const dx=-solarVector.x/Math.max(span,1e-6),dz=-solarVector.z/Math.max(span,1e-6)
  const projected=.77*span/Math.max(solarVector.y,.16)
  for(const rows of groups)for(const {x,z,h,w} of rows){
    if(Math.abs(x)>108||z< -148||z>plan.path.spawn||z> -8&&Math.abs(x)<30)continue
    const ox=(x+coverX)*scale-.5,oz=(z+coverZ)*scale-.5
    const radius=scale*Math.min(12,.68*w+.52)
    const length=scale*Math.min(28,projected*h)
    const endX=ox+dx*length,endZ=oz+dz*length
    const x0=Math.max(1,Math.floor(Math.min(ox,endX)-radius)),x1=Math.min(n-2,Math.ceil(Math.max(ox,endX)+radius))
    const z0=Math.max(1,Math.floor(Math.min(oz,endZ)-radius)),z1=Math.min(n-2,Math.ceil(Math.max(oz,endZ)+radius))
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const s=i-ox,t=j-oz,index=(j*n+i)*2
      const d2=(s*s+t*t)/(radius*radius)
      const contact=1-ease(0,1,d2)
      // The clearest roots get a tight umbra. Larger stands have a broad
      // overlapping penumbra in the fixed daylight direction. The latter
      // affects only direct light, and cannot darken already shaded soil.
      const local=.48*contact+.43*(1-ease(0,.158,d2))
      const u=clamp((s*dx+t*dz)/Math.max(length,1e-6))
      const a=s-dx*length*u,b=t-dz*length*u
      // Live shadows cover the path even when a low sun projects a
      // distant canopy all the way from the meadow's outer margin.
      const fringe=ease(6,16,Math.max(Math.abs((i+.5)/scale-coverX),coverZ-(j+.5)/scale))
      const sun=fringe*(1-ease(.055,1,(a*a+b*b)/(radius*radius*(.23+.47*u))))
      pixels[index]=Math.min(pixels[index],255-199*local)
      pixels[index+1]=Math.max(23,pixels[index+1]*(1-.74*sun))
    }
  }
  const cover=new T.DataTexture(pixels,n,n,T.RGFormat)
  cover.name='GROVE/under-canopy'
  cover.channel=1
  cover.generateMipmaps=true
  cover.minFilter=T.LinearMipmapLinearFilter
  cover.magFilter=T.LinearFilter
  cover.needsUpdate=true
  return cover
}

function terrain({halfWidth,depth,start}:GroveOptions, l:Layout, light:ReturnType<typeof lightField>, mats:GroveMaterials) {
  // Densify the continuous mesh just where the viewer can inspect ground details.
  const axis = (spans:number[][]) => {
    const values:number[] = []
    for (const [a,b,step] of spans) {
      const n = Math.ceil((b-a)/step)
      for (let i=0; i<n; i++) values.push(a+i*(b-a)/n)
    }
    values.push(spans[spans.length-1][1])
    return values
  }
  const e = halfWidth-3.72
  const X = axis([[-284,-168,24],[-168,-49,9],[-49,-e,2.94],[-e,-12,2.65],[-12,-8,.83],[-8,8,.392],[8,12,.83],[12,e,2.65],[e,49,2.94],[49,168,9],[168,284,24]])
  const Z = axis([[-297,-162,22],[-162,-depth+.25,5.9],[-depth+.25,-.16,3.8],[-.16,start+18,.57],[start+18,start+36,2.6],[start+36,164,8],[164,264,22]])
  const s = new Surface(), row=X.length, pathData:number[]=[],coverUv:number[]=[]
  const meadow = new T.Color(0xb4aa84), gravel = new T.Color(0xecd4a5)
  const forest = new T.Color(0x8a6041), trodden = new T.Color(0xa77b50), c=new T.Color(), c2=new T.Color()
  Z.forEach((z,j) => X.forEach((x,k) => {
    const f=l.forest(x,z), grime=field(x*2.4,z*1.68), d=Math.abs(x-l.tread(z))
    const width=f*(field(z*.26,21)-.5)
    const track = ease(-1,0,z)*(1-ease(.39+f*.27+.42*width,.87+f*.76+.65*width,d+.38*(grime-.5)))
    pathData.push(f,track,grime)
    coverUv.push((x+coverX)/coverSize,(z+coverZ)/coverSize)
    const hill=ease(start+9,start+54,z)+ease(116,149,-z)
    const i=s.point(x,l.height(x,z),z,x/2+.076*Math.sin(.89*z),z/2+.058*Math.sin(.74*x),c.copy(meadow).lerp(forest,f)
      .lerp(c2.copy(gravel).lerp(trodden,f),track)
      .multiplyScalar(light(x,z)*(.55+.49*grime+.38*field(x*.53,z*.63))*(1-.73*hill*f)))
    if (!k || !j) return
    // Never carry the ground mesh under the building through the isolation chamber.
    if (x > -e && x <= e && z > -depth+.25 && z <= -.16) return
    s.quad(i-row-1,i-1,i,i-row)
  }))
  const ground = s.finish()
  ground.setAttribute('grovePath',new T.Float32BufferAttribute(pathData,3))
  ground.setAttribute('uv1',new T.Float32BufferAttribute(coverUv,2))
  const floor = new T.Mesh(ground,mats.terrain(duff()))
  floor.name = 'GROVE/FLOOR'
  floor.receiveShadow = true
  // Far from the walk the terrain grid is coarser than the analytical
  // hills. Root the margins to the actual triangle, including its diagonal.
  const bracket=(values:number[],p:number)=>{
    let a=0,b=values.length-1
    while(b-a>1){
      const middle=(a+b)>>1
      if(values[middle]<p)a=middle
      else b=middle
    }
    return a
  }
  const points=ground.attributes.position
  const sample=(x:number,z:number)=>{
    const i=bracket(X,x),j=bracket(Z,z),k=j*row+i
    const u=(x-X[i])/(X[i+1]-X[i]),v=(z-Z[j])/(Z[j+1]-Z[j])
    return points.getY(k)*(1-Math.max(u,v))+points.getY(k+row+1)*Math.min(u,v)
      + points.getY(k+(u>v?1:row))*Math.abs(u-v)
  }
  return {floor,sample}
}

function luminousRings(group:T.Group, {lamps,height}:Layout) {
  const all:Instance[] = [], stays:Instance[] = []
  for (const p of lamps) {
    const y = p.h+height(p.x,p.z)
    all.push(pose(p.x,y,p.z,p.r,p.r,p.r))
    for (let j=0; j<3; j++) {
      const a = j*TAU/3 + p.z
      const dist=(p.r+p.stem*.8)*.5
      stays.push(pose(p.x+dist*Math.cos(a),y+.008,p.z-dist*Math.sin(a),p.r-.78*p.stem,.012,.009,a))
    }
  }
  // Horizontal rings, denser warm filament and a limited, local halo. The
  // corresponding floor and bark receive their own separately evaluated spill.
  const shell = (target:T.Group, size:number, material:T.Material, id:string) => {
    const torus = new T.TorusGeometry(1,size,4,56).rotateX(Math.PI*.5)
    return instances(target,id,torus,material,all)
  }
  const filament=new T.MeshBasicMaterial({color:new T.Color().setRGB(7.3,4.65,2.31)})
  shell(group,.0095,filament,'HALO/DIFFUSER')
  // A thin solid upper reflector shades the canopy. Its mounting detail is
  // inferred from the exposed diffuser and dark edge in GR08 and GR09.
  const rim = new T.RingGeometry(.957,1.043,64).rotateX(-Math.PI*.5).translate(0,.0115,0)
  instances(group,'HALO/REFLECTOR',rim,new T.MeshStandardMaterial({
    color:0x211f18,metalness:.42,roughness:.54,side:T.DoubleSide
  }),all)
  // A soft falloff across the tube rather than a stack of hard-edged shells.
  const haze = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
      varying float density;
      void main(){
        vec4 p = modelViewMatrix * instanceMatrix * vec4(position,1.);
        vec3 n = normalize(normalMatrix * normal);
        density = clamp(dot(n,normalize(-p.xyz)),0.,1.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float density;
      void main(){
        float c=clamp(density,0.,1.);
        float glow=.15*pow(c,5.) + .062*pow(c,1.7);
        gl_FragColor=vec4(1.,.66,.29,glow);
      }`
  })
  instances(group,'HALO/SPILL',new T.TorusGeometry(1,.129,6,48).rotateX(Math.PI*.5),haze,all)
  instances(group,'HALO/STAY',new T.BoxGeometry(),new T.MeshStandardMaterial({
    color:0x231d16,metalness:.71,roughness:.46
  }),stays)
}

function redwoods(group:T.Group,fine:T.Group,l:Layout,opts:GroveOptions,mats:GroveMaterials,ground:ReturnType<typeof terrain>) {
  const rng=randomStream(1991), needle=needles(), spray=feather()
  const stages=[6.9,8.5,10.3,12.3,14.6,17.7,22.3,30.4]
  const trunks:Instance[][]=Array.from({length:stages.length+1},()=>[])
  const minor:Instance[]=[],crowns:Instance[]=[],branches:Instance[]=[],saplings:Instance[]=[]
  const limbs:Instance[]=[], whorl=randomStream(34026)
  // Three longitudinal segments on the folded needle surface. Sample that
  // same piecewise midrib for supporting stems and each secondary branch.
  const midrib=(u:number)=>-.095*Math.sin(Math.PI/3)*Math.min(1,3*u,3*(1-u))
  const leader=randomStream(66237)
  const pineColor=() => new T.Color(0x263f3b).lerp(new T.Color(0x666947),rng()*.83)
  const high=new T.Color(0x7a9278)
  const tintDark=new T.Color(0x243c37),tintLight=new T.Color(0x748356)
  const euler=new T.Euler(),fork=new T.Vector3()
  for(const t of l.trees){
    const y=l.height(t.x,t.z),bright=.57+t.moss*.57
    const warm=new T.Color(bright*1.13,bright*(1.08+t.moss*.11),bright*(.94+t.moss*.21))
    let height=Math.max(6.64,l.crownTop(t.x,t.z)*(.93+.07*t.moss)-y*.48)
    const detailed=t.ring>0||Math.abs(t.x)<9&&t.z<opts.start+21
    if(detailed){
      const n=t.ring?stages.reduce((b,h,i)=>h*t.h<height+.48?i:b,0):stages.length
      const scale=t.ring?t.h:height/37
      trunks[n].push(pose(t.x,y,t.z,t.r,scale,t.r,t.angle,warm))
      height=scale*(stages[n]??37)
    }else{
      const len=height*.847
      minor.push(pose(t.x,y+len*.5-.13,t.z,t.r,len,t.r,t.angle,warm.multiplyScalar(.71)))
    }

    // The bole stays exposed below the first live whorl. Lower dead
    // branch scars are separate. Older trees concentrate live growth high up.
    const floor=Math.min(height-1.96,Math.max(4.74,height*(.47+.17*whorl())))
    const radius=Math.min(4.9,1.16+.127*height+t.r*.61)
    if(!detailed) {
      const width=radius*(1.41+.31*whorl())
      crowns.push(pose(t.x,y+floor-.23,t.z,width,height-floor+.29,width,t.angle,
        pineColor().multiplyScalar(.72+.63*whorl())))
    }
    const arch=detailed&&Math.abs(t.x)<6.3&&Math.abs(t.z-opts.start)<10
    // GR02H is open below the approach canopy. Keep the trunks and
    // light axes, shortening only the cross-path boughs and tips here.
    const trailArch=detailed&&Math.abs(t.x)<6.4&&t.z>opts.start-16&&t.z<opts.start-7.6
    const count=detailed?21:4
    const grow=(u:number,angle:number,length:number,bridge:boolean,sag=0)=>{
      if(bridge&&trailArch)length=Math.min(length,3.5)
      const colour=tintDark.clone().lerp(tintLight,.11+.46*u+.22*whorl())
      const rise=(bridge?-.048:-.23)+.44*u+.24*(whorl()-.44)-sag
      const tip=(whorl()-.5)*.74
      const base=y+floor+(height-floor)*u
      const limb=pose(t.x,base,t.z,length,length,length,angle,colour)
      limb.lean=rise;limb.tip=tip
      branches.push(limb)
      if(!detailed||u>.92)return
      if(bridge || u<.69)limbs.push({...limb,color:undefined})
      euler.set(tip,angle,rise,'YXZ')
      // Paired side sprays fork at an actual point on the supporting
      // branch. Their cant lets the needle rows catch light from below.
      const count=bridge?5:u<.56?2:1
      for(let j=0;j<count;j++){
        const v=.22+.54*(j+.31*whorl())/count
        fork.set(v,midrib(v),0).multiplyScalar(length).applyEuler(euler)
        const sign=j%2?-1:1
        const k=length*(.24+.28*whorl())*(1.16-.56*v)
        const twig=pose(t.x+fork.x,base+fork.y,t.z+fork.z,k,k,k,
          angle+sign*(.56+.48*whorl()),colour.clone().multiplyScalar(.92+.41*whorl()))
        twig.flex=length*v*v
        twig.tip=tip+(whorl()-.5)*1.2
        twig.lean=rise+(whorl()-.62)*.47
        branches.push(twig)
      }
    }
    for(let j=0;j<count;j++){
      const u=(j+.47*whorl())/count
      const span=radius*(.64+.47*whorl())*(1.18-.96*u**1.76)
      grow(u,t.angle+2.39996*j+.39*whorl(),span,false)
    }
    if(arch){
      for(let j=0;j<4;j++){
        const opening=opts.start-(j<2&&t.z<opts.start?10.5:0)
        const towards=Math.atan2(t.z-opening,-t.x)
        const dist=Math.hypot(t.x,t.z-opening)
        const scope=Math.min(5.85,dist*(.77+.35*whorl()))
        grow(.11+j*.15+.092*whorl(),towards+.31*(j-1)+.14*whorl(),scope,true)
      }
    }
    if(trailArch){
      // Low boughs spill into the opening on the sunny side of the
      // stand. They shelter the exit above head height without a roof
      // of evenly spaced horizontal tiers.
      const opening=t.x<0?36.2:42.9
      const towards=Math.atan2(t.z-opening,-t.x)
      const dist=Math.hypot(t.x,t.z-opening)
      for(let j=0;j<4;j++){
        const scope=Math.min(5.7,dist*(.84+.19*whorl())+.62)
        const lower=t.x<0 && t.x>-3 && j<2
        grow((lower ? .018 : .11)+j*.13+.09*whorl(),towards+.23*(j-1.2)+.19*whorl(),scope,true,
          lower ? .285 : .12)
      }
    }
    if(detailed){
      // Upright growth around a leader carries short, tightly set boughs
      // above the long open whorls. Keep an occasional broken top.
      const tip=leader()<.11?.57:1
      const extent=.72+.51*leader()
      for(let j=0;j<15;j++){
        const u=.47+.51*(j+.71*leader())/15
        const k=radius*extent*(.31+.68*leader())*(1.58-u)*tip*(trailArch?.82:1)
        const plumage=tintDark.clone().lerp(tintLight,.11+.42*u+.23*leader())
        const tuft=pose(t.x,y+floor+(height-floor)*u,t.z,k,k,k,
          t.angle+2.39996*j+.41*leader(),plumage)
        tuft.lean=.12+.63*u+.58*(leader()-.37)
        tuft.tip=(leader()-.5)*1.63
        branches.push(tuft)
      }
    }
  }
  const {near:barkMat,far:barkFar}=mats.trunk(bark())
  // Asymmetrical fluting carries the flare below the trunk into the duff.
  // Each radial ridge finishes beneath the actual ground mesh.
  const baseRng=randomStream(3112),buttress=new Surface()
  const tint=new T.Color()
  for(const t of l.trees){
    if(Math.abs(t.x)>8.3||t.z<l.edge+2||t.z>opts.start+17)continue
    for(let i=0;i<7;i++){
      const a=t.angle+(i+baseRng()*.6)*TAU/7,dx=Math.cos(a),dz=Math.sin(a)
      const len=t.r*(1.08+baseRng()*1.43)
      const height=t.r*(.48+baseRng()*.81),width=t.r*(.29+baseRng()*.39)
      const curve=t.r*(baseRng()-.5)*.98
      const offset=baseRng()
      for(let j=0;j<=7;j++){
        const u=j/7,d=t.r*.79+u*len
        const h=height*(1-u)**2.81+.028
        for(let k=0;k<=6;k++){
          const q=k/6,b=q*Math.PI
          const w=width*Math.cos(b)*(1-u*.9)+curve*Math.sin(u*3.28)
          const x=t.x+d*dx+w*dz,z=t.z+d*dz-w*dx
          const ridge=Math.sin(b)**1.22
          const y=l.height(x,z)-.039+h*ridge
          const value=(.17+.43*ridge)*(.71+.32*baseRng())*(1-.42*u)
          const v=buttress.point(x,y,z,offset+q*width*.82,d*.44,tint.setRGB(value,value*.97,value*.84))
          if(k&&j)buttress.quad(v-8,v-7,v,v-1)
        }
      }
    }
  }
  const runners=new T.Mesh(buttress.finish(),barkMat)
  runners.name='GROVE/FLOOR/ROOTS';runners.receiveShadow=true
  fine.add(runners)
  trunks.forEach((rows,i) => {
    if(!rows.length) return
    const bole=instances(group,'TRUNKS/'+i,stemGeometry(.47+i*1.85,i<stages.length,stages[i]??37),barkMat,rows)
    bole.castShadow=true; bole.receiveShadow=true
    bole.userData.ids=rows.map(r=>l.trees.find(t=>t.x===r.x && t.z===r.z)?.id)
  })
  const log=new T.CylinderGeometry(.065,1.11,1,8,2,true)
  // Preserve the girth at eye level while tapering the upper half. The old
  // half-radius cutoff left a conspicuous blunt end above the branch cards.
  const trunk=log.attributes.position,shading:number[]=[]
  for(let i=0;i<trunk.count;i++){
    const h=trunk.getY(i)+.5
    if(Math.abs(h-.5)<.01){
      trunk.setX(i,trunk.getX(i)*1.174)
      trunk.setZ(i,trunk.getZ(i)*1.174)
    }
    log.attributes.uv.setY(i,h*4)
    const tone=.43-.37*h
    shading.push(tone,tone*1.1,tone*.96)
  }
  log.setAttribute('color',new T.Float32BufferAttribute(shading,3))
  log.computeVertexNormals()
  instances(group,'TRUNKS/FAR',log,barkFar,minor).receiveShadow=true
  const needleMat=mats.foliage('canopy',needle,.23)
  const crownsG = crossed(2,.44,1.17,.036)
  instances(group,'CROWN/NEAR',crownsG,needleMat,crowns).castShadow=true
  // Needle sprays and actual short tapered branch solids share a local
  // x-axis. The stem follows the dropped midrib of the folded foliage.
  const sprig=new T.PlaneGeometry(1,1,3,2).translate(.5,0,0)
  const tips=sprig.attributes.position
  for(let i=0;i<tips.count;i++){
    const u=tips.getX(i),v=tips.getY(i)
    tips.setY(i,midrib(u)-v*v*.32)
    tips.setZ(i,v*.72)
  }
  sprig.computeVertexNormals()
  // Wrap each younger tree in a spiral of short radial sprays. They overlap
  // the upright silhouettes and remain visible from above the clearing.
  const plume=new Surface(),shoot=randomStream(4723)
  for(let j=0;j<16;j++){
    const level=(j+.69*shoot())/16
    const a=j*2.39996+shoot()*.43,c=Math.cos(a),d=Math.sin(a)
    const reach=(.32+.19*shoot())*(1.21-.74*level)
    const lift=(shoot()-.61)*.11+.13*level
    const tone=.78+.63*level+.34*shoot()
    for(let k=0;k<3;k++){
      const u=k*.5
      for(let side=0;side<2;side++){
        const radius=(u-.061)*reach,across=(side-.5)*reach*(.82-.087*k)
        const y=level*.938+.019+u*lift-(k===1?.066:0)+across*.183
        const shade=tone*(.53+.73*u)
        const n=plume.point(c*radius-d*across,y,d*radius+c*across,u,side,
          tint.setRGB(shade*.81,shade*1.07,shade*.88))
        if(side&&k)plume.quad(n-3,n-1,n,n-2)
      }
    }
  }
  const sprays=instances(group,'CROWN/NEAR/SPRAYS',plume.finish(),mats.foliage('canopy',spray,.18),crowns)
  sprays.receiveShadow=true
  sprig.setAttribute('groveBaseFlex',new T.InstancedBufferAttribute(new Float32Array(branches.map(r=>r.flex??0)),1))
  const sprayMat=mats.foliage('branch',spray,.21)
  sprayMat.vertexColors=false
  instances(group,'CROWN/BRANCHES',sprig,sprayMat,branches).castShadow=true
  const shaft=new T.CylinderGeometry(.0017,.016,1,3,3,true).rotateZ(-Math.PI*.5).translate(.5,0,0)
  const section=shaft.attributes.position
  for(let i=0;i<section.count;i++){
    const u=section.getX(i)
    section.setY(i,section.getY(i)+midrib(u))
  }
  shaft.computeVertexNormals()
  shaft.setAttribute('groveBaseFlex',new T.InstancedBufferAttribute(new Float32Array(limbs.length),1))
  const timber=instances(group,'CROWN/LIMBS',shaft,mats.limb(),limbs)
  timber.receiveShadow=true
  const horizon:Instance[] = [], woods:Instance[]=[], border:Instance[] = []
  const bush = mats.foliage('canopy',laurel(),.22)
  // The trail recedes into a mixed stand beyond the walking limit. The
  // glade no longer leaves the lower edge of the distant ridge exposed.
  const edgeRng=randomStream(6051)
  for(let i=0;i<145;i++){
    const x=(edgeRng()-.48)*46, z=opts.start+16.8+edgeRng()*31
    const h=1.08+edgeRng()**2*7.75
    const w=(.74+edgeRng()*.68)*h
    const hue=new T.Color(0x374937).lerp(new T.Color(0x818e58),edgeRng()*.82)
    woods.push(pose(x,l.height(x,z)-.1,z,w,h,w,edgeRng()*TAU,hue))
  }
  for (let i=0; i<590; i++) {
    const a=i*2.39996, r=.94+Math.pow(rng(),1.42)*.85
    const x = Math.cos(a)*(opts.halfWidth+58)*r
    const z = Math.sin(a)*(Math.sin(a)>0 ? (l.edge+opts.depth*.5) : 111)*r-opts.depth*.5
    if (z>l.edge-8 && Math.abs(x)<24 && z<opts.start+29) continue
    if (Math.abs(x)<opts.halfWidth+3 && z>-opts.depth-6 && z<2) continue
    const color = pineColor().lerp(high,rng()*.5).multiplyScalar(.76+.75*rng())
    const w = 7+rng()*12, y=l.height(x,z)
    const max = l.crownTop(x,z)-Math.max(0,y)*.63
    if(rng()>.42){
      const t=pose(x,y-.51,z,w,Math.min(max,9+22*rng()),w,a,color)
      t.lean = (rng()-.5)*.17
      horizon.push(t)
    }else{
      woods.push(pose(x,y-.61,z,w,Math.min(max,6+13*rng()),w,a,color))
    }
  }
  // Secondary growth breaks up the transition from the pasture into
  // the trees above it. The middle is kept lower than either shoulder.
  for(let i=0;i<192;i++){
    const x=(rng()-.5)*309,z=-166+rng()*29+10*field(x*.07,17.3),y=l.height(x,z)
    const h=12+rng()*17,w=8+rng()*12
    horizon.push(pose(x,y-.5,z,w,h,w,rng()*TAU,pineColor().lerp(high,rng()*.69)))
  }
  // Distant groups have uneven crowns and an occasional broken leader.
  const skylineRng=randomStream(19109)
  const cedars:Instance[]=[],oldTrees:Instance[]=[],broadleaf:Instance[]=[]
  for(const tree of horizon){
    const u=skylineRng()
    if(Math.abs(tree.x)<31&&tree.z< -106&&tree.z> -131)continue
    if(u<.14)cedars.push(tree)
    else if(u<.86)oldTrees.push(tree)
    else {
      tree.h*=.62; tree.w*=1.24;tree.d*=1.24
      broadleaf.push(tree)
    }
  }
  // A younger band backstops the lit walk. The crowns cover the long
  // return sightline while remaining below both upper camera positions.
  const regrowth=randomStream(15626)
  for(let j=0;j<181;j++){
    const x=(regrowth()-.51)*72,z=opts.start+20+43*regrowth(),y=l.height(x,z)
    const h=Math.min(l.crownTop(x,z)-y*.96,11+14*regrowth()),w=h*(.33+.37*regrowth())
    const shade=new T.Color(0x233934).lerp(new T.Color(0x567040),regrowth()**1.46)
    const row=pose(x,y-.36,z,w,h,w,regrowth()*TAU,shade)
    row.lean=(regrowth()-.5)*.12
    if(j%3)oldTrees.push(row)
    else cedars.push(row)
  }
  // Old growth rises in patches along the contour. Cooler shaded groups
  // alternate with silver-green tips. Distant trees are narrower and more
  // upright than the spreading groups which border the clearing.
  const ridgeRng=randomStream(8722),cool=new T.Color(0x233634),warm=new T.Color(0x69735c)
  const leaderAt=(x:number,z:number,h:number,w:number,accent=0)=>{
    const warmth=field(x*.037,z*.043)*.56+.44*ridgeRng()
    const hue=cool.clone().lerp(warm,warmth).multiplyScalar(.54+.61*ridgeRng()+accent)
    const row=pose(x,0,z,w,h,w*(.81+.34*ridgeRng()),ridgeRng()*TAU,hue)
    row.lean=.09*(ridgeRng()-.5)
    oldTrees.push(row)
  }
  // Three depths of growth along the rolled approach ridge. A common
  // slope gives a broad skyline even between the stands of tall trees.
  for(let i=0;i<930;i++){
    const a=(ridgeRng()-.5)*2.06
    const r=253+ridgeRng()*72
    const x=Math.sin(a)*r,z=Math.cos(a)*r-124
    if(Math.abs(x)>249||z<31)continue
    const growth=field(x*.026,z*.024)
    const h=15+7*growth+12*ridgeRng()+3.9*Math.sin(x*.052)
    leaderAt(x,z,h,h*(.46+.36*ridgeRng()))
  }
  // Fill the shoulders behind the dry meadow. A sparse, higher group
  // behind low trees avoids the exposed strips between the far hills.
  for(let i=0;i<451;i++){
    const x=(ridgeRng()-.5)*494,z=-139-69*ridgeRng()+24*ease(83,185,Math.abs(x))
    const h=18+field(.019*x,.027*z)*11+ridgeRng()*16
    leaderAt(x,z,h,h*(.49+.28*ridgeRng()))
  }
  for(let i=0;i<655;i++){
    const side=i%2?1:-1,z=-122+ridgeRng()*235
    const x=side*(58+ridgeRng()**1.29*100+8*field(z*.09,3.72))
    if(x<0&&z< -54&&Math.abs(x)<94)continue
    const rise=field(x*.024,z*.026)
    const h=16+16*rise+14*ridgeRng()**1.6
    leaderAt(x,z,h,h*(.4+.32*ridgeRng()))
  }
  // A few older specimens stand above the fringe. The western edge is
  // sparser, keeping the flank open. Coordinates and ages are inferred.
  for(const [x,z,h,w] of [[62,-31,42,23],[56,-13,49,25],[52,-20,36,22],
    [79,-8,43,22],[55,2,37,19],[61,12,36,17],[54,-48,37,18],
    [-59,-11,37,23],[-66,19,39,18],[44,-74,10.1,5.7]])leaderAt(x,z,h,w,.14)
  // Backfill the lower slopes with broader, shade-tolerant trees and
  // a second stand of irregular conifers. Keep the saddle above the
  // lit path low until it meets the rising bank beyond the clearing.
  for(let i=0;i<466;i++){
    const x=(ridgeRng()-.5)*228,z=71+86*ridgeRng()
    if(Math.abs(x)<24&&z<129)continue
    const sun=field(.032*x,.022*z)
    const h=13+12*sun+15*ridgeRng()**.85
    if(i%4)leaderAt(x,z,h,h*(.41+.31*ridgeRng()))
    else{
      const w=h*(.59+.57*ridgeRng())
      broadleaf.push(pose(x,0,z,w,h*.72,w,ridgeRng()*TAU,cool.clone().lerp(warm,sun)))
    }
  }
  // Cover the narrow head of the swale without closing the view across
  // the young trees beneath it.
  for(let i=0;i<69;i++){
    const x=(ridgeRng()-.5)*57,z=132+14*ridgeRng()
    const h=15+12*ridgeRng()+9*field(.04*x,.05*z)
    leaderAt(x,z,h,h*(.47+.36*ridgeRng()))
  }
  // Low, mixed hardwoods knit the groups of mature trees together.
  for(let i=0;i<163;i++){
    const front=i<91
    const x=(ridgeRng()-.5)*(front?94:151),z=front?127+9*ridgeRng():-132-10*ridgeRng()
    const w=7+13*ridgeRng(),h=front?8+10*ridgeRng():4+8*ridgeRng()
    const tint=cool.clone().lerp(warm,.82*ridgeRng())
    broadleaf.push(pose(x,0,z,w,h,w,ridgeRng()*TAU,tint))
  }
  const margins:Instance[]=[]
  const scrub=mats.foliage('canopy',thicket(),.22)
  for(let i=0;i<805;i++){
    const a=skylineRng()*TAU, rx=53+(a>Math.PI?12:0)
    const beta=.84+.41*skylineRng()+.125*(field(a*4,5)-.42)
    const x=beta*Math.cos(a)*rx
    const z=beta*Math.sin(a)*(Math.sin(a)>0?51:97)-opts.depth*.5
    if(z>-2&&Math.abs(x)<30 || z>-opts.depth-21&&Math.abs(x)<opts.halfWidth+4)continue
    const h=.65+skylineRng()**2.1*6.37, w=h*(.82+skylineRng())
    const c=new T.Color(0x344234).lerp(new T.Color(0x929353),skylineRng()*.81)
    margins.push(pose(x,l.height(x,z)-.14,z,w,h,w,skylineRng()*TAU,c))
  }
  for(let i=0;i<510;i++){
    const a=skylineRng()*TAU
    const beta=1.02+.31*skylineRng()+.089*(field(a*4,4)-.42)
    const x=beta*Math.cos(a)*61
    const z=beta*Math.sin(a)*(Math.sin(a)>0?54:104)-opts.depth*.5
    if(z>-2&&Math.abs(x)<28 || z< -93&&Math.abs(x)<43)continue
    const h=3.45+skylineRng()**.85*14.83, w=h*(.62+skylineRng()*.57)
    const c=new T.Color(0x243329).lerp(new T.Color(0x848945),skylineRng()*.76)
    margins.push(pose(x,l.height(x,z)-.28,z,w,h,w,skylineRng()*TAU,c))
  }
  for(const [x,z,h] of [[41,-68,1.6],[-42,-22,2.8],[-34,-74,3.34],[-37,-73,1.69],
    [-41,-79,2.07],[-43,-78,1.65],[-40,-78,1.1],[52,-48,4.5],[54,-46,5.8],[56,-48,4.2]]) {
    margins.push(pose(x,l.height(x,z)-.11,z,h*.81,h,h*.81,x,new T.Color(0x67774c)))
  }
  leaderAt(-43,-79,8.8,4.46,.22)
  leaderAt(-40,-78,5.13,3.3,.31)
  // The exposed western shoulder carries short scrub. Reduce the entire
  // planted stand on that slope so the oblique roof sightline clears it.
  const westBank=(row:Instance)=>{
    const d=Math.hypot((row.x+54)*.84,(row.z+86)*1.14)
    const k=1-.67*(1-ease(14,29,d))
    row.h*=k;row.w*=Math.sqrt(k);row.d*=Math.sqrt(k)
  }
  // Taller and shorter clumps interrupt the repeated profiles on the ridgeline.
  for (let i=0;i<320;i++) {
    const side=rng()<.5?-1:1, z=-124+rng()*163
    const x=side*(z>0 ? 32+41*rng() : 59+55*rng())
    const h=Math.min(l.crownTop(x,z),2.4+15*rng()**1.8), w=h*(.85+rng()*.67)
    woods.push(pose(x,l.height(x,z)-.37,z,w,h,w,rng()*TAU,
      pineColor().lerp(high,.28*rng()).multiplyScalar(.79+.75*rng())))
  }
  // Keep the taller plant in nearly coincident pairs on distant banks.
  // At the forest floor, the two silhouettes remain individually visible.
  const thin=(rows:Instance[],spacing:number,fringe:boolean)=>{
    const cells=new Map<number,number>()
    let count=0
    for(const row of rows){
      if(fringe ? Math.abs(row.x)<50&&row.z> -90 : Math.hypot(row.x,row.z)<122){
        rows[count++]=row
        continue
      }
      const cell=Math.floor(row.x/spacing)*1024+Math.floor(row.z/spacing)
      const other=cells.get(cell)
      if(other===undefined){
        cells.set(cell,count)
        rows[count++]=row
      }else if(row.h>rows[other].h)rows[other]=row
    }
    rows.length=count
  }
  thin(margins,2.2,true)
  thin(oldTrees,2.46,false)
  // Root each outlying plant on its terrain triangle. The analytic
  // height remains appropriate for the dense, nearly level footpath.
  for(const rows of [margins,woods,cedars,oldTrees,broadleaf])for(const row of rows){
    if(row.z>0&&row.z<opts.start+49&&Math.abs(row.x)<22)continue
    westBank(row)
    // The distant stand curls around the open western meadow. Match
    // its offset to the low scrub rather than planting on both sides.
    const opening=ease(10,23,-row.x)*(1-ease(39,57,-row.x))*ease(6,31,row.z)*(1-ease(l.edge+3,l.edge+18,row.z))
    row.x-=opening*9
    row.z+=opening*15
    // The grass continues outside the side ribs. Hold the stands back
    // on both sides except for a few shorter stools among the shrubs.
    const border=ease(16,30,Math.abs(row.x))*(1-ease(63,103,Math.abs(row.x)))
      *ease(-73,-45,row.z)*(1-ease(16,43,row.z))
    const bank=row.x<0?1:.73
    row.x+=Math.sign(row.x)*border*bank*(rows===margins?13:23)
    row.h*=1-border*(rows===margins?.49:.23)
    const beyond=ease(59,75,-row.z)*(1-ease(74,117,Math.abs(row.x)))
    row.z-=beyond*Math.max(0,129+row.z)*.89
    // Preserve the taper on the small conifers near the meadow. The
    // shortened western trees formerly inherited full-width branch spans.
    const conifer=rows===oldTrees||rows===cedars
    const span=(conifer?.76:1.37)*row.h
    row.w=Math.min(span,row.w)
    row.d=Math.min(span,row.d)
    row.y=ground.sample(row.x,row.z)-Math.min(.52,.05+.028*row.h)
  }
  ground.floor.material.aoMap=canopyOcclusion([margins,woods,cedars,oldTrees,broadleaf])
  instances(group,'CROWN/RIDGE',crownsG,needleMat,cedars)
  // Beyond the lower slopes, the only views are from the valley. Keep
  // fixed, terrain-facing silhouettes there and crossed stems on the
  // inner shoulders where the viewer can still see a tree side-on.
  const crest:Instance[]=[],slopes:Instance[]=[]
  for(const tree of oldTrees){
    if(Math.hypot(tree.x,tree.z)>119){
      tree.yaw=Math.atan2(tree.x,tree.z)+.52*(tree.yaw/TAU-.5)
      crest.push(tree)
    }else slopes.push(tree)
  }
  const stands=mats.foliage('ridge',woodlandCrown(),.29)
  instances(group,'CROWN/RIDGE/LEADERS',crossed(2,.15,1.18,.021),stands,slopes)
  instances(group,'CROWN/RIDGE/CREST',crossed(1,.12,1.08,.021),stands,crest)
  // A stand of older, spreading crowns on the higher bank breaks up the
  // otherwise continuous band of equally young conifers above the meadow.
  for(const [x,z,w,h] of [[20,46,12,17],[17.6,40,10,13.8],[23,33,11,15.2],[19.7,36.3,8.5,15.1]]){
    const tone=new T.Color(0x2d483a).lerp(new T.Color(0x536447),field(x,z))
    broadleaf.push(pose(x,ground.sample(x,z)-.28,z,w,h,w*.82,x,tone))
  }
  instances(group,'CROWN/RIDGE/HARDWOODS',crownsG,bush,broadleaf)
  instances(group,'CROWN/MARGINS',crossed(2,.24,.99,.055),scrub,margins).castShadow=true
  // Groups of spreading broadleaf crowns divide the return and clearing
  // sightlines. Avoid a second continuous row parallel to the ring trees.
  // These share the laurel batch and stay beyond the walked shoulders.
  for(const [x,z,w,h] of [
    [7.2,34.2,5.2,4.1],[8.6,32.8,6.4,5.3],[6.2,35.6,4.6,3.15],
    [-7.3,38.2,6.3,4.7],[-9.1,40,6.4,6.6],[-6.7,35.1,4.6,3.9],
    [-8.1,60.3,4.0,3.2],[-9.8,64.3,6.9,5.2],[9.84,45.27,5.86,2.3],[10.4,42.75,6.17,3.37],
    [3.6,73.3,5.9,4.5],[2.4,75.2,6.2,4.9],[-2.3,78.8,5.5,4.6]
  ]){
    const colour=new T.Color(0x243d32).lerp(new T.Color(0x68774c),field(x,z))
    const fieldZ=z+opts.start-54
    woods.push(pose(x,ground.sample(x,fieldZ)-.1,fieldZ,w,h,w*.86,x,colour))
  }
  instances(group,'CROWN/GLADES',crossed(2,.31,1.03,.073),bush,woods).castShadow=true
  for(let i=0;i<470;i++){
    const sign=rng()<.5?-1:1
    const x=sign*(3.2+Math.pow(rng(),.91)*41), z=l.edge-16+rng()*68
    if(l.forest(x,z)<.45 || Math.abs(x)<4.3 && z<opts.start+13) continue
    const h=Math.min(l.crownTop(x,z)-.5,1.1+6*rng()), w=h*(.69+rng()*.47)
    const close = Math.abs(x)<11 && z>l.edge+4.38 && z<opts.start+19
    const rows=close?saplings:border
    const placeZ=Math.max(z,l.edge+1.6*ease(10,4,Math.abs(x)))
    rows.push(pose(x,l.height(x,placeZ)-.06,placeZ,w,close?h:h*.72,w,rng()*TAU,
      pineColor().lerp(new T.Color(0x849c5b),rng()*.53)))
  }
  // Pioneer groups where the shaded swale meets the sunny edge.
  const groveEdge=randomStream(48748)
  for(let j=0;j<91;j++){
    const x=(j%2?1:-1)*(6.41+groveEdge()*16.5),z=l.edge-2.8+groveEdge()*14.9
    if(l.forest(x,z)<.44)continue
    const h=.67+3.09*groveEdge()**1.7,w=h*(.89+groveEdge()*.88)
    const hue=new T.Color(0x344137).lerp(new T.Color(0x9f9e4d),.71*groveEdge())
    const target=Math.abs(x)<12&&groveEdge()<.43?saplings:border
    target.push(pose(x,l.height(x,z)-.078,z,w,h,w,groveEdge()*TAU,hue))
  }
  for(let j=0;j<146;j++){
    const x=(j%2?1:-1)*(6.91+14.6*groveEdge()), z=l.edge-2.49+9.16*groveEdge()
    if(l.forest(x,z)<.29)continue
    const h=.37+groveEdge()**1.21*.98,w=h*(1.14+groveEdge()*.7)
    const c=new T.Color(0x505a31).lerp(new T.Color(0xabb05f),groveEdge()*.71)
    border.push(pose(x,l.height(x,z)-.10,z,w,h,w,groveEdge()*TAU,c))
  }
  // Shelter and leaf litter favour thickets at the rising shoulder.
  // Break the contour where there is a cut through the bank.
  const bramble=randomStream(6323)
  for(let j=0;j<151;j++){
    const x=(j%2?1:-1)*(6.74+bramble()*7.8)
    const z=l.edge+4.1+bramble()*(opts.start+23-l.edge)
    const patch=field(x*.21,z*.31)
    if(patch<.33||l.trees.some(t=>(t.x-x)**2+(t.z-z)**2<(t.r+.38)**2))continue
    const w=.89+bramble()*2.73,h=(.28+bramble()**1.2*1.78)*(.54+.69*patch)
    const c=new T.Color(0x213b31).lerp(new T.Color(0x817f3e),bramble()*.81)
    border.push(pose(x,ground.sample(x,z)-.14,z,w,h,w*.8,bramble()*TAU,c))
  }
  instances(group,'CROWN/BORDER',crossed(2,.43,.94,.07),scrub,border)
  for(let i=0;i<53;i++){
    const x=(rng()>.5?1:-1)*(3.08+4.84*rng()), z=l.edge+6+rng()*37
    const h=.83+3.15*rng()**2, w=h*(.61+rng()*.39)
    if (l.trees.some(t=>(t.x-x)**2+(t.z-z)**2 < (t.r+.48)**2)) continue
    saplings.push(pose(x,l.height(x,z)-.05,z,w,h,w,rng()*TAU,
      pineColor().lerp(new T.Color(0xa3b154),rng()*.62)))
  }
  // Open, fernlike saplings use radial branch layers so the eye can see
  // through the stems to the second row of redwoods.
  for(const [x,datum,w,h] of [[-4.08,47.81,3.2,3.58],[2.52,43.8,2.93,3.03],[-3.14,37.31,2.51,2.13],
    [2.76,33.13,3.02,4.3],[-2.61,56.6,2.97,2.79]]){
    const z=datum+opts.start-54
    saplings.push(pose(x,l.height(x,z)-.02,z,w,h,w,x,new T.Color(0x7a8f51)))
  }
  // Leave an air gap around each trunk. A shoot can pass beneath a lamp
  // but should not pierce a stem or send a branch through its reflector.
  const saplingRows=saplings.filter(s=>{
    let clearance=s.w
    for(const t of l.trees) {
      const d=Math.hypot(s.x-t.x,s.z-t.z)
      if(d>s.w+t.ring+1.04)continue
      clearance=Math.min(clearance,(d-1.12*t.r)/.64)
      if(t.ring&&Math.abs(d-t.ring)<.58*s.w){
        const safe=l.height(t.x,t.z)-s.y+3.09*t.h-.16
        s.h=Math.min(s.h,safe)
      }
    }
    if(clearance<.44||s.h<.5)return false
    // Group juvenile redwoods around the gaps between older trees. Most
    // are suppressed on the uphill side. A few bend towards open light.
    const vigour=field(.24*s.x,.31*s.z)
    const cover=ease(.31,.78,vigour)
    const exposed=Math.abs(s.x)<3
    if(!exposed)s.h*=.44+.56*cover
    s.w=clearance*(exposed?1:.76+.24*cover)
    s.d=s.w*(.72+.28*field(s.z,s.x))
    const incline=(exposed ? .068 : .015)+.058*vigour
    s.lean=Math.sign(s.x)*incline*Math.cos(s.yaw)
    s.tip=-Math.sign(s.x)*incline*Math.sin(s.yaw)
    s.color?.multiplyScalar(.62+.41*cover)
    return exposed||(s.h>.81&&s.w>.66)
  })
  instances(group,'CROWN/SAPLINGS',sapling(),mats.foliage('sapling',spray,.244),saplingRows).castShadow=true

  // Splintered stubs are irregular, intentionally sparse below an adult canopy.
  const stubs:Instance[] = []
  for (const t of l.trees) {
    if (Math.abs(t.x)>12) continue
    const y = l.height(t.x,t.z)
    for (let i=0; i<6; i++) {
      const a = rng()*TAU, len=.12+rng()**2*.46
      const pos = pose(t.x+(t.r*.76+len*.45)*Math.cos(a),y+3.8+rng()*Math.min(8,Math.max(.5,l.crownTop(t.x,t.z)*.47-3.8)),
        t.z-(t.r*.76+len*.45)*Math.sin(a),.027+len*.07,len,.027+len*.07,a)
      pos.lean = -1.42 + rng()*.74
      stubs.push(pos)
    }
  }
  instances(fine,'CROWN/SPLINTERS',new T.CylinderGeometry(.19,1,1,5),new T.MeshStandardMaterial({
    color:0x563625,roughness:.92,envMapIntensity:.24
  }),stubs)
}

/** One irregular broadleaf sapling. Narrow stems branch off a rising cane
 * and end in alternating, folded leaves with a lighter ridge. Geometry stays
 * inspectable from below with no painted skirt at its outer edge. */
function hazel(seed:number) {
  const geometry=new Surface(),random=randomStream(seed),tint=new T.Color()
  function stem(start:T.Vector3,end:T.Vector3,width:number,warmth:number) {
    const side=new T.Vector3().subVectors(end,start).cross(new T.Vector3(.15,.06,.99)).normalize()
    const at=(p:T.Vector3,k:number,t:number)=>geometry.point(
      p.x+side.x*k,p.y+side.y*k,p.z+side.z*k,.48,.5,tint.setRGB(.62*t,.4*t,.31*t))
    const i=at(start,-width,.35*warmth)
    at(start,width,.32*warmth);at(end,width*.58,.69*warmth);at(end,-width*.58,.76*warmth)
    geometry.quad(i,i+1,i+2,i+3)
  }
  function leaf(start:T.Vector3,theta:number,reach:number,sun:number) {
    const dx=Math.cos(theta),dz=Math.sin(theta)
    const slope=(random()-.55)*.91, bend=.037+.13*random(), yaw=(random()-.5)*.39
    const span=.181+.111*random()
    const point=(u:number,v:number,fold:number,value:number)=>{
      const side=v*span+yaw*u*u
      const y=slope*u+4*u*(1-u)*bend+fold
      const t=value*sun*1.28
      return geometry.point(start.x+reach*(u*dx-side*dz),start.y+reach*y,start.z+reach*(u*dz+side*dx),u,.5+.5*v,
        tint.setRGB(t*.79,t,t*(.49+.19*random())))
    }
    const i=point(0,0,0,.48)
    point(.51,-1,-.022,.67);point(.48,0,.047,1.11)
    point(1,0,0,.92);point(.53,1,-.047,.62)
    geometry.faces.push(i,i+1,i+2,i+1,i+3,i+2,i,i+2,i+4,i+2,i+3,i+4)
  }
  for(let cane=0;cane<3;cane++){
    let a=new T.Vector3()
    const yaw=cane*2.3999+random()*.42
    const lean=.11+cane*.126
    const height=1.11-.168*cane
    for(let k=1;k<=8;k++){
      const u=k/8
      const b=new T.Vector3(lean*u*Math.cos(yaw)+.033*(random()-.5),height*u,
        lean*u*Math.sin(yaw)+.036*(random()-.5))
      stem(a,b,.0061*(1.15-u),.8+.34*u)
      a=b
      if(k<3)continue
      const theta=yaw+k*2.4
      const span=.38*(1.27-u*.86)*(.81+.43*random())
      const up=.054+.116*random()
      let last=b
      for(let j=1;j<=4;j++){
        const t=j/4
        const tip=b.clone().add(new T.Vector3(span*Math.cos(theta)*t,
          up*t+Math.sin(t*3.14)*.024,span*Math.sin(theta)*t))
        stem(last,tip,.0021*(1.2-.54*t),1)
        const v=(.24+.49*u+.34*t)*(.8+.36*random())
        leaf(tip,theta+(j%2?1:-1)*(.65+.74*random()),.066+.079*random(),v)
        if(j>2)leaf(tip,theta+(j%2?-1:1)*(.43+.66*random()),.047+.061*random(),v*.86)
        last=tip
      }
    }
  }
  return geometry.finish()
}

function woodlandDetail(fine:T.Group,l:Layout,o:GroveOptions,mats:GroveMaterials,light:ReturnType<typeof lightField>) {
  const group=new T.Group(), rand=randomStream(71901)
  const glades:Instance[][]=[[],[]]
  const bush=(x:number,z:number,h:number)=>{
    const distance=Math.abs(x-l.path(z))
    if(distance<1.24+.39*h||l.trees.some(t=>(x-t.x)**2+(z-t.z)**2<(t.r*1.32)**2))return
    let w=h*(.58+.49*rand())
    for(const t of l.trees)w=Math.min(w,(Math.hypot(x-t.x,z-t.z)-t.r*1.13)/.70)
    if(w<.25)return
    const colour=new T.Color(0x506c38).lerp(new T.Color(0xb0bd70),rand()*.73)
    colour.multiplyScalar(.67+.79*light(x,z))
    glades[rand()>.5?1:0].push(pose(x,l.height(x,z)-.018,z,w,h,w,rand()*TAU,colour))
  }
  for(const [x,z,h] of [[-2.01,47.5,2.04],[2.48,47.1,2.36],[4.23,50.51,1.52],[-4.58,51.13,1.92],
    [-2.97,59.17,1.97],[3.18,59.05,1.66],[-2.11,44.65,1.74],[-4.98,45.09,2.28]]){
    bush(x,z,h)
  }
  for(let i=0;i<67;i++){
    const x=(rand()>.5?1:-1)*(1.53+rand()**1.2*5.41),z=o.start-17+rand()*32
    const h=.42+rand()**1.4*1.53
    bush(x,z,h)
  }
  // Taller whips grow together in the open breaks between trees. Their
  // wider upper sprays catch the low light, ahead of the darker needles.
  // Coordinates keep their canes outside the main walking line.
  for(const [i,[x,z,w,h]] of [
    [2.17,42.98,2.03,2.03],[2.68,44.01,2.2,2.09],[2.89,43.72,2.12,1.43],
    [-2.86,56.16,2.29,2.43],[-2.02,56.81,1.63,1.64],[-3.07,57.1,1.8,1.92],
    [-2.48,35.66,2.41,2.21],[2.72,34.64,2.53,1.74],[-3.67,35.2,2.31,2.01],
    [-2.14,35.25,1.72,1.36],[3.61,32.91,2.63,2.82]
  ].entries()){
    const tint=new T.Color(0x768a49).lerp(new T.Color(0xaeaa58),field(x,z))
    glades[i%2].unshift(pose(x,l.height(x,z)-.025,z,w,h,w*.82,z,tint.multiplyScalar(.74+.88*light(x,z))))
  }
  const leaves=mats.foliage('sapling',leafletSkin(false),.285)
  glades.forEach((rows,i)=>{
    const sap=instances(group,'FLOOR/HAZEL/'+i,hazel(708+i*11),leaves,rows)
    sap.receiveShadow=true
  })
  // A naturally shed conifer twig carries two offset ranks of needles
  // lying nearly flat on the soil around a slightly raised central rib.
  const sprays:Instance[]=[], twig=new Surface(),c=new T.Color()
  for(let i=0;i<14;i++){
    const u=i/14,v=(i+1)/14
    const y=(t:number)=>.014+.057*Math.sin(Math.PI*t)
    const z=(t:number)=>.078*Math.sin(3.4*t)
    const point=(u:number,v:number,d:number,k:number)=>twig.point(
      u,y(u)+d,z(u)+v,0,0,c.setRGB(k,k*.75,k*.57))
    const j=point(u,-.006,0,.53)
    point(u,.006,0,.71);point(v,.006,0,.75);point(v,-.006,0,.64)
    twig.quad(j,j+1,j+2,j+3)
    if(i<2)continue
    for(const sign of [-1,1]){
      const span=(.03+rand()*.134)*(1.21-.66*u)
      const n=point(u+.067,sign*span,-.023,rand()*.54+.56)
      const corner=sign<0?j:j+1
      twig.faces.push(corner,n,sign<0?j+3:j+2)
    }
  }
  for(let i=0;i<415;i++){
    const x=(rand()-.5)*12.4,z=o.start-21+rand()*37
    if(Math.abs(x-l.path(z))<.77&&rand()>.15)continue
    const span=.078+rand()**1.43*.28
    const shade=new T.Color(0x4b2d1b).lerp(new T.Color(0xb98357),rand())
    sprays.push(pose(x,l.height(x,z)+.002,z,span,span,span,rand()*TAU,shade.multiplyScalar(.32+light(x,z))))
  }
  instances(group,'FLOOR/REDWOOD-SPRAYS',twig.finish(),mats.foliage('still'),sprays)
  const lod=new T.LOD()
  lod.name='GROVE/FLOOR/NEAR'
  lod.position.z=o.start-1
  group.position.z=-lod.position.z
  lod.addLevel(group,0)
  lod.addLevel(new T.Group(),26,.04)
  fine.add(lod)
}

/** Close oat strands use geometric blades, a bowed central stalk,
 * branching seed stems and drooping, awned spikelets. One draw for the
 * meadow, in addition to the lower continuous cover on all presets. */
function panicles(fine:T.Group,l:Layout,rows:Instance[],mats:GroveMaterials) {
  const rand=randomStream(9143), patch=new Surface()
  for(let stem=0;stem<2;stem++){
    const yaw=stem*2.24, dx=Math.cos(yaw),dz=Math.sin(yaw)
    const lean=.081+rand()*.193, height=1.01+rand()*.12
    const point=(u:number,v:number,w:number,c:number)=>{
      const x=u*u*lean+w, z=v+Math.sin(u*4)*.034
      return patch.point(dx*x-dz*z,u*height,dz*x+dx*z,u,v,new T.Color(c,c*.966,c*.82))
    }
    let left=point(0,-.004,0,.18),right=point(0,.004,0,.18)
    for(let j=1;j<=5;j++){
      const u=j*.2, width=.0035-u*.002
      const a=point(u,-width,0,.49+u*.66),b=point(u,width,0,.49+u*.66)
      patch.quad(left,right,b,a)
      if(j===1||j===2){
        const v=(j%2?1:-1)*(.074+rand()*.04)
        const blade=point(u+.18,v,-.025,.84)
        point(u+.17,v,-.045,.66)
        point(u+.21,v*2.14,-.05,.76)
        patch.faces.push(left,blade,blade+1,blade,blade+2,blade+1)
      }
      left=a;right=b
    }
    for(let j=0;j<6;j++){
      const u=.995-j*.043, spread=(j%2?1:-1)*(.013+.014*j)
      const h=u+.028+.016*rand(),reach=(rand()-.49)*.083
      const root=point(u,-.0016,0,.65)
      point(u,.0016,0,.65)
      point(h,spread,reach,1.32)
      point(h-.008,spread+.005,reach+.004,1.68)
      point(h-.023,spread*1.07,reach,1.47)
      point(h-.008,spread-.006,reach-.003,1.15)
      patch.faces.push(root,root+1,root+2)
      patch.quad(root+2,root+3,root+4,root+5)
    }
  }
  const straw:Instance[]=[]
  for(const r of rows){
    if(Math.abs(r.x)>7.7||r.z>l.edge||r.h<.155||rand()>.285)continue
    const scale=Math.min(.87+.22*rand(),r.h*(.82+.56*rand()))
    const hue=r.color!.clone().lerp(new T.Color(0xebddc5),rand()*.66)
    const yaw=rand()*TAU
    // Retain the dense individual grains along the walkable strip.
    // Beyond it the instanced oats and blades still cover the ground.
    if(Math.abs(r.x)>plan.path.width)continue
    straw.push(pose(r.x,r.y,r.z,scale,scale,scale,yaw,hue))
  }
  const group=new T.Group()
  instances(group,'MEADOW/SPIKELETS',patch.finish(),mats.foliage('grass'),straw)
  const lod=new T.LOD()
  lod.name='GROVE/MEADOW/NEAR'
  lod.position.z=l.edge*.5
  group.position.z=-lod.position.z
  lod.addLevel(group,0)
  lod.addLevel(new T.Group(),26,.05)
  fine.add(lod)
}

/** The dry clearing continues around the other three faces, thinning
 * into rosettes, woody shrubs and isolated pioneer trees near the margins. */
function verge(group:T.Group,fine:T.Group,l:Layout,o:GroveOptions,light:ReturnType<typeof lightField>,oats:T.Material) {
  const random=randomStream(5333)
  const pale=new T.Color(0xe6ddba), dry=new T.Color(0xbeb487), damp=new T.Color(0x767954)
  const grasses:Instance[]=[], grassBanks:Instance[]=[]
  for(let i=0;i<21120;i++){
    const z=27-random()*147,x=(random()-.5)*140
    const f=l.forest(x,z)
    if(f>.89 || z>0&&Math.abs(x)<14)continue
    const distance=Math.min(Math.max(Math.abs(x)-o.halfWidth+.8,z,-o.depth-z),
        Math.max(Math.abs(x)-6.9,z+o.depth,-o.depth-12.2-z))
    if(distance<.19)continue
    // Fade out plantings well beyond possible walking positions. The
    // matched soil at these distances carries an integrated straw surface.
    const nearest=Math.hypot(Math.max(0,Math.abs(x)-6),Math.min(z,0))
    if(nearest>33+8*field(x*.69,z*.45))continue
    const wall=ease(.12,2.84,distance), bank=field(x*.067,z*.114)
    const meadow=.28+random()**1.72*.67
    const h=meadow*(.78+bank*.94)*(.56+.48*wall)
    const w=1.14+random()*2.14
    const tint=dry.clone().lerp(pale,random()).lerp(damp,Math.max(f,.57*bank))
      .multiplyScalar((.83+random()*.47)*light(x,z))
    const row=pose(x,l.height(x,z)-.046,z,w,h,w,random()*TAU,tint)
    if(i%2)grasses.push(row)
    else grassBanks.push(row)
  }
  const shapes=crossed(1,.65,1.29,.1)
  instances(group,'MEADOW/VERGE',shapes,oats,grasses).receiveShadow=true
  instances(fine,'MEADOW/VERGE/FINE',shapes,oats,grassBanks).receiveShadow=true
}

function undergrowth(group:T.Group, fine:T.Group, l:Layout, o:GroveOptions, light:ReturnType<typeof lightField>, mats:GroveMaterials) {
  const rng=randomStream(945), fernRows:Instance[]=[], stems:Instance[]=[], stones:Instance[]=[]
  const clumps:Instance[]=[], weeds:Instance[]=[], splinters:Instance[]=[]
  const direct=new T.Color(0xd3c4a7), cool=new T.Color(0x8a8066), shade=new T.Color(0x666c41)
  const dirt = new T.Color(0x86694c), pebble=new T.Color(0xc4a179)

  // Most of the meadow is dry. Dense close cover is concentrated around the path.
  // Random order is intentional, using a prefix in the lower detail mode preserves
  // the whole field rather than clearing it in strips.
  for (let i=0; i<8550; i++) {
    const near=rng()<.65
    const z=.18+(near ? rng()*(l.edge+3) : rng()*(l.edge+14))
    const x=(rng()-.5)*(near?18:74)
    const f=l.forest(x,z), d=Math.abs(x-l.path(z))
    if (f>.89 || d<.37+.15*field(x*1.4,z*.9) || (z<.72 && d<3.0)) continue
    const border=ease(.43,1.79,d+rng()*.34)
    const stand=field(x*.28,z*.31)
    const y=l.height(x,z), h=(.36+.57*rng()**1.6)*(.19+.82*border)*(1-.52*f)*(.74+stand*.55)
    const density = (.58+.46*rng())*(1.23-.47*stand)
    const color=direct.clone().lerp(cool,rng()*.84).lerp(shade,f)
      .multiplyScalar(light(x,z)*density*1.61)
    const w=Math.min((near?.38+.41*rng():1.18+rng())*(.46+.56*border),h*(near?1.36:2.16))
    if(d<.91+.21*field(x*.7,z*2.45) || h<.162) {
      const span=h*(.64+.46*rng())
      stems.push(pose(x,y-.008,z,span,h*.79,span,rng()*TAU,color))
      continue
    }
    clumps.push(pose(x,y-.026,z,w,h,w,rng()*TAU,color))
    if (near && rng() < .29) {
      stems.push(pose(x,y-.012,z,h*.55,h*1.08,h*.55,rng()*TAU,color.clone().multiplyScalar(1.24)))
    }
  }
  // Leaf-litter margins, low shrubs and sparse, explicitly modelled fronds.
  for (let i=0; i<1830; i++) {
    const z=l.edge-6+rng()*(o.start-l.edge+33), x=(rng()-.5)*39
    const d=Math.abs(x-l.path(z))
    if (d<1.16 || l.forest(x,z)<.19) continue
    const y=l.height(x,z), h=.08+rng()**2*.39
    const tint = shade.clone().lerp(dirt,rng()*.91).multiplyScalar(light(x,z)*.87)
    const w=.32+1.19*rng()
    const close=d<8.2
    const width=close?h*1.24:Math.min(1.88*h,w)
    const stand=pose(x,y-.012,z,width,h,width,rng()*TAU,tint)
    if(close)stems.push(stand)
    else weeds.push(stand)
    if (d<8.4 && d>1.56 && rng()<.104) {
      const size=.46+.96*rng()
      const hue = new T.Color(0x869854).lerp(new T.Color(0x5a7b3c),rng())
      fernRows.push(pose(x,y-.02,z,size,size,size,rng()*TAU,hue.multiplyScalar(light(x,z)*.91)))
    }
  }
  const oatMat=mats.foliage('grass',wildOats(),.105)
  const blades = crossed(2,.64,1.13,.096)
  const clump=instances(group,'MEADOW/OATS',blades,oatMat,clumps)
  clump.receiveShadow=true
  verge(group,fine,l,o,light,oatMat)
  instances(fine,'MEADOW/TUFTS',blades,oatMat,weeds)
  panicles(fine,l,clumps,mats)
  const stalk = new Surface()
  // Curved silhouette blades supplement fine cutout coverage at ankle height.
  for (let i=0; i<5; i++) {
    const t=i*TAU/5, x=Math.cos(t), z=Math.sin(t), h=.78+rng()*.34
    const a=new T.Color(.3,.26,.19), b=new T.Color(.89,.82,.67), c=new T.Color(1.12,1.07,.92)
    const id=stalk.point(x*.055,0,z*.055,0,0,a)
    stalk.point(x*.055+.016*z,0,z*.055-.016*x,1,0,a)
    stalk.point(x*.14,.62*h,z*.14,0,.6,b)
    stalk.point(x*.14+.009*z,.62*h,z*.14-.009*x,1,.6,b)
    stalk.point(x*.38,h,z*.38,1,1,c)
    stalk.quad(id,id+1,id+3,id+2)
    stalk.faces.push(id+2,id+3,id+4)
  }
  const plant=mats.foliage('still',forestLitter(),.286)
  for(const [x,z,h] of [[-3.9,50,1.16],[-1.73,50.33,.92],[2.37,50.13,.83],
    [3.73,50.55,1.12],[-2.65,41.84,.88],[3.12,40.45,.76],[2.75,46.4,1.04]]){
    fernRows.unshift(pose(x,l.height(x,z),z,h,h,h,x,new T.Color(0x637449)))
  }
  instances(fine,'MEADOW/BLADES',stalk.finish(),mats.foliage('grass'),stems)
  // Interlaced flattened stalks at the dry footpath edge. The outer tufts
  // project over the thin verge and a few inward blades lie on the track.
  const bent=new Surface(), newGrowth=randomStream(43968), straw:Instance[]=[]
  for(let j=0;j<3;j++){
    const a=j*2.399+.42*newGrowth(),dx=Math.cos(a),dz=Math.sin(a)
    const reach=.45+newGrowth()*.55,height=.36+newGrowth()*.41
    const point=(u:number,v:number,t:number)=>{
      const bend=.22*u*u+v, rise=height*(1.69*u-1.45*u*u)
      return bent.point(dx*u*reach-dz*bend,rise,dz*u*reach+dx*bend,u,v,
        new T.Color(t,t*.93,t*.79))
    }
    const n=point(0,-.009,.42)
    point(0,.008,.38);point(.48,.005,.87);point(.48,-.007,.97)
    point(1,.002,1.09)
    bent.quad(n,n+1,n+2,n+3)
    bent.faces.push(n+2,n+3,n+4)
  }
  for(let i=0;i<1820;i++){
    const side=i%2?1:-1,z=.45+newGrowth()*(l.edge+3.89)
    const edge=.39+1.34*newGrowth()**.78+.56*(field(z*.389,11*side)-.46)
    const x=side*edge+l.path(z)
    if(edge<.31&&newGrowth()>.14)continue
    const f=l.forest(x,z),size=(.073+.31*newGrowth())*(.41+.59*ease(.34,1.32,edge))
    const h=size*(.27+1.39*newGrowth())*(.49+.74*ease(.28,1.32,edge))
    const tone=direct.clone().lerp(cool,newGrowth()).lerp(shade,f)
    const k=light(x,z)*(.61+.83*newGrowth())
    straw.push(pose(x,l.height(x,z)-.004,z,size,h,size,newGrowth()*TAU,tone.multiplyScalar(k)))
  }
  instances(fine,'MEADOW/PRESSED',bent.finish(),mats.foliage('grass'),straw).receiveShadow=true
  const fronds=fernRows.filter(row=>{
    let radius=row.w
    for(const t of l.trees)radius=Math.min(radius,(Math.hypot(row.x-t.x,row.z-t.z)-t.r*1.39)/.81)
    if(radius<.37)return false
    row.w=row.d=radius
    return true
  })
  instances(fine,'FLOOR/FERNS',fern(),mats.foliage('fern',leafletSkin(true),.26),fronds).receiveShadow=true

  // Three lobed, folded leaflets above a narrow stem. Repeat small groups
  // across the damp margins and vary their extent with the light field.
  const sorrel=new Surface(),sprout=randomStream(22537),clover:Instance[]=[]
  const leaflet=new T.Color()
  for(let j=0;j<9;j++){
    const a=j*2.39996,r=.29*Math.sqrt((j+.6)/9)
    const x=r*Math.cos(a),z=r*Math.sin(a)
    const h=.061+sprout()*.094,w=.032+sprout()*.036
    const arcX=Math.cos(a)*.036, arcZ=Math.sin(a)*.034
    const stem=sorrel.point(x-.002,0,z,0,0,leaflet.setRGB(.12,.16,.075))
    sorrel.point(x+.003,0,z,0,0,leaflet)
    sorrel.point(x+arcX,h,z+arcZ,0,0,leaflet.setRGB(.58,.62,.34))
    sorrel.faces.push(stem,stem+1,stem+2)
    for(let k=0;k<3;k++){
      const d=a+k*TAU/3,dx=Math.cos(d),dz=Math.sin(d)
      const tilt=(sprout()-.36)*.6
      const point=(u:number,v:number,rim:number,ink:number)=>
        sorrel.point(x+arcX+w*(u*dx-v*dz),h+w*(rim+tilt*u),z+arcZ+w*(u*dz+v*dx),0,0,leaflet.setRGB(.86*ink,ink,.77*ink))
      const o=point(0,0,0,.29)
      point(.43,-.38,.05,.64);point(.76,-.51,.13,.73)
      point(.98,-.32,.083,.91);point(.82,0,-.039,.96)
      point(.98,.29,.051,.78);point(.82,.49,.121,.87)
      point(.56,.44,.13,.69);point(.35,.29,.071,.59)
      for(let t=1;t<8;t++)sorrel.faces.push(o,o+t,o+t+1)
    }
  }
  for(let i=0;i<82;i++){
    const x=(sprout()<.5?-1:1)*(1.56+sprout()*4.39),z=l.edge+7+sprout()*33
    const count=1+sprout()**2*6
    for(let j=0;j<count;j++){
      const a=sprout()*TAU,r=sprout()*.84
      const u=x+Math.cos(a)*r,v=z+Math.sin(a)*r
      if(Math.abs(u-l.path(v))<1.21||l.trees.some(t=>(u-t.x)**2+(v-t.z)**2<(t.r*1.27)**2))continue
      const size=.61+sprout()*.94
      const hue=new T.Color(0x527136).lerp(new T.Color(0x879d5b),sprout()**2)
      clover.push(pose(u,l.height(u,v)-.003,v,size,size,size,a,hue.multiplyScalar(.14+light(u,v)*.85)))
    }
  }
  instances(fine,'FLOOR/SORREL',sorrel.finish(),mats.foliage('sorrel'),clover)

  for (let i=0; i<1300; i++) {
    const z=.5+(o.start+16)*rng(), x=(rng()-.5)*(i%2?3.55:12.6), y=l.height(x,z)
    const d=Math.abs(x-l.path(z)), f=l.forest(x,z)
    const extent = (.009+Math.pow(rng(),3)*.073) * (.41+.71*ease(.55,1.73,d))
    const color=dirt.clone().lerp(pebble,rng()*.87).multiplyScalar(light(x,z)*(.88-.34*f))
    if (f>.66 && rng()<.59) {
      const len=.067+Math.pow(rng(),1.87)*.49
      const t=pose(x,y+.004,z,.006+.018*len,len,.006+len*.021,rng()*TAU,color.multiplyScalar(.55))
      t.lean=-Math.PI*.5
      splinters.push(t)
    } else {
      stones.push(pose(x,y-.003,z,extent,.46*extent,.7*extent,rng()*TAU,color))
    }
  }
  // A scatter skirt follows each flared base. Narrow dry scales collect at
  // the trunk, occasionally spilling onto the smoother pedestrian strip.
  const litter=new Surface(), skirts:Instance[]=[]
  const hue=new T.Color(), dark=new T.Color(0x78472d), pale=new T.Color(0xb67946)
  for(let i=0;i<136;i++){
    const a=rng()*TAU,r=1.08+1.75*rng()**1.81
    const x=r*Math.sin(a),z=r*Math.cos(a)
    const h=.013+rng()*.067*ease(2.83,1.04,r)
    const phi=a+1.24*(rng()-.5),len=.115+rng()*.25
    const dx=Math.cos(phi)*len,dz=Math.sin(phi)*len
    hue.copy(dark).lerp(pale,rng()**1.27).multiplyScalar(.48)
    const u=(i%4)*.25,v=((i>>2)%2)*.5,fold=.34+.42*hash(i,66)
    const j=litter.point(x-dx+dz*fold,.001,z-dz-dx*fold,u,v,hue)
    litter.point(x-dx-dz*fold,h,z-dz+dx*fold,u,v+.5,hue.multiplyScalar(1.38))
    litter.point(x+dx-dz*fold,.004,z+dz+dx*fold,u+.25,v+.5,hue.multiplyScalar(.8))
    litter.point(x+dx+dz*fold,.002,z+dz-dx*fold,u+.25,v,hue.multiplyScalar(.84))
    litter.quad(j,j+1,j+2,j+3)
  }
  for(const t of l.trees){
    if(Math.abs(t.x)>9.4 || t.z>o.start+18)continue
    skirts.push(pose(t.x,l.height(t.x,t.z),t.z,t.r,t.r,t.r,t.angle))
  }
  instances(fine,'FLOOR/SCATTER',litter.finish(),plant,skirts).receiveShadow=true
  // The central path accumulates fine fragments too. Compress the old
  // distribution inward without adding any triangles. The raised point
  // moves off-centre on each patch while the edges stay against the soil.
  const scraps=new Surface(), fall=randomStream(42391)
  const oxide=new T.Color(0xe49a5f), moss=new T.Color(0xb7a46d)
  for(let i=0;i<1390;i++){
    const raw=(fall()-.5)*14.3,cz=l.edge+1.85+fall()*(o.start+14.6-l.edge)
    const cx=raw*(.19+.81*(Math.abs(raw)/7.15)**1.21)
    const d=Math.abs(raw-l.path(cz)),shoulder=ease(.42,2.17,d)
    const a=fall()*TAU
    const density=1+Math.floor((2.8+11.4*shoulder)*fall())
    const lighting=light(cx,cz)
    for(let k=0;k<density;k++){
      const x=cx+(fall()-.5)*1.32,z=cz+(fall()-.5)*1.16, y=l.height(x,z)
      const len=(.049+fall()**1.41*.128)*(.84+.21*shoulder)
      const span=len*(.25+.28*fall())
      const theta=a+(fall()-.5)*2.27,dx=Math.cos(theta),dz=Math.sin(theta)
      const high=.004+span*(.13+.18*hash(i,113+k))
      hue.copy(dark).lerp(fall()<.19?moss:oxide,fall()**.81)
        .multiplyScalar((.12+.92*lighting)*(.93+.64*fall()))
      const cell=(i+3*k)%8,u=(cell%4)*.25,v=(cell>>2)*.5
      const bend=(hash(i,k)-.5)*.63
      const j=scraps.point(x-dx*len+dz*span,y+.002,z-dz*len-dx*span,u,v,hue)
      scraps.point(x-dx*len-dz*span,y+.001,z-dz*len+dx*span,u,v+.5,hue.multiplyScalar(.87))
      scraps.point(x+bend*len*dx,y+high,z+bend*len*dz,u+.125*(1+bend),v+.25,hue.multiplyScalar(1.48))
      scraps.point(x+dx*len-dz*span,y+.004,z+dz*len+dx*span,u+.25,v+.5,hue.multiplyScalar(.81))
      scraps.point(x+dx*len+dz*span,y+.003,z+dz*len-dx*span,u+.25,v,hue.multiplyScalar(.74))
      scraps.faces.push(j,j+1,j+2,j+1,j+3,j+2,j+3,j+4,j+2,j+4,j,j+2)
    }
  }
  const fallen=new T.Mesh(scraps.finish(),plant)
  fallen.name='GROVE/FLOOR/DUFF'
  fallen.receiveShadow=true
  fine.add(fallen)
  const rough=new T.MeshStandardMaterial({roughness:.94,envMapIntensity:.16})
  instances(fine,'FLOOR/SCREE',new T.OctahedronGeometry(1,0),rough,stones)
  const stick=new Surface()
  const ring=[[-.5,.07,.0,.47],[-.28,0,1.25,.57],[-.07,-.44,.08,.46],[.14,-.27,-.12,.38],[.34,-.05,-2.3,.21],[.5,.1,-2.62,.096]]
  for(const [index,[y,x,z,r]] of ring.entries()){
    for(let j=0;j<3;j++){
      const a=j*TAU/3
      stick.point(x+r*Math.sin(a),y,z+r*Math.cos(a),0,0,hue)
      if(!index)continue
      const k=index*3+j,next=index*3+(j+1)%3
      stick.quad(k-3,next-3,next,k)
    }
  }
  instances(fine,'FLOOR/FALLEN',stick.finish(),rough,splinters)
  return clump
}

/** Original reconstruction. The terrain, lights, distant crowns, and visible
 * occlusion are generated once. Static arrays are retained by the GPU and scene,
 * with one optional meadow probe capture. Updates thereafter only change uniforms.
 */
export function buildGrove(options: GroveOptions) {
  const root=new T.Group(), fine=new T.Group(), medium=new T.Group()
  root.name='GROVE'
  fine.name='GROVE/FINE'
  medium.name='GROVE/MID'
  const l=layout(options), light=lightField(l)
  const mats=new GroveMaterials(canopyGaps())
  const ground=terrain(options,l,light,mats)
  root.add(ground.floor,fine,medium)
  redwoods(root,fine,l,options,mats,ground)
  woodlandDetail(medium,l,options,mats,light)
  luminousRings(root,l)
  const clumps=undergrowth(root,fine,l,options,light,mats)
  const post=plan.path.posts
  const postRows=l.markers.map(({x,z},i) =>
    pose(x,(post.height-post.burial)/2+l.height(x,z),z,1,1,1,hash(i,79)*.68-.34,
      new T.Color().setScalar(1-.37*fieldShadow(x,z,l.edge))))
  const pillars=instances(root,'MEADOW/PILLARS',
    markerGeometry(),markerMaterial(),postRows)
  // Independent panels carry slightly different waves, normal tilt
  // and field return. GR06 distinguishes a creased pair and a smoother,
  // brighter face. Association with these three posts is an estimate.
  // Parameters travel with the posts. Angles are in radians.
  const finish=l.markers.flatMap((_,i)=>{
    switch(i+1){
     case 13:return [.0479,.18,.731]
     case 20:return [-.002,.82,.866]
     case 25:return [.03,.95,1.08]
     default:return [(hash(i,80)-.4)*.041,.44+.5*hash(i,82),.68+.33*hash(i,85)]
    }
  })
  pillars.geometry.setAttribute('tension',new T.InstancedBufferAttribute(new Float32Array(finish),3))
  const probe=new MeadowProbe(pillars)
  pillars.castShadow=true
  pillars.receiveShadow=true
  pillars.userData.ids=l.markers.map(m=>m.id)
  const obstacles:GroveObstacle[] = [...l.markers]
  for (const t of l.trees) {
    if (Math.abs(t.x)<8 && t.z < options.start+16) {
      obstacles.push({id:t.id,x:t.x,z:t.z,r:t.r*1.17})
    }
  }
  // Preserve a sample of the actual forest edge in Low. The planted
  // sequences are already shuffled, with the most exposed anchors first.
  const density=new Map([
    ['FLOOR/HAZEL/0',.24],['FLOOR/HAZEL/1',.24],['FLOOR/REDWOOD-SPRAYS',.19],
    ['FLOOR/ROOTS',1],['FLOOR/SCATTER',.39],['FLOOR/FERNS',.24],['FLOOR/SORREL',.18],
    ['MEADOW/BLADES',.16],['MEADOW/PRESSED',.27],['MEADOW/OATS',.56],['MEADOW/VERGE',0]
  ])
  const scalable:{mesh:T.InstancedMesh,ratio:number}[]=[]
  for(const [name,ratio] of density){
    const mesh=root.getObjectByName('GROVE/'+name)
    if(mesh?.parent===fine)medium.add(mesh)
    if(mesh instanceof T.InstancedMesh)scalable.push({mesh,ratio})
  }
  function setLow(low:boolean) {
    fine.visible=!low
    probe.setLow(low)
    for(const {mesh,ratio} of scalable){
      mesh.count=Math.round(mesh.instanceMatrix.count*(low?ratio:1))
      mesh.visible=mesh.count>0
    }
  }
  setLow(options.low??false)
  root.userData.planting={
    largeTrees:l.trees.length, lit:l.lamps.length, markers:l.markers.length,
    obstacles:obstacles.length, clumps:clumps.instanceMatrix.count
  }
  const ready=mats.load()
  function update(time:number,px:number,pz:number,reduced:boolean) {
    mats.update(time,px,pz,reduced)
  }
  function capture(renderer:T.WebGLRenderer,scene:T.Scene,night=false) {probe.capture(renderer,scene,night)}
  function dispose() {probe.dispose();mats.dispose()}
  return {root,obstacles,setLow,ready,update,capture,dispose,textures:mats.extraMaps,invalidate:probe.invalidate}
}

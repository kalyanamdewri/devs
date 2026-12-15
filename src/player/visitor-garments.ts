import { hand } from './visitor-hand'
import { Tailor, crease, dye, ramp, panel, subdivide, trim, tau } from './visitor-pattern'
import type { Binding, Joint, Point, Section, Sculpt } from './visitor-pattern'

const { sin, cos, max, PI, abs, exp } = Math
const bell = (x: number, radius: number) => exp(-(x*x)/(radius*radius))

export function arm(t: Tailor, spine: Joint, s: number) {
  const name = s < 0 ? '.l' : '.r'
  const shoulder = t.joint('shoulder'+name, [174*s, 1362, 0], spine)
  const elbow = t.joint('elbow'+name, [209*s, 1075, 0], shoulder)
  const wrist = t.joint('wrist'+name, [223*s, 824, 0], elbow)
  const skin: Binding = (y, x) => {
    if (y < 869) return [wrist, elbow, ramp(802, 855, y)]
    if (y < 1165) return [elbow, shoulder, ramp(1000, 1154, y)]
    return [shoulder, spine, ramp(1246, 1410, y) * (1 - ramp(141, 236, abs(x)))]
  }
  const shape: Section[] = [
    [827, 27, 31, 0, 223*s, .36], [828, 33, 36, 0, 223*s, .75], [831, 36, 38, 0, 223*s], [852, 38, 41, 0, 223*s],
    [859, 39, 41, 0, 223*s, .72], [866, 50, 51, 0, 223*s], [877, 54, 55, 0, 223*s],
    [890, 48, 51, 0, 223*s, .78], [901, 51, 53, 1, 223*s],
    [923, 48, 54, 1, 221*s], [948, 51, 57, 1, 219*s], [975, 53, 58, 1, 217*s],
    [1007, 55, 60, 2, 214*s], [1023, 56, 61, 1, 212*s], [1037, 52, 54, 1, 211*s, .79],
    [1054, 59, 63, 1, 210*s], [1063, 54, 60, 1, 209*s, .8], [1072, 59, 63, 0, 209*s],
    [1092, 56, 58, 0, 209*s], [1114, 57, 61, -1, 207*s], [1137, 57, 64, 1, 204*s],
    [1159, 55, 65, 0, 202*s], [1180, 57, 66, 1, 201*s],
    [1200, 58, 68, 1, 198*s], [1224, 59, 68, 2, 196*s], [1246, 61, 71, 2, 193*s],
    [1273, 63, 74, 2, 190*s], [1296, 65, 75, 2, 186*s], [1312, 66, 76, 1, 182*s, .8],
    [1316, 66, 76, 1, 182*s], [1332, 66, 76, 1, 179*s],
    [1352, 65, 75, 1, 174*s], [1372, 62, 70, 1, 166*s], [1392, 56, 60, 1, 151*s],
    [1408, 40, 44, 0, 131*s], [1421, 26, 32, 0, 109*s, .81],
  ]
  const gather: Sculpt = (v,a) => {
    const h = v.y
    const side = sin(a)*s
    const forward = cos(a)
    if (h<=859) {
      const rib = .68*cos(14*a)
      v.color = dye.cuff
      v.x += rib*sin(a)
      v.z -= rib*cos(a)
      v.tone *= .91+.12*rib
      return
    }
    if (h>1312) v.color = dye.yoke
    const shell = ramp(856,889,h)*ramp(1352,1231,h)
    const crinkle = 2.27*cos(a*4 + h*.043 + s*.77) + .98*sin(7*a + h*.031)
    v.x += crinkle*sin(a)*shell
    v.z -= crinkle*cos(a)*shell
    const elbow = ramp(935,1030,h)*ramp(1171,1108,h)
    v.y += 8.6*cos(a+h*.038)*elbow
    v.y += (8.6 - 19*side)*ramp(1231,1308,h)*ramp(1409,1351,h)
    v.tone *= .86 + .21*side*(1-ramp(1316,1383,h))
    v.tone *= 1-.24*bell(h-1313,3.8)-.19*bell(h-861,5.1)
    // Compression fans around the rib cuff and inside bend of the elbow.
    const down = .81 + .21*cos(a-1.72)
    const flex = .71 + .32*forward
    crease(v,a,h-881-6*side+9*forward,8,4.1*down)
    crease(v,a,h-898-12*forward-3*s,9,4.4)
    crease(v,a,h-930-17*side-21*forward,12,3.7*down)
    crease(v,a,h-981+38*forward*s,14,3.5)
    crease(v,a,h-1027-18*cos(2*a+.57*s),11,5.1*flex)
    crease(v,a,h-1049+14*side-9*forward,9,4.2)
    crease(v,a,h-1087+18*forward-19*side,10,6.2*flex)
    crease(v,a,h-1118-18*forward+9*side+7*s,12,5.8)
    crease(v,a,h-1159+24*side-17*forward,14,3.1)
    crease(v,a,h-1201-37*forward-11*s,16,4.2)
    crease(v,a,h-1257-18*side,16,2.8)
    crease(v,a,h-1344-33*side,17,2.5)
  }
  const cloth = subdivide(shape,11.7)
  const shell = panel(t,cloth,dye.shell,skin,28,gather)
  const ridge = (y: number) => s*(2.03+.064*sin(y*.033))
  const seam = cloth.filter(([h]) => h>=866 && h<=1312)
  t.seam(seam.map(([h]) => shell(h,ridge(h),1.1)),3,dye.fold,skin,4)
  t.seam(seam.map(([h]) => shell(h,ridge(h)+s*.065,.87)),1.7,dye.shell,skin,4)
  for (const edge of [832,852,1314]) {
    t.seam(Array.from({ length:29 }, (_, i) => shell(edge,i*tau/28,1)),
      2.6,edge>1000 ? dye.terracotta : dye.fold,skin,4)
  }
  for (const back of [0,1]) {
    const path = Array.from({ length:19 }, (_, i) => {
      const h = 1222 + 10*i
      const a = -1.31 + .84*ramp(1222,1320,h) + .28*ramp(1352,1415,h)
      return shell(h,back ? PI-s*a : s*a,1.15)
    })
    t.seam(path.slice(0,10),2.3,dye.fold,skin,4)
    t.seam(path.slice(9),2.6,dye.yoke,skin,4)
  }
  return { shoulder, elbow, wrist, curl:hand(t,wrist,elbow,s) }
}

export const legLength = { upper: .425, lower: .414, ankle: .085, seat: .46 }
export function leg(t: Tailor, pelvis: Joint, s: number) {
  const name = s < 0 ? '.l' : '.r'
  const x = 88 * s
  const hip = t.joint('hip'+name, [x, 924, 0], pelvis)
  const seatPanel = t.joint('seat'+name, [x, 924, 0], hip)
  const knee = t.joint('knee'+name, [x, 499, 0], hip)
  const ankle = t.joint('ankle'+name, [x, 85, 0], knee)
  const skin: Binding = (y, _, z) => {
    if (y < 165) return [ankle, knee, ramp(85, 147, y)]
    if (y > 826) return [seatPanel, pelvis, ramp(860 - z * .12, 986 - z * .2, y)]
    return [knee, seatPanel, ramp(425, 573, y)]
  }
  const cut: Section[] = [
    [136, 49, 51, -1, x, .8], [139, 52, 55, -1, x], [155, 52, 56, -1, x],
    [158, 49, 53, -1, x, .72], [165, 54, 58, 0, x], [180, 57, 59, 0, x],
    [216, 53, 57, 2, x], [262, 55, 62, 7, x], [319, 60, 68, 11, x],
    [369, 63, 71, 9, x], [413, 61, 64, 3, x], [444, 57, 61, 0, x, .87],
    [467, 60, 65, -1, x], [476, 59, 66, -2, x, .88], [495, 62, 70, -3, x],
    [521, 61, 70, -2, x], [539, 65, 68, 0, x], [551, 62, 69, 0, x, .84],
    [578, 65, 69, 0, x], [623, 68, 73, 1, x], [696, 78, 81, 1, x],
    [754, 82, 86, 3, x], [805, 86, 91, 1, x], [853, 87, 100, 2, x],
    [888, 89, 103, 3, x], [928, 82, 102, 2, x], [971, 71, 84, 0, x],
  ]
  const taper: Sculpt = (v,a) => {
    const h = v.y, side = sin(a)*s, rear = max(0,-cos(a))
    const wrinkle = sin(5*a+h*.028+s*.7)*1.46
    v.z -= wrinkle*cos(a)
    v.x += wrinkle*sin(a)
    if (h <= 155) {
      v.color = dye.seam
      v.y += 2.4*cos(a+s)
      v.tone *= .74 + .075*sin(a*11)
      return
    }
    if (h > 754) {
      v.tone *= .89 + .12*side - .38*ramp(821,891,h)
      v.x -= s*(6 + 18*(1-side))*ramp(753,888,h)
    }
    const ankle = ramp(150,177,h)*ramp(285,223,h)
    const knee = ramp(396,471,h)*ramp(635,562,h)
    v.y += 9*sin(a+h*.052)*knee + 4.6*cos(2*a+h*.048)*ankle
    v.tone *= 1 - .16*bell(h-169,11) - .09*bell(h-518,43)*rear - .13*bell(h-782,62)*rear
    crease(v,a,h-180-12*side,11,3.8)
    crease(v,a,h-207+25*cos(a),11,4.5)
    crease(v,a,h-247-32*side-8*s,17,2.8)
    crease(v,a,h-412-34*cos(a),16,4.1)
    crease(v,a,h-454+31*side+8*s,12,4.7)
    crease(v,a,h-484-22*cos(a)+17*side,10,4.9*rear)
    crease(v,a,h-512+14*side,13,5.1*rear)
    crease(v,a,h-538-21*side,12,3.9*rear)
    crease(v,a,h-576+39*side,18,3.1)
    crease(v,a,h-722+44*cos(a)-38*side,19,3.7*side*side)
    crease(v,a,h-813-27*side,13,4.2*max(0,cos(a)))
  }
  const cloth = subdivide(cut,17)
  const shell = panel(t,cloth,dye.twill,skin,24,taper)
  const leg = cloth.filter(([h]) => h>=139 && h<=888)
  t.seam(leg.map(([h]) => shell(h,s*(PI/2+.047*sin(h/54)),1.1)), 3.2,dye.dart,skin,4)
  t.seam(Array.from({length:25},(_,i) => shell(151,i*tau/24,.76)),2.2,dye.dart,skin,4)
  // Folded patch, clipped lower corners and double-turned pocket opening.
  const pocket = (u: number, v: number, raise: number) => {
    const a = PI - s*((u-.5)*1.21 + .18 - .06*v)
    const h = 747 + v*107 + (1-v)*39*abs(u-.5) + 9.2*u
    return shell(h,a,raise)
  }
  t.patch(7,8,skin,(u,v) => trim(pocket(u,v,2.9),dye.twill,.86+.13*sin(PI*u)),s>0)
  for (const edge of [0,1]) {
    t.seam(Array.from({length:10},(_,i) => pocket(i/9,edge,3.7)),2.3,dye.seam,skin,4)
    t.seam(Array.from({length:9},(_,i) => pocket(edge,i/8,3.7)),2.2,dye.seam,skin,4)
  }
  t.seam(Array.from({length:10},(_,i) => pocket(i/9,.904,3.45)),2.2,dye.dart,skin,4)
  t.loft([[75, 39, 45, 0, x], [106, 38, 41, 1, x], [169, 40, 45, 1, x]], dye.cuff, skin, 14)
  const toe = t.joint('toe'+name, [x, 14, -122], ankle)
  const rocker: Binding = (_, __, z) => [ankle, toe, ramp(-104, -145, z)]
  shoe(t, rocker, x, s)
  return { hip, knee, ankle, toe, seatPanel }
}

function shoe(t: Tailor, ankle: Binding, x: number, s: number) {
  // Flatten the sides around a gently asymmetric last, with turned-up front edge.
  const last: Sculpt = (v, a) => {
    v.x += s * (-5 * cos(a) + 3) + 5 * sin(a) * cos(a)
    v.x += 9 * sin(a) * abs(cos(a))
    v.y += 9 * ramp(-130, -188, v.z)
  }
  t.loft([[0, 49, 126, -55, x], [4, 53, 130, -55, x], [10, 54, 131, -55, x]],
    dye.rubber, ankle, 24, last)
  t.loft([[9, 54, 131, -55, x, .82], [13, 55, 131, -55, x], [24, 54, 131, -55, x],
    [27, 53, 131, -55, x, .78], [31, 53, 130, -55, x]], dye.sole, ankle, 24, last)
  const top = panel(t,[
    [29,52,129,-55,x],[42,52,126,-55,x],[53,51,114,-49,x],
    [64,48,97,-33,x],[76,46,78,-17,x],[89,44,68,-7,x],
    [96,44,64,-4,x],[102,43,59,-1,x],[109,41,55,1,x],
    [112,39,52,1,x,.73], [110,34,46,2,x,.48],
  ],dye.suede,ankle,24,last)
  const welt = Array.from({ length:25 }, (_, i) => top(34,i*tau/24,1.6))
  t.seam(welt,2.8,dye.sole,ankle,4)
  t.seam(Array.from({ length:13 }, (_,i) => top(49,(i-6)*tau/24,1.5)),
    2.4,dye.terracotta,ankle,4)
  t.patch(6,8,ankle,(u,v) => trim(top(58+50*v,(u-.5)*1.13,3),dye.suede,.7))
  for (let i=0; i<5; i++) {
    const h = 61 + 8.5*i
    for (const side of [-1,1]) {
      const [px,py,pz] = top(h,side*.48,3.8)
      t.seam([[px,py,pz],[px,py+1.8,pz-1.5]],7.9,dye.brass,ankle,6)
      if (i===4) continue
      const path = Array.from({length:7},(_,k): Point => {
        const u = k/6
        const p = top(h+8.5*u,side*.48*(1-2*u),6+1.5*side*sin(PI*u))
        p[1] += 2.4 + 1.6*sin(PI*u)
        return p
      })
      t.seam(path,4.68,dye.cotton,ankle,5)
    }
  }
  for (const side of [-1,1]) {
    t.seam(Array.from({length:9}, (_,i) => top(59+5.5*i,side*.57,2.6)),
      2.9,dye.terracotta,ankle,4)
    t.seam([[x,97,-72],[x+side*13,107,-76],[x+side*24,111,-78],
      [x+side*29,108,-77],[x+side*25,104,-74],[x+side*11,101,-73],[x,98,-73]],
      3.1,dye.cotton,ankle,4)
  }
  t.patch(10,5,ankle,(u,v) => {
    const a = PI+1.92*(u-.5)
    const h = 35 + v*(43 + 9*sin(u*PI))
    return trim(top(h,a,2.3),dye.fold,.91+.19*v)
  })
  t.seam(Array.from({length:11},(_,i) => top(78+9*sin(i*PI/10),PI+1.92*(i/10-.5),3)),
    2.5,dye.suede,ankle,4)
  t.seam(Array.from({length:25},(_,i) => top(106,i*tau/24,1)),4.5,dye.suede,ankle,5)
  t.seam([[x,64,66],[x,95,63],[x,119,62],[x,118,52],[x,97,50]],
    9,dye.terracotta,ankle,6)
}

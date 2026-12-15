import { Tailor, crease, dye, ramp, sides, subdivide, tau, panel, trim } from './visitor-pattern'
import type { Binding, Joint, Point, Section, Sculpt, Vertex } from './visitor-pattern'

const { sin, cos, max, abs, exp, PI } = Math
const bell = (x: number, radius: number) => exp(-(x*x)/(radius*radius))

function baseLayer(t: Tailor, spine: Joint, neck: Joint) {
  const skin: Binding = y => [spine, neck, ramp(1390, 1505, y)]
  t.loft([[1350,80,64], [1410,56,53,-4,0,.7], [1469,47,48,-9,0,.81],
    [1491,46,49,-11], [1505,49,53,-15], [1530,56,57,-16]], dye.skin, skin, 26,
    (v,a) => {
      const tendons = bell(abs(v.x)-31-.35*(v.y-1490),6)
      v.tone *= .81 + .09*sin(a) - .22*ramp(1459,1491,v.y)*max(0,cos(a)) + .07*tendons
      v.z -= 1.7*tendons*cos(a)
    })
  t.loft([[1313, 2, 5, -122], [1344, 29, 12, -104], [1380, 48, 18, -89], [1408, 59, 20, -77],
    [1420, 56, 19, -68], [1432, 47, 23, -52], [1443, 32, 17, -46]], dye.cotton, spine, 20)
  t.loft([[1404,97,89,-6,0,.67], [1421,86,80,-6], [1439,74,71,-7],
    [1448,65,61,-7], [1453,58,57,-8,0,.72]], dye.cotton, skin, 32)
  const roll: Section[] = [
    [1427,74,70,-7,0,.44],[1429,81,75,-7,0,.74],[1432,83,76,-7],
    [1438,79,73,-7],[1445,73,69,-7],[1453,68,65,-8],
    [1458,64,61,-8],[1460,60,57,-8,0,.82],[1458,50,50,-8,0,.45],
  ]
  t.loft(roll,dye.cotton,skin,68,(v,a) => {
    const rib = cos(33*a)
    v.x += .82*rib*sin(a)
    v.z -= .79*rib*cos(a)
    v.y += 3*sin(2*a+.32) + 1.1*cos(5*a)
    v.tone *= .90 + .095*rib - .23*ramp(1453,1460,v.y)
    crease(v,a,v.y-1446+7*sin(a),4.7,1.7)
  })
}

function hood(t: Tailor, spine: Joint) {
  const fall = t.joint('hood',[0,1410,72],spine)
  const weight: Binding = y => [spine,fall,.91*ramp(1400,1205,y)]
  const shape = (a: number, u: number, inner = false): Vertex => {
    const back = max(0,-cos(a))
    const width = 16 + 119*sin(u*1.46)**.75 - (inner ? 7 : 0)
    const depth = 12 + 54*sin(u*1.5) - (inner ? 7 : 0)
    const x = width*sin(a) + 8*sin(4*u+.4)
    const y = 1160 + (253-75*back**2)*u + 14*sin(a)**2*(1-u) + 5*sin(2*a+.2)
    const z = 119 - 21*u - depth*cos(a) + 4*sin(5*a+3.6*u) - 4*sin(9*u-.3)
    const v: Vertex = { x,y,z, color:inner ? dye.facing : dye.shell,
      tone:inner ? .28+.44*u : .85 + .14*back - .21*bell(u-.93,.051) }
    crease(v,a,y-1218+.43*x,12,5.6)
    crease(v,a,y-1252-.62*x,13,6.7)
    crease(v,a,y-1344+.37*x+34*back,12,5.9)
    crease(v,a,x+13*cos(4*u),12,4.2*back)
    return v
  }
  t.patch(44,16,weight,(u,v) => shape(tau*u,v))
  t.patch(44,6,weight,(u,v) => shape(tau*u,v,true),true)
  const rim: Point[] = [], piping: Point[] = []
  for (let i=0; i<=44; i++) {
    const a = i*tau/44
    const {x,y,z} = shape(a,1)
    rim.push([x-2.5*sin(a), y, z+2.5*cos(a)])
    piping.push([x+4.8*sin(a), y+1.1, z-4.8*cos(a)])
  }
  t.seam(rim,16,dye.fold,weight,7)
  t.seam(piping,2.1,dye.shell,weight,4)
  for (const shift of [-.024,.024]) {
    t.seam(Array.from({length:17}, (_, i) => {
      const p = shape(PI+shift,i/16)
      return [p.x,p.y,p.z+.68]
    }), 2.2, shift>0 ? dye.fold : dye.shell, weight, 4)
  }
  return fall
}

function pull(t: Tailor, spine: Joint, s: number) {
  const cord = t.joint('drawstring' + (s<0 ? '.l' : '.r'), [72*s,1399,-89], spine)
  const length = s > 0 ? 34 : 0
  t.seam([[56*s,1375,-91],[78*s,1407,-72],[104*s,1422,-25],
    [120*s,1418,28],[129*s,1396,69],[125*s,1379,104]],
    [10,30,38,42,36,18], dye.fold, spine, 10)
  t.oval([72*s,1399,-87],[7.1,6.8,4],dye.brass,spine,10,5)
  t.oval([72*s,1399,-89.7],[4.8,4.6,2.5],dye.facing,spine,9,4)
  t.seam([[72*s,1400,-90],[73*s,1394,-95],[76*s,1371,-106],[74*s,1345,-114],
    [71*s,1320,-124],[69*s,1300,-130],[68*s,1280,-131],[64*s,1244-length,-134]],
    4.3,dye.cotton,cord,7)
  t.seam([[64*s,1245-length,-134],[63.7*s,1242-length,-134],
    [62*s,1229-length,-134],[62*s,1227-length,-134]], [5.4,6.2,5.8,5.2],dye.brass,cord,6)
  return { cord, s }
}

function hardware(t: Tailor, shell: ReturnType<typeof panel>, body: Binding, spine: Joint) {
  // Double-lapped placket. The tape follows the triangulated front through
  // every compression fold instead of bridging between idealized chest radii.
  t.patch(6,51,body,(u,v) => {
    const x = u-.5
    const tone = [1,.61,.94,.44,.98,.66,1][Math.round(6*u)]
    return trim(shell(899+418*v,.133*x,2.0+2.2*cos(x*PI)),dye.fold,tone)
  })
  for (const s of sides) {
    t.seam(Array.from({length:42},(_,i) => shell(899+i*10.12,.053*s,3.2)),2.6,dye.facing,body,4)
    t.seam([[0,1315,-129],[28*s,1347,-111],[50*s,1380,-98],[68*s,1415,-83]],
      [8,12,11,9],dye.facing,spine,7)
    t.seam([[3*s,1315,-132],[31*s,1347,-114],[53*s,1380,-102],[71*s,1415,-86]],
      [2.2,2.1,2.1,1.6],dye.fold,spine,4)
  }
  for (let i=0; i<83; i++) {
    const y = 905 + 4.85*i
    t.patch(2,2,body,(u,v) => {
      const a = ((u-.5)*.034 + .004*(i%2 ? -1 : 1))
      return trim(shell(y+3.2*v,a,5.2+sin(PI*v)),dye.brass,.68+.26*v)
    })
  }
  t.oval([0,1310,-132],[6.2,8,5.2],dye.brass,spine)
  t.seam([[3,1312,-138],[3,1303,-141],[-1,1299,-142],[-6,1303,-141],[-4,1312,-138]],
    2.6,dye.brass,spine,6)
  t.seam([[-2,1302,-142],[-5,1296,-144],[-8,1283,-144],[-9,1281,-144]],
    [4.6,7.1,6.3,5.8],dye.yoke,spine,6)
  t.oval([-8,1285,-147],[1.8,1.8,.9],dye.brass,spine,6,4)
}

function welt(t: Tailor, shell: ReturnType<typeof panel>, body: Binding, s: number) {
  function path(u: number, v: number, gap: number): Point {
    const y = 971 + 126*v + 9*u
    const a = s*(.89 - .46*v + .12*u)
    return shell(y,a,gap)
  }
  t.patch(6,18,body,(u,v) => {
    const i = Math.round(u*6)
    const lift = [1.3,3,1.9,2.4,6.1,4.6,1.6][i]
    const tone = [.91,.78,.48,.38,1.10,.90,.95][i]
    return trim(path(u-.5,v,lift), i>3 ? dye.shell : dye.fold,tone)
  }, s<0)
  t.seam(Array.from({length:18},(_,i) => path(.22,i/17,5.9)),1.73,dye.fold,body,4)
  t.seam(Array.from({length:18},(_,i) => path(-.34,i/17,3.2)),1.52,dye.thread,body,4)
  for (const edge of [0,1]) {
    t.seam([path(-.5,edge,1.9),path(0,edge,2.9),path(.5,edge,2)],3.2,dye.fold,body,4)
  }
  t.seam([path(-.05,.93,5),path(-.08,.914,8),path(-.15,.843,10)], [4.9,5.7,4.6],dye.brass,body,6)
}

export function jacket(t: Tailor, hips: Joint, spine: Joint, neck: Joint) {
  const body: Binding = y => [hips,spine,ramp(941,1120,y)]
  baseLayer(t,spine,neck)
  const fit: Section[] = [
    [897,163,116,4,0,.68], [900,167,118,4,0,.84],
    [926,167,119,4], [931,170,120,4], [936,165,117,4,0,.57],
    [948,177,126,4], [964,180,128,6], [986,174,125,4,0,.97],
    [1007,169,119,3,0,.92], [1019,170,119,2], [1050,160,115,2],
    [1086,155,112,1], [1144,152,111], [1210,159,114,-5],
    [1265,171,121,-9], [1297,176,121,-8], [1318,181,118,-5],
    [1323,183,115,-4], [1332,186,111,-3], [1353,195,105,-1], [1370,196,101],
    [1389,185,96,1], [1408,158,89,1,0,.86], [1422,114,75,2,0,.83],
    [1434,78,65,0,0,.75], [1438,58,58,-3,0,.75],
  ]
  const drape: Sculpt = (v,a) => {
    const q = sin(a), c = cos(a), h = v.y
    const side = abs(q), back = max(0,-c), front = max(0,c)
    const below = 1-ramp(1070,1390,h)
    const hem = 1-ramp(936,1010,h)
    const soft = ramp(935,972,h)
    if (h <= 936) v.color = dye.fold
    v.x *= 1 + hem*(.114 + .09*c*c)
    v.z -= 30*hem*q*q*c
    v.y += hem*(3.4*sin(3*a+.51) + 1.6*sin(6*a))
    v.y += (13*side + 4.2*sin(2*a+.61))*ramp(1190,1318,h)*(1-ramp(1337,1400,h))
    if (h>1318) {
      const liner = back>.46 && h>1340
      v.color = liner ? dye.facing : dye.yoke
      if (liner) v.tone *= .66 + .20*ramp(1390,1435,h)
      v.x *= 1 - .095*ramp(1318,1369,h)*ramp(94,168,abs(v.x))
    }
    const f = (sin(7*a+h/56) + .42*sin(13*a-h/20))*soft*below
    v.z -= 5.1*f*c
    v.x += 4.3*f*q
    const hoodShadow = ramp(1128,1250,h)*back**2
    v.tone *= 1-.48*hoodShadow - (.27-.16*ramp(1318,1380,h))*side + .105*f
    v.tone *= 1 - .29*bell(h-1318,4.2) - .29*bell(h-936,6)
      - .13*bell(h-911,16)*(.5+.5*cos(27*a))
    crease(v,a,h-972-17*sin(2*a+.6),9,5.1*(.7*back+side))
    crease(v,a,h-994-26*sin(2*a+1.5),11,5.5*(.52*back+side))
    crease(v,a,h-1032-37*sin(2*a+.8),12,4.7*side)
    crease(v,a,h-1061+28*sin(2*a+.2),12,5.6*back*soft)
    crease(v,a,h-1075+26*c-37*q,13,6.1*side)
    crease(v,a,h-1147-48*sin(2*a+.2),13,6.2*side**2)
    crease(v,a,h-1218+88*c*c+11*q,14,6.6*side**3)
    crease(v,a,h-1251-.24*abs(v.x)+13*sin(3*a),10,3.9*side)
    crease(v,a,h-1338-.26*abs(v.x),10,3.8*front)
    crease(v,a,v.x+9*sin(h/48)-.17*(h-1030),21,5.6*below*back*soft)
    crease(v,a,abs(v.x)-61+.13*(h-1080),17,3.7*below*back*soft)
    if (c>0) {
      crease(v,a,abs(v.x)-51-25*sin(h/59),16,3.6*below*soft)
      v.tone *= .67 + .33*ramp(2,26,abs(v.x))
    }
  }
  const pattern = subdivide(fit,9.3)
  const shell = panel(t,pattern,dye.shell,body,56,drape)
  for (const s of sides) {
    welt(t,shell,body,s)
    const darts = pattern.filter(([y]) => y>=948 && y<=1318)
    t.seam(darts.map(([y]) => shell(y,PI-s*(.62+.031*sin(y*.018)),1.1)),
      3.3,dye.fold,body,5)
    t.seam(darts.map(([y]) => shell(y,PI-s*(.65+.031*sin(y*.018)),.69)),
      1.7,dye.shell,body,4)
  }
  for (const h of [903,926,1320]) {
    const edge = Array.from({length:57},(_,i) => shell(h,i*tau/56,1.16))
    t.seam(edge,h===1320 ? 2.45 : 2,h===1320 ? dye.terracotta : dye.cuff,body,4)
  }
  hardware(t,shell,body,spine)
  const cords = sides.map(s => pull(t,spine,s))
  const fall = hood(t,spine)
  return (time: number, cycle: number, gait: number, brisk: number, turn: number, shift=0) => {
    const phase = tau*cycle
    const lateral = .007*sin(time*1.1) + gait*(.017+.021*brisk)*sin(phase-.83)
    const bounce = gait*(.5+.5*cos(2*phase-.42))
    fall.node.rotation.set(-(.03+.064*brisk)*bounce - .029*shift, -.37*lateral, lateral-.026*turn)
    for (const {s,cord} of cords) {
      cord.node.rotation.x = .018 + (.038+.070*brisk)*bounce + .33*shift
      cord.node.rotation.z = -1.9*lateral + .061*turn + s*.038*bounce
    }
  }
}

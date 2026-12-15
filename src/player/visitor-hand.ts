import { dye, ramp, Tailor } from './visitor-pattern'
import type { Binding, Joint, Point, Section } from './visitor-pattern'

const { sin, cos, exp, abs, max, PI } = Math
const bell = (x: number, r: number) => exp(-(x*x)/(r*r))
const mix = (a: number, b: number, t: number) => a+(b-a)*t

/** The back of the hand faces local +X on the right. Knuckle relief is
 * continuous with the palm and the web tapers between the finger roots. */
function palm(t: Tailor, wrist: Joint, elbow: Joint, s: number) {
  const x = s*223
  const skin: Binding = y => [wrist, elbow, ramp(808, 853, y)]
  t.loft([
    [724, 6, 27, -.4, x, .76], [727, 9, 32, -.7, x, .9],
    [732, 11.5, 35, -.9, x], [738, 13.7, 36.6, -.8, x],
    [745, 14.8, 37, -1, x], [753, 15.2, 36, -1, x],
    [763, 16, 34.6, -.8, x], [774, 16.8, 33, -.46, x],
    [789, 17.5, 30, -.5, x], [803, 17.8, 27, -.1, x],
    [815, 18.1, 25.4, 0, x, .83], [823, 18.6, 25, 0, x, .74],
    [835, 20.6, 26, 0, x, .63], [854, 24, 31, 0, x, .52],
  ], dye.skin, skin, 32, (v,a) => {
    const dorsal = s*sin(a)
    const knuckle = bell(v.y-740, 10)
    const fan = 1-ramp(743,808,v.y)
    const cord = (.5-.5*cos(v.z*PI/8.82))**2
    // Extensor tendons, a gently convex palm and the thenar eminence.
    v.x += s*(max(0,dorsal)*cord*(.68+2.2*knuckle)*fan -
      5.1*max(0,-dorsal)*bell(v.y-779,23)*bell(v.z+17,15))
    v.x -= s*(1.7*bell(v.y-780,19) + 1.9*cos(a)**2*fan)
    v.z -= 5.6*bell(v.y-771,18)*max(0,cos(a))
    v.y += fan*(3.2*(1-cord) - 5.7*ramp(8,29,v.z))
    v.tone *= .92 + .057*dorsal + .05*fan*cord - .12*knuckle*(1-cord)
    v.warmth = .52*knuckle - .08*dorsal
  })
}

const fingers = ['index', 'middle', 'ring', 'little']

function digit(t: Tailor, wrist: Joint, s: number, index: number) {
  const name = fingers[index] + (s < 0 ? '.l' : '.r')
  const x = 223*s
  const z = [-26.3, -8.8, 8.9, 25.6][index]
  const length = [72, 77, 70, 57][index]
  const root = [740, 741, 739, 735][index]
  const tip = root - length
  const radius = [8.46, 8.66, 8.19, 7.35][index]
  const spread = (u: number) => z + (index-1.46)*1.57*(1-u)
  const k = t.joint('knuckle.'+name, [x,root,z], wrist)
  const m = t.joint('middle.'+name, [x,tip+.52*length,spread(.52)], k)
  const d = t.joint('tip.'+name, [x,tip+.237*length,spread(.237)], m)
  const flex: Binding = y => {
    const u = (y-tip)/length
    if (u < .36) return [d,m,ramp(.16,.31,u)]
    if (u < .73) return [m,k,ramp(.425,.61,u)]
    return [k,wrist,ramp(.855,1.08,u)]
  }
  const profile = [
    [0,.25], [.012,.46], [.035,.63], [.07,.72], [.126,.75],
    [.19,.77], [.22,.80], [.248,.83], [.287,.78], [.39,.81],
    [.46,.85], [.49,.90], [.54,.93], [.593,.89], [.719,.913],
    [.815,.95], [.91,.98], [1.016,1.11], [1.09,.91],
  ]
  const sections: Section[] = profile.map(([u,r]) => [
    tip + u*length, r*radius, .983*r*radius, spread(u), x, .98,
  ])
  t.loft(sections,dye.skin,flex,10,(v,a) => {
    const u = (v.y-tip)/length
    const pad = bell(u-.105,.091)
    const joint = bell(u-.51,.075) + .75*bell(u-.235,.046)
    const crease = bell(u-.474,.016) + .79*bell(u-.225,.018)
    const web = ramp(.72,.976,u)
    v.x += (v.x-x)*.21*web + .93*s*web
    v.x -= s*(.8*pad + .81*ramp(.66,1.04,u)*abs(index-1.5))
    v.tone *= .975 + .05*s*sin(a) - .15*crease - .11*ramp(.78,.98,u)
    v.warmth = .49*joint + .32*pad
  })
  t.patch(5,5,d,(u,v) => {
    const w = 2*u-1
    const h = (.048 + .135*v) + .014*w*w*(1-2*v)
    const dz = radius*.49*w*(1-.24*(2*v-1)**2)
    const surface = radius*(.80 - .13*w*w + .018*sin(v*PI)) - .58
    return {
      x:x+s*surface, y:tip+length*h, z:spread(h)+dz,
      color:dye.nail, tone:.84 + .12*sin(v*PI) + .21*(1-ramp(0,.19,v)),
    }
  }, s<0)
  return { k, m, d, index }
}

function thumb(t: Tailor, wrist: Joint, s: number) {
  const name = 'thumb' + (s < 0 ? '.l' : '.r')
  const palm = t.joint('base.'+name,[218*s,780,-19],wrist)
  const knuckle = t.joint('knuckle.'+name,[209*s,758,-38],palm)
  const tip = t.joint('tip.'+name,[199*s,735,-46],knuckle)
  const bind: Binding = y => {
    if (y<746) return [tip,knuckle,ramp(728,743,y)]
    if (y<770) return [knuckle,palm,ramp(749,766,y)]
    return [palm,wrist,ramp(771,791,y)]
  }
  const path: Point[] = [
    [222*s,789,-12], [217*s,779,-20], [214*s,771,-28],
    [211*s,765,-34], [209*s,758,-38], [205*s,749,-42],
    [202*s,742,-44], [199*s,735,-46], [197*s,729,-46],
    [195*s,723,-45], [194*s,719,-44], [193*s,717,-43],
  ]
  t.seam(path,[28,30,27,25,23,20.1,19.5,19.8,18.6,17.5,13.2,6],dye.skin,bind,10)
  t.patch(5,5,tip,(u,v) => {
    const a = (u-.5)*1.17*(1-.23*(v*2-1)**2)
    return {
      x:s*(195.4 + v*3.8 + 9.9*cos(a-.69)), y:720 + v*11.8 + .6*sin(u*PI),
      z:-44.5 - v*1.56 + 9.9*sin(a-.69), color:dye.nail, tone:.91 + .12*cos(v*PI),
    }
  }, s<0)
  return { palm, knuckle, tip }
}

export function hand(t: Tailor, wrist: Joint, elbow: Joint, s: number) {
  palm(t,wrist,elbow,s)
  const digits = fingers.map((_,i) => digit(t,wrist,s,i))
  const opposable = thumb(t,wrist,s)
  return (time: number, f: number, gait: number, brisk: number, reach: number, rest: number, pad = 0, tap = 0, grip = 0) => {
    const pressure = .018*sin(1.5*time+s*.8) + gait*(.069 + .047*cos(2*PI*f)) + .36*brisk
    for (const { k, m, d, index: i } of digits) {
      const relaxed = (1-rest)*(pressure + .017*sin(i + time))
      const point = i === 0
      const base = (.086 + (1-rest)*.043) + .038*i + relaxed
      const proximal = (.247 + (1-rest)*.059) + .063*i + 1.48*relaxed
      const distal = (.15 + (1-rest)*.044) + .022*i + .83*relaxed
      k.node.rotation.set((i-1.46)*(-.014 + .021*brisk), 0,
        -s*mix(base, point ? .01 : .71+.045*i, reach))
      m.node.rotation.z = -s*mix(proximal, point ? .057 : 1.20, reach)
      d.node.rotation.z = -s*mix(distal, point ? .013 : .61, reach)
      if (pad > 0) {
        k.node.rotation.z = mix(k.node.rotation.z, point ? -.069-.18*tap : -.044-.009*i, pad)
        m.node.rotation.z = mix(m.node.rotation.z, point ? -.105-.09*tap : -.117-.021*i, pad)
        d.node.rotation.z = mix(d.node.rotation.z, -.083, pad)
      }
      if (grip > 0) {
        k.node.rotation.z = mix(k.node.rotation.z, -s*.19, grip)
        m.node.rotation.z = mix(m.node.rotation.z, -s*.47, grip)
        d.node.rotation.z = mix(d.node.rotation.z, -s*.26, grip)
      }
    }
    const curl = (1-rest)*max(reach*.3,pressure)
    opposable.palm.node.rotation.set(-.48*curl,s*.34*curl,s*.06*curl)
    opposable.knuckle.node.rotation.set(-.41*curl,-s*.21*curl,s*.04*curl)
    opposable.tip.node.rotation.set(-.1-.78*curl,-s*.13*curl,0)
  }
}

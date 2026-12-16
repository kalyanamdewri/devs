import {berth,cabinHalf,faceGap,fullShell,innerDock,outerDock,plan} from '../world/plan'
import {profile as p} from '../world/profile'
import {button,el,input,label,show} from './dom'

/** True-scale axial section on one fixed scale. The computed shell is
 * an overlay, never a second navigable space or a change to collision. */
export function sectionView(car:number){
 const {chamber:h,cube:q,bunker:b,pod,entry,lab,shielding:s}=plan
 const svg=el('section-figure'),check=input('section-overlay')
 const outline='#bfb299',leaf='#ecca7c',silver='#f8f5ed',blue='#9ad8d9',muted='#867b66'
 const unit=4.17
 const x=(z:number)=>181+z*unit,y=(v:number)=>155+(h.centreY-v)*unit
 const path=(points:number[][],fill:string,stroke='none',width=1)=>
  '<path fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" d="M'+points.map(([z,v])=>[x(z),y(v)].join(' ')).join('L')+'Z"/>'
 const rect=(z1:number,z2:number,v1:number,v2:number,fill:string,stroke='none',width=1)=>
  path([[z1,v1],[z2,v1],[z2,v2],[z1,v2]],fill,stroke,width)
 const txt=(z:number,v:number,t:string,color=outline,align='middle',size=10.7)=>
  '<text x="'+x(z)+'" y="'+y(v)+'" fill="'+color+'" font-size="'+size+'" text-anchor="'+align+'">'+t+'</text>'
 const line=(z1:number,v1:number,z2:number,v2:number,c:string,w=1,dash='')=>
  '<path fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+(dash||'none')+'" d="M'+x(z1)+' '+y(v1)+'L'+x(z2)+' '+y(v2)+'"/>'
 const high=h.centreY+h.radius,low=h.centreY-h.radius
 const top=h.centreY+q.radius,base=h.centreY-q.radius
 const near=base-(h.cubeCap.centre+.5*h.cubeCap.thickness)
 const far=low+h.fieldCap.centre+.5*h.fieldCap.thickness
 const body='#38352d',ink='#161511'
 let lines=path(p.shell,body,outline)+path(p.spine,body,outline)
 lines+=rect(p.bridge[0],p.bridge[1],p.bridge[2],p.bridge[3],body,outline)
 for(const bore of p.bores)lines+=path(bore,ink,muted)
 lines+=line(p.toe,0,33,0,muted,.8,'2 2')
 lines+=rect(-h.radius,h.radius,low,high,'#312619',leaf,1.35)
 lines+=rect(-q.radius,q.radius,base,top,ink,outline)
 lines+=rect(-q.radius,q.radius,0,lab.ceiling,'#635340')
 lines+=rect(-lab.well,lab.well,lab.base,lab.base+4.5,leaf)
 lines+=path([[outerDock,0],[outerDock,entry.height],[entry.returns[0].z,entry.height],
  ...p.tunnel,[entry.door,0]],ink,muted)
 lines+=rect(entry.door,b.face+.07,0,p.mouth,ink,muted)
 lines+=line(innerDock,1.64,outerDock,1.64,leaf,.75,'2 2')
 lines+=rect(car-cabinHalf,car+cabinHalf,-.21,pod.head,'#5c502e',silver,1.3)
 lines+=line(car,pod.head+.5,car,11.2,leaf)+line(car,11.2,20,11.2,leaf)+txt(20.6,10.45,'Car',silver,'start')
 lines+=txt(24.8,-3.15,'Entry  →',silver)
 lines+=txt(0,6.4,'Laboratory',silver)+txt(0,-4.6,(2*q.radius).toFixed(2)+' m',outline)
 lines+=txt(0,15.1,'Vacuum',leaf)
 lines+=rect(-1.48,1.48,near,base,outline)
 lines+=rect(-9.16,9.16,low,far,muted)
 lines+=line(0,near,0,far,leaf)+line(-1.16,near,1.16,near,leaf)+line(-1.16,far,1.16,far,leaf)
 lines+=txt(-2,-12.84,s.vacuum.toFixed(3)+' m',leaf,'end')
 lines+=line(-h.radius,low-1,-h.radius,low-4,outline)+line(h.radius,low-1,h.radius,low-4,outline)
 lines+=line(-h.radius,low-3,h.radius,low-3,outline)
 lines+=txt(0,low-6.55,(2*h.radius).toFixed(2)+' m chamber',silver)
 lines+='<g id="section-shell" stroke-dasharray="4 3">'+rect(-fullShell,fullShell,h.centreY-fullShell,h.centreY+fullShell,'none',blue,1.4)+'</g>'
 lines+=txt(0,33.8,'Uniform shell  ·  '+(fullShell*2).toFixed(2)+' m',blue).replace('<text ','<text id="section-size" ')
 svg.innerHTML=lines
 function toggle(){
  el('section-shell').style.display=el('section-size').style.display=check.checked?'':'none'
  label('section-reading',check.checked?
   'A uniform 13 yards of concrete would rise '+(h.centreY+fullShell-b.height).toFixed(2)+' m above the broad roof. The outline ignores the unknown metal thicknesses.':
   'Here the eight yards run between the fittings underneath. That leaves '+faceGap.toFixed(2)+' m between flat faces. The capsule moves '+(berth[0]-berth[1]).toFixed(2)+' m.')
 }
 check.onchange=toggle
 check.checked=false;toggle()
 const switcher=button('section-toggle')
 function select(section:boolean){
  switcher.setAttribute('aria-pressed',String(section))
  label('section-toggle',section?'Floor plan':'Section')
  label('map-title',section?'Section':'Floor plan')
  show('plan-figure',!section);show('map-cut',section)
 }
 switcher.onclick=()=>select(switcher.getAttribute('aria-pressed')!=='true')
 select(false)
}

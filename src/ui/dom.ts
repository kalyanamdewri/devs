export const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export const input=(id:string)=>el<HTMLInputElement>(id)
export const button=(id:string)=>el<HTMLButtonElement>(id)
export const select=(id:string)=>el<HTMLSelectElement>(id)
export const show=(id:string,visible=true)=>el(id).hidden=!visible
export function label(id:string,text:string){if(el(id).textContent!==text)el(id).textContent=text}
export const listen=(id:string,fn:(e:MouseEvent)=>void)=>button(id).addEventListener('click',fn)
const d:Record<string,string>={
 settings:'M3 6h4m4 0h10M3 18h11m4 0h3M9 3v6M16 15v6M3 12h9m4 0h5M14 9v6',
 arrow:'M2 12h20m-7-7 7 7-7 7',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
 close:'M5 5l14 14M5 19 19 5', expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 keys:'M2 5H22V19H2ZM5 9h1m2 0h1m2 0h1m2 0h1m2 0h1M5 12h1m2 0h1m2 0h1m2 0h1m2 0h1M8 15h8',
 view:'M1 12Q12 -3 23 12Q12 27 1 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 menu:'M4 6h16M4 12h16M4 18h16',camera:'M2 7H7L9 4H15L17 7H22V20H2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
 save:'M4 3h13l4 4v14H4ZM8 3v6h8V3M8 21v-7h9v7',
 restore:'M3 5v6h6M4 10a8 8 0 1 1 1 7M12 8v5l3 2',
 home:'M2 11 12 3 22 11M5 9v12h5v-7h4v7h5V9',
 file:'M2 6h8l2 2h10v12H2ZM12 17v-6m-3 3 3-3 3 3',
 remove:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 hold:'M8 5h2v14H8ZM15 5h2v14h-2Z',play:'M6 4v16l13-8Z'
}
export function icon(node:HTMLElement,name:string){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 24 24')
 svg.setAttribute('fill',name==='play'||name==='hold'?'currentColor':'none')
 svg.setAttribute('stroke','currentColor')
 svg.setAttribute('stroke-width','1.45')
 svg.setAttribute('stroke-linecap','round')
 svg.setAttribute('stroke-linejoin','round')
 svg.setAttribute('aria-hidden','true')
 const path=document.createElementNS(svg.namespaceURI,'path')
 path.setAttribute('d',d[name]);svg.append(path)
 node.querySelector('svg')?.remove()
 node.prepend(svg)
}
export function icons(){for(const node of document.querySelectorAll<HTMLElement>('[data-icon]'))icon(node,node.dataset.icon!)}
export function level(i:HTMLInputElement){
 const pos=(i.valueAsNumber-Number(i.min))/(Number(i.max)-Number(i.min))
 i.style.setProperty('--progress',Math.max(0,Math.min(100,pos*100))+'%')
}
let pending=0
export function toast(message:string){
 window.clearTimeout(pending);label('toast',message);show('toast')
 pending=window.setTimeout(()=>show('toast',false),3400)
}
export const areas:Record<string,string>={
 GROVE:'Redwood approach',BUNKER:'Outer entrance',THRESHOLD:'Entrance tunnel',
 POD:'Glass capsule',LAB:'Main laboratory',WELL:'Computer enclosure',SCANNER:'Scanning room',
 DESKS:'Workstations',WASHROOM:'Washroom',PANTRY:'Break area',PROJECTOR:'Visualization chamber',
}
export function fail(message:string){
 for(const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]'))d.close()
 document.exitPointerLock?.()
 show('loading');show('experience',false);label('loadtext',message);show('retry')
}
/** The line advances on completed boot steps. A step is a unit of work,
 * independent of network speed, shader cache or device frame time. */
export function loading(fraction:number,message:string){
 el('loading').style.setProperty('--load',String(fraction))
 label('loadtext',message)
 return new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
}

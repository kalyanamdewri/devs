import './ui/style.css'
import {WebGLRenderer} from 'three'
import {initRapier} from './player/physics'
import {Experience} from './experience'
import {el,fail,icons,loading} from './ui/dom'
async function boot(){
 const canvas=el<HTMLCanvasElement>('viewport')
 const options:WebGLContextAttributes={alpha:false,antialias:false,powerPreference:'high-performance'}
 const context=canvas.getContext('webgl2',options)
 if(!context){fail('WebGL 2 is unavailable. Enable graphics acceleration or open in a WebGL 2 browser.');return}
 icons()
 await Promise.all([initRapier(),loading(1/8,'Preparing the walking route…')])
 const renderer=new WebGLRenderer({canvas,context,...options})
 await loading(2/8,'Building the redwoods and laboratory…')
 const experience=new Experience(renderer)
 await loading(3/8,'Fitting the surface materials…')
 await experience.start()
}
void boot().catch(e=>{
 fail('The 3D viewer could not start. Reload to try again.')
 console.error(e)
})

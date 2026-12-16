import { ShaderMaterial, type Texture } from 'three'

/**
 * The granular image is displaced light from the scene, at three scales.
 * All phases are derived from a quantized source frame. No wall-clock seed,
 * particles in front of the screen, or feedback from earlier frames.
 */
export function reconstruction(texture:Texture){
 return new ShaderMaterial({
  uniforms:{picture:{value:texture},phase:{value:0},clarity:{value:.5},aspect:{value:2},video:{value:false},loss:{value:false},blanked:{value:false}},
  vertexShader:`varying vec2 xy;
  void main(){
   xy=uv;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec2 xy;
   uniform sampler2D picture;
   uniform float phase,clarity,aspect;
   uniform bool video,loss,blanked;

   float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   // Continuous, low-frequency carrier. It is slow enough to track across cuts.
   float plume(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
               mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
   }
   vec3 samplePicture(vec2 p,vec2 gradX,vec2 gradY){
    // Supply the footprint of the undistorted image to the mip chain.
    // Otherwise the noise itself blurs every still down to a few texels.
    vec4 c=textureGrad(picture,clamp(p,.0,1.),gradX,gradY);
    // The video upload path uses ordinary RGBA. Stills use SRGB8_ALPHA8.
    return (video?sRGBTransferEOTF(c).rgb:c.rgb)*c.a;
   }
   void main(){
    if(blanked){
     // The dark, unlit wall has a slight residual sheen. Do not sample
     // either a paused picture, a private file or a static field.
     gl_FragColor=vec4(.0017,.00145,.00125,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     return;
    }
    vec2 fit=max(vec2(1.),vec2(2./aspect,aspect/2.));
    vec2 uv=(xy-.5)*fit+.5, gx=dFdx(uv),gy=dFdy(uv);
    float veil=1.-clarity;
    float t=mod(phase,384.)/24.;
    vec2 film=xy*vec2(2.,1.);
    vec2 cell=floor(film*839.);
    float a=hash(cell+vec2(phase,19.));
    float b=hash(cell.yx-vec2(7.,phase*1.31));
    float c=hash(cell+vec2(131.,phase*.97));
    float d=hash(floor(film*433.)-vec2(phase,2.));
    float n=plume(film*11.+vec2(-.29,.46)*t);
    float eddy=plume(film*34.+vec2(.41,-.68)*t+1.8*n);
    float dust=plume(film*96.+vec2(n,eddy)*3.+vec2(.96,1.38)*t);
    float body=n*.45+eddy*.36+dust*.19;
    if(loss){
     // Independent of the source and the clarity slider. A low-contrast
     // granular field with a steady mean avoids full-frame luminance flashes.
     float flakes=.12+.15*body+.14*d+.22*a*b+.16*pow(c,4.);
     gl_FragColor=vec4(flakes*vec3(.89,.94,1.),1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     return;
    }
    vec2 flow=vec2(n,eddy)-.5;
    vec2 spread=vec2(a,b)-.5;
    float radius=veil*veil*(.103+.446*c*c*c);
    vec2 offset=(flow*.065*veil+spread*radius)*vec2(.5,1.)*fit;
    vec3 core=samplePicture(uv+offset,gx,gy);
    vec3 scattered=samplePicture(uv-offset*1.72,gx,gy);
    // A diffused core keeps the solids luminous. The outer fog only takes
    // on a bright grain if the displaced source is lit at that distance.
    vec3 src=mix(core,scattered,.49*veil);
    float y=dot(src,vec3(.2126,.7152,.0722));
    float weight=smoothstep(0.,.68,veil);
    vec3 cold=mix(vec3(1.11,.865,.79),vec3(.77,.87,1.24),smoothstep(.13,.63,body));
    vec3 powder=cold*(y+.114*sqrt(y));
    float gain=mix(.30,1.96,smoothstep(.12,.89,body));
    float grain=.19+2.4*d*d+1.32*pow(c,6.);
    powder*=gain*grain;
    powder+=vec3(.45,.52,.79)*sqrt(y)*.13*dust;
    vec3 color=mix(src,powder,weight);
    color*=1.+(body-.5)*veil*.5;
    if(min(uv.x,uv.y)<0.||max(uv.x,uv.y)>1.)color=vec3(0.);
    gl_FragColor=vec4(color*1.47+.002,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
}

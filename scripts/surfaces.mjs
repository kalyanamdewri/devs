// Offline preparation. The app ships only the encoded local maps and their provenance.
import {createHash} from 'node:crypto'
import {execFileSync as exec} from 'node:child_process'
import {basename,join} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
const dir='public/surfaces',scratch='output/playwright/scratch/samples'
const sum=data=>createHash('sha256').update(data).digest('hex')
const encoder=exec('cwebp',['-version'],{encoding:'utf8'}).trim()
for(const path of [dir,scratch])mkdirSync(path,{recursive:true})
const sources=[
 {key:'form',name:'Concrete Wall 007',id:'concrete_wall_007',provider:'Poly Haven',
  creators:['Charlotte Baglioni','Rico Cilliers','Dario Barresi'],metres:2.16,
  url:'https://polyhaven.com/a/concrete_wall_007',terms:'https://polyhaven.com/license',
  originals:['6399f39d4937d07b41a10f592eef5b4c955810545b889c0ba808fae77e394de4',
  'cccb1841908ced8b89b65b5de97c1926f717dab63a14559264703a99639c291f',
  'b403affeb0eaac2386bd6d91d41acb99f7862e1b9101a14ab0af6da21fdf544f']},
 {key:'oxide',name:'Smooth Concrete Floor',id:'smooth_concrete_floor',provider:'Poly Haven',
  creators:['Dimitrios Savva'],metres:2,url:'https://polyhaven.com/a/smooth_concrete_floor',
  terms:'https://polyhaven.com/license',
  originals:['079587ae48fb3e2bfb0d0f9209eb75dc26ee30e213403d96377a30f6f6955092',
   '588bdbcc16b8dfa2869a2c154c076a419abb8ed83284691c2dffdddfcf20cc0c',
   '236d1bb6b8a1fb799adad69369f3133d1e9ce564a59c934d54852a4bde80b691']},
 {key:'alloy',name:'Metal 049 A',id:'Metal049A',provider:'ambientCG',creators:['Lennart Demes'],metres:null,
  url:'https://ambientcg.com/view?id=Metal049A',terms:'https://docs.ambientcg.com/license/',
  originals:['4f6a79e535261ab55cc6feefed0037124885720ce7b781fc2efa3fa22792af42']}
]
function file(url,path,hash){
 if(!process.argv.includes('--cache')||!existsSync(path))exec('curl',['-fSsL','--proto','=https','--max-time','90','--retry','2',
   '-A','AmayaEnvironmentStudy/2.0 (offline PBR material evaluation)',url,'-o',path])
 if(sum(readFileSync(path))!==hash)throw Error('Source changed, check licence and content before using '+url)
}
function encode(path,source,filename,dimension,quality,member){
 const output=join(dir,filename)
 exec('cwebp',['-quiet','-sharp_yuv','-m','6','-q',String(quality),...(dimension===512?['-resize','512','512']:[]),path,'-o',output])
 const data=readFileSync(output)
 console.log(filename,data.length)
 return {filename,dimension,quality,source,member,inputSha256:sum(readFileSync(path)),bytes:data.length,sha256:sum(data)}
}
const materials=[]
for(const {originals,...s} of sources){
 const files=[]
 if(s.key==='alloy'){
  const name=s.id+'_1K-JPG'
  const source='https://ambientcg.com/get?file='+name+'.zip',zip=join(scratch,'alloy.zip')
  file(source,zip,originals[0])
  s.archiveSha256=originals[0]
  for(const [field,end] of [['NormalGL','nor_gl'],['Roughness','rough']]){
   const member=name+'_'+field+'.jpg',path=join(scratch,member)
   writeFileSync(path,exec('unzip',['-p',zip,member]))
   files.push(encode(path,source,'alloy-'+end+'.webp',1024,field==='NormalGL'?95:91,member))
  }
 }else for(const [i,field] of ['diff','nor_gl','arm'].entries()){
  const scale=i===0&&s.key==='form'?'2k':'1k'
  const url='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/'+scale+'/'+s.id+'/'+s.id+'_'+field+'_'+scale+'.jpg'
  const path=join(scratch,basename(url))
  file(url,path,originals[i])
  files.push(encode(path,url,s.key+'-'+field+'.webp',i===2?512:1024*parseInt(scale),[92,95,90][i]))
 }
 materials.push({...s,files})
}
const provenance={accessed:'2026-12-14',license:'CC0-1.0',dedication:'https://creativecommons.org/publicdomain/zero/1.0/',
 rights:'distributable',processing:'JPEG to WebP with cwebp '+encoder+' -sharp_yuv -m 6. ARM reduced to 512 px. Only normal and roughness channels used from procedural Metal 049 A. Colours, scale and blends are design estimates.',materials}
writeFileSync(join(dir,'credits.json'),JSON.stringify(provenance,null,2)+'\n')

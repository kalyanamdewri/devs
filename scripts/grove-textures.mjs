// Offline asset preparation only. No live service is involved in the application.
// Run from the project root with Node, cwebp and curl. Pass --cache to reuse
// the optional original JPEGs from output/playwright/scratch.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const sources = [
  {
    key:'bark', id:'metasequoia_bark', name:'Metasequoia Bark', creator:'Charlotte Baglioni', metres:1.94,
    hashes:[
      'e9c79aad6365591488fa231894d90af936df8be570eb8d1e03faf818c4c3cb2f',
      '4f5d765c31965b37ec2aa3b803a3e0e29c6c8edb8df2e7040a2907df65cb062f',
      '4fbc4aad045702408b2e3060875d7b666ccb8fc0a00b9a3994bec8c549a18404'
    ]
  },
  {
    key:'needles', id:'forrest_ground_03', name:'Forest Ground 03', creator:'Rob Tuytel', metres:2,
    hashes:[
      '187a8e33773473939c0e85b5e10ae94eb9e8d91463ab8b74e122d833d2d84dc6',
      '2f2a18622ff1fde203ad7b17f12da5e46608b77b27307f6a91cc5a016cc72e41',
      '7856a569af65d19e2982c1f062277f24e507b7954a74fbeb808fab2907006b53'
    ]
  },
  {
    key:'trail', id:'forest_ground_06', name:'Forest Ground 06', creator:'Charlotte Baglioni', metres:2.11,
    hashes:[
      '2bcfe6e3de263e50c236b1e7db09b674a4385e79f8906c94dce4c9d10afa7e18',
      '73d28252b149b46c9274b3da84d2ffb6b7749ad9e2cf1c73906811dd90643822',
      '5e2f5aa8199c1b8979701be2c472ee733280b338e3b12fc54e75d131496fe02c'
    ]
  }
]
const scratch = 'output/playwright/scratch'
const output = 'public/grove'
mkdirSync(output, {recursive:true})
mkdirSync(scratch, {recursive:true})
const sum = b => createHash('sha256').update(b).digest('hex')
const materials = []
const encoder = execFileSync('cwebp', ['-version'], {encoding:'utf8'}).trim()
for (const {key,id,name,creator,metres,hashes} of sources) {
  const files = []
  for (const [index,channel] of ['diff','nor_gl','arm'].entries()) {
    const size = channel==='diff' && key!=='trail' ? '2k' : '1k'
    const name = id+'_'+channel+'_'+size+'.jpg'
    const source = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/'+size+'/'+id+'/'+name
    const cache = join(scratch,'grove2-'+name)
    if (!process.argv.includes('--cache') || !existsSync(cache)) {
      execFileSync('curl', ['-fSs','--max-time','60','--retry','2',
        '-A','AmayaEnvironmentStudy/2.0 (offline PBR material evaluation)',source,'-o',cache])
    }
    const inputSha256 = sum(readFileSync(cache))
    if (inputSha256!==hashes[index]) throw new Error('Review changed source before encoding '+name)
    const filename = key+'-'+channel+'.webp'
    const path = join(output, filename)
    const dimension = channel==='arm' ? 512 : 1024*parseInt(size)
    const quality = channel==='arm' ? 90 : channel==='nor_gl' ? 96 : 92
    execFileSync('cwebp',['-quiet','-sharp_yuv','-m','6','-q',String(quality),
      ...(channel==='arm' ? ['-resize','512','512'] : []),cache,'-o',path])
    const data = readFileSync(path)
    files.push({filename,source,inputSha256,sha256:sum(data),bytes:data.length,dimension,quality})
    console.log(filename, data.length)
  }
  materials.push({key,id,name,creator,metres,url:'https://polyhaven.com/a/'+id,files})
}
const credit = {
  provider:'Poly Haven', license:'CC0-1.0', rights:'distributable', accessed:'2026-12-14',
  terms:'https://polyhaven.com/license', dedication:'https://creativecommons.org/publicdomain/zero/1.0/',
  processing:'Encoded from JPEG to WebP with cwebp '+encoder+' (-sharp_yuv -m 6). ARM channels reduced to 512px. Runtime tints and layering in grove-materials.ts.',
  materials
}
writeFileSync(join(output,'credits.json'),JSON.stringify(credit,null,2)+'\n')

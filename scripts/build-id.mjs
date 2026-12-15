import {createHash} from 'node:crypto'
import {readFileSync,statSync,readdirSync} from 'node:fs'
import {join,sep} from 'node:path'

/** Byte identity independent of gzip implementation, filesystem timestamps and platform. */
export function buildId(root='dist'){
 const files=readdirSync(root,{recursive:true}).filter(p=>statSync(join(root,p)).isFile()).map(p=>p.split(sep).join('/')).sort()
 if(!files.includes('index.html')||!files.includes('ledger.json'))throw Error('Build the application first')
 const hash=createHash('sha256')
 for(const file of files){
  const digest=createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
  hash.update(file).update('\0').update(digest).update('\n')
 }
 return hash.digest('hex')
}

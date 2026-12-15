/** Verify the public entry point and every release file without credentials. */
import assert from 'node:assert/strict'
import {digest, read} from './asset-check.mjs'

const base=new URL('https://kalyanamdewri.github.io/devs/')
const {files,signature,pass}=read('reports/budgets.json')
assert.ok(pass&&files.length>0)
const aliases={
 'text/javascript':['application/javascript'],
 'font/woff2':['application/font-woff2']
}

async function verify(row,path=row.path){
 const url=new URL(path,base)
 assert.ok(url.href.startsWith(base.href)&&!url.search&&!url.hash)
 const response=await fetch(url,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(35000)})
 assert.equal(response.status,200,url.href+' returned '+response.status)
 const body=Buffer.from(await response.arrayBuffer())
 const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
 assert.equal(digest(body),row.sha256,'Different content at '+url.href)
 assert.equal(body.length,row.bytes,'Different size at '+url.href)
 assert.ok([row.type,...(aliases[row.type]??[])].includes(type),'Unexpected type '+type+' at '+url.href)
}

const index=files.find(f=>f.path==='index.html')
assert.ok(index)
await verify(index,'')
console.log(base.href,'matches index.html')
for(let i=0;i<files.length;i+=4){
 const group=files.slice(i,i+4)
 await Promise.all(group.map(file=>verify(file)))
 console.log('Verified',group.map(f=>f.path).join(', '))
}
console.log(files.length,'public files matched by SHA-256, size and media type.',signature)

/** The source text stays outside the repository. Validate the reading
 * intervals on any build and, optionally, match the user's local copy. */
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matchesLayout} from './text-alignment.mjs'
import {pathToFileURL} from 'node:url'
export const reading=JSON.parse(readFileSync('research/reading.json'))
const {source,episodes,cues}=reading
export const context=JSON.parse(readFileSync('research/context-check.json'))
// The supplementary audit is deliberately separate from the 80 indexed
// observations. Each uncited match must have exactly one context assessment.
export function checkContext(lines){
 const {hits,groups,terms}=context
 assert.equal(context.source,source.id)
 const headings=new Set(episodes.map(e=>e.lines[0]))
 assert.deepEqual(hits,[...new Set(hits)].sort((a,b)=>a-b))
 for(const i of hits)assert.ok(Number.isInteger(i)&&i>0&&i<=source.lines&&!headings.has(i),'Invalid line '+i)
 if(lines)assert.ok(matchesLayout(lines,episodes,source.lines,terms,hits),'Unexpected episode or line boundaries')
 const outside=hits.filter(i=>!cues.some(c=>c.lines.some(([a,b])=>i>=a&&i<=b)))
 for(const n of groups){
  const [a,b]=episodes[n.episode-1].lines
  assert.ok(['Related','Other place','Uncertain','Wording'].includes(n.category))
  assert.ok(n.note&&n.lines.length&&n.lines.every(i=>i>a&&i<=b),'Episode mismatch near '+n.lines[0])
  assert.deepEqual(n.lines,[...new Set(n.lines)].sort((x,y)=>x-y))
 }
 assert.deepEqual(groups.flatMap(n=>n.lines).sort((a,b)=>a-b),outside,'Missing or duplicate context decisions')
 return {matched:hits.length,previouslyCited:hits.length-outside.length,additional:outside.length,decisions:groups.length}
}
export const loc=c=>'E'+c.episode+' · '+c.lines.map(([a,b])=>a===b?'L'+a:'L'+a+'–'+b).join(', ')
export function verifyReading(src=reading,bytes){
 const {source:s,episodes:sections,cues:points}=src
 assert.equal(s.rights,'reference-only')
 assert.ok(!('sha256' in s||'bytes' in s))
 assert.equal(sections.length,8)
 let from=1,n=0
 for(const [i,ep] of sections.entries()){
  assert.equal(ep.episode,i+1)
  assert.equal(ep.lines[0],from)
  for(const win of ep.windows){
   const [a,b]=win.lines
   assert.ok(Number.isInteger(b)&&a===from&&a<=b&&win.topic&&win.assessment,'Window at '+from)
   from=b+1;n++
  }
  assert.equal(ep.lines[1],from-1)
 }
 assert.equal(from-1,s.lines)
 assert.equal(new Set(points.map(c=>c.id)).size,points.length)
 for(const c of points){
  const [first,last]=sections[c.episode-1].lines
  assert.ok(c.id.startsWith('T'+c.episode+'-')&&c.lines.length>0&&c.objects.length>0&&c.observation&&c.decision&&c.limit)
  let prior=first-1
  for(const [a,b] of c.lines){
   assert.ok(Number.isInteger(a)&&Number.isInteger(b)&&a>prior&&a<=b&&b<=last,c.id)
   prior=b
  }
  assert.ok(!c.includeInApp||!c.spoiler,'Plot note in public ledger '+c.id)
 }
 let lines
 if(bytes){
  assert.ok(bytes.length<=2097152,'The indexed text is under 2 MiB')
  lines=new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/\r?\n$/,'').split(/\r?\n/)
  assert.equal(lines.length,s.lines)
  for(const ep of sections){
   assert.ok(lines[ep.lines[0]-1].endsWith('S01E0'+ep.episode))
  }
  // Check a few high-impact anchors without printing or shipping dialogue.
  for(const [row,re] of [[273,/13-yard/],[276,/eight-yard/],[334,/flush/],
   [2197,/headphones/],[2795,/sugar/],[2796,/shell/],[3486,/static/],
   [3819,/one-second/i],[4230,/tunnel/],[4547,/visualization chamber/]]){
   assert.ok(re.test(lines[row-1]),"Unexpected line "+row)
  }
 }
 if(src===reading)checkContext(lines)
 return {episodes:sections.length,lines:s.lines,windows:n,cues:points.length,
  included:points.filter(c=>c.includeInApp).length,fileVerified:Boolean(bytes)}
}
export function addReading(sources,shots){
 verifyReading()
 const ids=new Set(shots.map(s=>s.id))
 for(const c of cues)for(const id of c.compare)assert.ok(ids.has(id),'Missing cross-reference '+id)
 sources.push(source)
 for(const c of cues.filter(c=>c.includeInApp)){
  const {id,objects,confidence,status,range}=c
  shots.push({id,objects,confidence,status,range,sourceId:source.id,url:source.url,
   creator:source.creator,rights:source.rights,type:source.type,
   timecode:null,lines:c.lines,episode:c.episode,image:loc(c),local:null,imageUrl:null,
   observation:loc(c)+' · '+c.observation,conflicts:[c.limit],interpretation:c.decision,compare:c.compare})
 }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const args=process.argv.slice(2)
 if(args.length&&!(args.length===2&&args[0]==='--text'))throw Error('Expected --text <local file>')
 console.log(verifyReading(reading,args.length?readFileSync(args[1]):undefined))
 console.log('Context review',checkContext())
}

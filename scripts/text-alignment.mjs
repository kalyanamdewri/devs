/** Pure check used by both the offline guide and the command-line reader.
 * Validate the locations the guide cites, without retaining any source text.
 * Matching the layout does not authenticate a particular transcription. */
export function matchesLayout(rows,episodes,lineCount,terms,hits){
 if(!Array.isArray(rows)||rows.length!==lineCount)return false
 const headings=new Set()
 for(const ep of episodes){
  const offset=ep.lines[0]-1
  if(!rows[offset].trimEnd().endsWith('S01E0'+ep.episode))return false
  headings.add(offset)
 }
 const checks=Object.values(terms).map(pattern=>new RegExp('\\b(?:'+pattern+')\\b','i'))
 let current=0
 for(let i=0;i<rows.length;i++){
  if(headings.has(i))continue
  const content=rows[i].replace(/^\s*[- ]*[A-Z]+:\s*/,'')
  if(checks.some(re=>re.test(content))&&hits[current++]!==i+1)return false
 }
 return current===hits.length
}

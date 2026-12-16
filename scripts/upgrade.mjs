import {mkdirSync,writeFileSync} from 'node:fs'
import {buildId} from './build-id.mjs'
import {alignedViews} from './upgrade-report.mjs'
const {html,views}=alignedViews(buildId())
writeFileSync('reports/upgrade.html',html)
mkdirSync('release',{recursive:true})
writeFileSync('release/devs-v3-comparison.html',alignedViews(buildId(),true).html)
console.log(views.filter(v=>v.pair).length+' comparisons including '+views.filter(v=>v.pair&&!v.changes.length).length+' fixed pairs, '+views.filter(v=>!v.pair).length+' new studies, all file hashes verified.')

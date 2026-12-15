import {writeFileSync} from 'node:fs'
import {inspectSite} from './asset-check.mjs'
import {budget} from './asset-check-budget.mjs'

const result=budget(inspectSite('dist'))
writeFileSync('reports/budgets.json',JSON.stringify(result,null,2)+'\n')
console.table(result.checks)
console.log('Complete startup with maps and lighting',result.totals.initialGzipMiB,'MiB with gzip,',result.totals.initialRawMiB,'MiB raw')
console.log('Static fingerprint',result.signature)
if(!result.pass)process.exitCode=1

import {devPort,previewPort} from './scripts/ports.mjs'
import {defineConfig} from 'vite'
export default defineConfig({
 base:'./',
 preview:{port:previewPort},
 server:{port:devPort,host:'127.0.0.1',fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/research/local-reference/**']}},
 build:{
  target:'es2022',
  // The compat distribution embeds its WASM payload. Check gzip totals in npm run budget.
  chunkSizeWarningLimit:4400,
  rolldownOptions:{output:{codeSplitting:{groups:[
   {name:'physics',test:/node_modules[\\/]@dimforge[\\/]/},
   {name:'three',test:/node_modules[\\/]three[\\/]/}
  ]}}}
 }
})

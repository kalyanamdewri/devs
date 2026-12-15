import {execFileSync} from 'node:child_process'
// Original moving dot with a quiet synthesized note, exclusively for local importer testing.
const source=['-y','-loglevel','error','-f','lavfi','-i','color=c=0x2b3c43:s=224x126:d=2:r=24,drawgrid=width=28:height=21:t=1:c=0x6e8087,geq=lum=if(lt(hypot(X-20-N*3.8\\,Y-63)\\,13)\\,210\\,lum(X\\,Y)):cb=cb(X\\,Y):cr=cr(X\\,Y)','-f','lavfi','-i','sine=frequency=430:duration=2','-filter:a','volume=0.13','-map_metadata','-1']
execFileSync('ffmpeg',[...source,'-c:v','libvpx','-crf','32','-b:v','0','-pix_fmt','yuv420p','-c:a','libopus','-b:a','24k','tests/fixtures/oscillation.webm'])
execFileSync('ffmpeg',[...source,'-c:v','libx264','-profile:v','baseline','-level','3.0','-crf','26','-pix_fmt','yuv420p','-c:a','aac','-b:a','40k','-movflags','+faststart','tests/fixtures/oscillation.mp4'])

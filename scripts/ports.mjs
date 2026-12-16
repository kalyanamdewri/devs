// Keep Vite, Playwright and the measurement tools on the same loopback ports.
function port(key,fallback){
 const value=process.env[key]??String(fallback)
 const n=Number(value)
 if(!/^\d+$/.test(value)||!Number.isSafeInteger(n)||n<1||n>65535)throw Error('Invalid '+key)
 return n
}
export const previewPort=port('DEVS_PREVIEW_PORT',4178)
export const devPort=port('DEVS_DEV_PORT',5178)
export const previewOrigin='http://127.0.0.1:'+previewPort
export const devOrigin='http://127.0.0.1:'+devPort

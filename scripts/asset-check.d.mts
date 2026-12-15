export const limits:{
 codeAndMetadataGzipMiB:number
 totalRawMiB:number
 estimatedGraphicsMiB:Record<'Low'|'High'|'Cinematic',number>
 walkDraws:number
 studyDraws:number
 triangles:number
}
export function digest(bytes:string|Uint8Array):string

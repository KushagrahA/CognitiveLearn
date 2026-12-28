import {NextResponse} from 'next/server'
import {get,put,del,BlobPreconditionFailedError} from '@vercel/blob'
import {randomBytes,createHash} from 'node:crypto'
import {apply,blank,view} from '../../../lib/engine.mjs'

export const runtime='nodejs'
const local=globalThis.cogSessions??=new Map()
const hosted=!!process.env.VERCEL
const cookie=hosted?'__Host-coglearn':'coglearn'
const response=(data,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
async function handle(req,retry=0){
 const write=req.method==='POST'
 if(write&&(req.headers.get('content-type')!=='application/json'||!req.headers.get('origin')||new URL(req.headers.get('origin')).host!==req.headers.get('host')))return response({error:'Invalid origin'},403)
 let id=req.cookies.get(cookie)?.value
 const fresh=!id||!/^[a-f0-9]{64}$/.test(id)
 if(fresh)id=randomBytes(32).toString('hex')
 const path='study/'+createHash('sha256').update(id).digest('hex')+'.json'
 let state=blank(),etag,stored
 if(!fresh){
  if(hosted){
    const item=await get(path,{access:'private',useCache:false,headers:{'Accept-Encoding':'identity'}})
    if(item){state=await new Response(item.stream).json();etag=item.blob.etag.replace(/^W\//,'')}
    const previous=req.cookies.get(cookie+'-revision')?.value
    if(previous && previous.startsWith(state.version+'.') && etag){
      const tag=previous.slice(previous.indexOf('.')+1)
      if(/^[a-zA-Z0-9_-]{1,250}$/.test(tag))etag=Buffer.from(tag,'base64url').toString('utf8')
    }
  }else state=structuredClone(local.get(path)||state)
 }
 if(!write)return response(view(state))
 if(Number(req.headers.get('content-length'))>16000)return response({error:'Too large'},413)
 const body=await req.clone().json().catch(()=>null)
 const retrySave=async()=>{
   await new Promise(resolve=>setTimeout(resolve,180*(retry+1)))
   return handle(req,retry+1)
 }
 if(body && body.version===state.version-1 && body.requestId && body.requestId===state.lastRequest)return response(view(state))
 if(body && body.version>state.version && !fresh && retry<3)return retrySave()
 if(!body||body.version!==state.version)return response({error:'Session changed. Refresh to resume.'},409)
 const reset=body.action==='reset'
 if(reset){
  if(hosted&&etag)await del(path,{ifMatch:etag})
  local.delete(path);state=blank()
 }else{
  if(state.history.length>=150&&state.phase!=='quiz')return response({error:'Session limit reached. Reset progress to continue.'},400)
  if(!apply(state,body))return response({error:'Invalid action. Refresh to resume.'},400)
  if(typeof body.requestId==='string'&&body.requestId.length===36)state.lastRequest=body.requestId
  if(hosted)try{stored=await put(path,JSON.stringify(state),{access:'private',addRandomSuffix:false,contentType:'application/octet-stream',ttlDays:30,...(etag?{ifMatch:etag,allowOverwrite:true}:{})})
  }catch(e){
    if(e instanceof BlobPreconditionFailedError && retry<3)return retrySave()
    throw e
  }
  else local.set(path,state)
 }
 const res=response(view(state))
 res.cookies.set(cookie,reset?'':id,{secure:hosted,httpOnly:true,path:'/',sameSite:'lax',maxAge:reset?0:2592000})
 if(hosted&&(stored?.etag||reset))res.cookies.set(cookie+'-revision',reset?'':state.version+'.'+Buffer.from(stored.etag).toString('base64url'),{secure:true,httpOnly:true,path:'/',sameSite:'lax',maxAge:reset?0:2592000})
 return res
}
async function route(req){
 try{return await handle(req)}catch(err){
   if(err instanceof BlobPreconditionFailedError)return response({error:'Another tab saved first. Refresh to resume.'},409)
   console.error('Study storage',err?.name)
   return response({error:'Storage unavailable. Please retry.'},503)
 }
}
export {route as GET,route as POST}


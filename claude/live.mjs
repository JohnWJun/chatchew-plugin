import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {createHash,randomBytes,randomUUID} from 'node:crypto'
import {existsSync,lstatSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {dir} from './pet.mjs'

const worker=fileURLToPath(import.meta.url)
const endpoint='https://promptling.vercel.app/api/pet'
const digest=s=>createHash('sha256').update(s).digest('hex')
const name='live.js'
const read=path=>readFileSync(path,'utf8')
function save(path,value){
  const tmp=path+'.'+randomUUID()
  writeFileSync(tmp,value,{mode:0o600,flag:'wx'})
  renameSync(tmp,path)
}
function room(target){
  if(!/^[a-f0-9]{64}$/.test(target))throw Error('room')
  return join(dir,'room-'+target)
}

// 브라우저에는 일회성 창 식별자만 쓴다. 기기 인증 정보는 이 프로세스 안에만 둔다.
export function watchRoom(target,key){
  const file=join(room(target),name)
  if(!key){save(file,'connectRoom(null);');return}
  const nonce=randomBytes(32).toString('base64url')
  save(file,'connectRoom({"nonce":"'+nonce+'"});')
  const env={}
  for(const k of ['HOME','USERPROFILE','SystemRoot','TMPDIR','TMP','TEMP','LANG'])if(process.env[k])env[k]=process.env[k]
  const child=spawn(process.execPath,['--no-warnings',worker,'--watch'],{
    env,cwd:import.meta.dirname,detached:true,stdio:['pipe','ignore','ignore']
  })
  child.on('error',()=>{})
  child.stdin.on('error',()=>{})
  child.stdin.end(JSON.stringify({target,nonce,binding:digest(key)}))
  child.unref()
}
function readKey(binding){
  const file=join(dir,'account.json')
  try{
    const st=lstatSync(file)
    if(!st.isFile()||(process.getuid&&(st.uid!==process.getuid()||st.mode&0o077)))return
    const key=JSON.parse(read(file)).read
    if(/^cc_r_[a-f0-9]{64}$/.test(key)&&digest(key)===binding)return key
  }catch{}
}
function readData(text,fn){
  const prefix=fn+'('
  if(!text.startsWith(prefix)||!text.endsWith(');'))throw Error('snapshot')
  return JSON.parse(text.slice(prefix.length,-2))
}
function display(pet){
  const {xp,progress,stats,lastMeal,stage,prior,shell,remaining,look,outfit}=pet
  if(!Number.isSafeInteger(xp)||xp<0||!Number.isSafeInteger(progress)||!Array.isArray(stage)||
     !['tide','fire','star','leaf'].every(k=>Number.isSafeInteger(stats?.[k])))throw Error('snapshot')
  return {xp,progress,stats,lastMeal,stage,prior,shell,remaining,look,outfit}
}

// 훅이나 도안 생성이 먼저 쓴 결과를 늦게 도착한 조회로 덮지 않는다.
export async function refreshRoom({target,nonce,binding},send=globalThis.fetch){
  const folder=room(target),link=join(folder,name),file=join(folder,'current.js'),art=join(folder,'look.js')
  const sameWindow=()=>existsSync(link)&&read(link).includes(nonce)
  if(!sameWindow())return 410
  const revoke=()=>{
    if(sameWindow()){
      save(file,'renderSnapshot(null);')
      if(existsSync(art))save(art,'renderLook(null);')
      save(link,'connectRoom(null);')
    }
    return 410
  }
  const key=readKey(binding)
  if(!key)return revoke()
  const before=read(file),previous=existsSync(art)?read(art):null
  const res=await send(endpoint,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',
    headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(3500)})
  if(res.status===401||res.status===403)return revoke()
  if(!res.ok)return 503
  const pet=display(await res.json())
  if(!sameWindow())return 410
  if(readKey(binding)!==key)return revoke()
  if(before!==read(file)||(previous!==null&&previous!==read(art)))return 204
  const last=readData(before,'renderSnapshot')
  if(!last)return 410
  const local=previous===null?last.look:readData(previous,'renderLook')
  const pending=['drawing','failed'].includes(local?.status)&&local.stage===pet.stage[0]
  if((pending&&!(pet.look?.at>=local.stage))||
     (local?.at>(pet.look?.at??0)&&local.at<=pet.stage[0]))pet.look=local
  const meal=pet.lastMeal?.xp>last.xp?pet.lastMeal.axis:null
  if(previous!==null){
    const next='renderLook('+JSON.stringify(pet.look??null)+');'
    if(previous!==next)save(art,next)
    delete pet.look
    if(last.seed)pet.seed=last.seed
  }
  const current='renderSnapshot('+JSON.stringify({...pet,meal})+');'
  if(before!==current)save(file,current)
  return 204
}

// 창이 보낼 때만 새로 조회한다. 응답에는 상태 코드만 있고 계정 정보, 도안과 키는 없다.
export function serveRoom(data){
  const {nonce,target}=data
  if(!/^[A-Za-z0-9_-]{43}$/.test(nonce))throw Error('nonce')
  const file=join(room(target),name)
  let port,timer,busy=false,last=-Infinity,idle=performance.now()
  const current=()=>existsSync(file)&&read(file).includes(nonce)
  const stop=()=>{clearInterval(timer);server.close()}
  const server=createServer({requestTimeout:3000,headersTimeout:3000,maxHeaderSize:4096},async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Connection','close')
    const finish=status=>{res.writeHead(status);res.end()}
    if(req.headers.host!=='127.0.0.1:'+port||req.headers.origin!=='null'||req.url!=='/refresh')return finish(403)
    res.setHeader('Access-Control-Allow-Origin','null')
    if(req.method==='OPTIONS'){
      res.setHeader('Access-Control-Allow-Methods','POST')
      res.setHeader('Access-Control-Allow-Private-Network','true')
      return finish(204)
    }
    if(req.method!=='POST'||req.headers['content-length']!==String(nonce.length)||
       !/^text\/plain(?:;|$)/i.test(req.headers['content-type']||''))return finish(403)
    try{
      let body=''
      for await(const chunk of req)body+=chunk
      if(body!==nonce)return finish(403)
      idle=performance.now()
      if(busy||idle-last<1000)return finish(204)
      busy=true
      last=idle
      try{
        const status=await refreshRoom(data)
        finish(status)
        if(status===410)stop()
      }finally{busy=false}
    }catch{finish(503)}
  })
  server.maxConnections=6
  server.setTimeout(6000)
  server.on('error',stop)
  server.listen(0,'127.0.0.1',()=>{
    try{
      if(!current())return stop()
      port=server.address().port
      save(file,'connectRoom('+JSON.stringify({port,nonce})+');')
      timer=setInterval(()=>{
        try{if(performance.now()-idle>150000||!current())stop()}catch{stop()}
      },10000)
    }catch{stop()}
  })
  return server
}
if(process.argv[1]===worker&&process.argv[2]==='--watch'){
  process.umask(0o077)
  serveRoom(JSON.parse(readFileSync(0,'utf8')))
}

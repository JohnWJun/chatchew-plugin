import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {randomBytes,randomUUID} from 'node:crypto'
import {existsSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {artistEnv,service} from './engine.mjs'
import {dir} from './pet.mjs'

function pathFor(target){
  if(!/^[0-9a-f]{64}$/.test(target))throw Error('invalid target')
  return join(dir,'room-'+target,'choice.js')
}
function write(path,data){
  const temp=path+'.'+randomUUID()
  writeFileSync(temp,'renderChoice('+JSON.stringify(data)+');',{flag:'wx',mode:0o600})
  renameSync(temp,path)
}
export function resetChoice(target){
  if(target&&existsSync(pathFor(target)))write(pathFor(target),null)
}

// 창을 별도로 열지 않는다. 전에 사용자가 연 계정별 작은 창에만 버튼을 제공한다.
export function offerChoice(data,extra={}){
  if(!data.target||!existsSync(join(dir,'room-'+data.target,'index.html')))return
  const env={...artistEnv(),...extra}
  delete env.CHATCHEW_DRAWING
  const child=spawn(process.execPath,['--no-warnings',fileURLToPath(new URL('hook.mjs',import.meta.url)),'--window-choice'],
    {cwd:import.meta.dirname,env,detached:true,stdio:['pipe','ignore','ignore']})
  child.on('error',()=>{})
  child.stdin.on('error',()=>{})
  child.stdin.end(JSON.stringify(data))
  child.unref()
}

// 기기 밖에서 연결할 수 없는 임시 수신기. 화면에는 기기 키나 계정 정보를 보내지 않는다.
// 토큰은 주소·로그에 담지 않고 권한이 제한된 창 파일과 한 번의 요청 본문에만 쓴다.
export async function receiveChoice(data,active,submit){
  const {target,expires,label,stage}=data
  const path=pathFor(target)
  if(!active()||expires<=Date.now())return
  const token=randomBytes(32).toString('base64url')
  let used=false,timer,port
  const valid=()=>!used&&Date.now()<expires&&active()
  function close(){
    used=true
    clearInterval(timer)
    server.close()
    try{if(readFileSync(path,'utf8').includes(token))write(path,null)}catch{}
  }
  const server=createServer({requestTimeout:3000,headersTimeout:3000,maxHeaderSize:4096},async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Connection','close')
    const finish=status=>{res.writeHead(status);res.end()}
    if(req.headers.host!=='127.0.0.1:'+port||req.headers.origin!=='null'||req.url!=='/choice')return finish(403)
    res.setHeader('Access-Control-Allow-Origin','null')
    if(req.method==='OPTIONS'){
      res.setHeader('Access-Control-Allow-Methods','POST')
      res.setHeader('Access-Control-Allow-Private-Network','true')
      return finish(204)
    }
    if(req.method!=='POST'||!/^text\/plain(?:;|$)/i.test(req.headers['content-type']||'')||
       !(Number(req.headers['content-length'])<=80))return finish(403)
    try{
      let body=''
      for await(const chunk of req){body+=chunk;if(body.length>80)return finish(403)}
      const mode=body==='approve.'+token?'승인':body==='later.'+token?'보류':null
      if(!mode)return finish(403)
      if(!valid())return finish(409)
      finish(204)
      close()
      await submit(mode)
    }catch{if(!res.headersSent)finish(409)}
  })
  server.maxConnections=6
  server.setTimeout(3000)
  server.on('error',close)
  server.listen(0,'127.0.0.1',()=>{
    try{
      if(!valid())return close()
      port=server.address().port
      write(path,{port,token,label,stage,service,expires})
      timer=setInterval(()=>{
        try{if(!valid()||!readFileSync(path,'utf8').includes(token))close()}catch{close()}
      },3000)
    }catch{close()}
  })
}

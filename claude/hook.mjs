import {resetChoice} from './choice.mjs'
import {service} from './engine.mjs'
import {mkdirSync,readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {createHmac,randomBytes} from 'node:crypto'
import {dir,file} from './pet.mjs'
import {config,login,logout} from './account.mjs'
import {api,loadPet,post} from './net.mjs'
import {wantsWindow} from './show.mjs'
import {normalize,observe} from './observe.mjs'
import {openWindow,updateWindow} from './viewer.mjs'
import {withApproval,windowChoice} from './approval.mjs'
import {illustrate} from './artist.mjs'

const labels={leaf:'다정',fire:'도전',star:'상상',tide:'탐구'}
const meals={leaf:'마음복숭아',fire:'불꽃열매',star:'상상열매',tide:'지식열매'}
const valid=x=>typeof x==='string'&&!!x.trim()
function tell(systemMessage,info){
  if(!systemMessage)return
  const output={systemMessage}
  if(info)output.hookSpecificOutput={hookEventName:'UserPromptSubmit',additionalContext:info}
  console.log(JSON.stringify(output))
}
const report=msg=>tell(msg,'챗츄 플러그인이 처리한 결과입니다. '+msg)
const signIn='먼저 “츄 로그인”을 입력해 이 기기를 연결해 주세요.'

// 세션과 턴은 기기별 비밀 난수로 구분한다. 대화 원문과 답변은 저장하지 않는다.
function transact(fn){
  mkdirSync(dir,{recursive:true,mode:0o700})
  const db=new DatabaseSync(file)
  try{
    db.exec(`PRAGMA busy_timeout=1000; BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT);
      CREATE TABLE IF NOT EXISTS active(s TEXT PRIMARY KEY,id TEXT,data TEXT);
      CREATE TABLE IF NOT EXISTS seen(id TEXT PRIMARY KEY);`)
    const get=k=>db.prepare('SELECT v FROM meta WHERE k=?').get(k)?.v
    const set=(k,v)=>db.prepare('INSERT OR REPLACE INTO meta VALUES(?,?)').run(k,v)
    if(!get('salt'))set('salt',randomBytes(32).toString('hex'))
    const salt=get('salt')
    const hash=(...parts)=>createHmac('sha256',salt).update(JSON.stringify(parts)).digest('hex')
    const value=fn(db,hash,get,set)
    db.exec('COMMIT')
    return value
  }finally{db.close()}
}

function processEvent(e,user){
  const {hook_event_name:name,session_id,prompt_id}=e
  if(!valid(session_id)||e.agent_id||!['UserPromptSubmit','Stop','Interrupt','StopFailure','SessionEnd'].includes(name))return
  return transact((db,hash,get,set)=>{
    const s=hash('session',session_id),id=hash('event',session_id,prompt_id)
    const target=user?hash('account',user.account):null
    const clear=()=>db.prepare('DELETE FROM active WHERE s=?').run(s)
    if(name==='SessionEnd'||!valid(prompt_id)){clear();return}
    if(name!=='UserPromptSubmit'){
      const row=db.prepare('SELECT data FROM active WHERE s=? AND id=?').get(s,id)
      if(!row)return
      clear()
      const saved=JSON.parse(row.data)
      if(name==='Stop'&&e.stop_hook_active===false&&valid(e.last_assistant_message)&&target&&saved.target===target)return {...saved,session:s}
      return
    }
    if(!db.prepare('INSERT OR IGNORE INTO seen VALUES(?)').run(id).changes)return
    clear()
    if(!valid(e.prompt))return
    const input=e.prompt.trim()
    const command=/^(?:챗)?츄\s*(로그인|로그아웃|연결\s*확인|성장\s*확인\s*(?:켜|꺼)|(?:ai|에이아이)\s*진화\s*(?:켜|꺼|재시도|승인|보류))(?:\s*(?:해)?\s*(?:줘|주세요))?[.!?~]*$/iu.exec(input)?.[1].replace(/\s/g,'')
    if(command==='로그인'||command==='로그아웃')return {command,target}
    const show=wantsWindow(input)
    if(!target)return command||show?{message:signIn}:null
    if(command==='연결확인')return {command,target}
    const record=data=>db.prepare('INSERT OR REPLACE INTO active VALUES(?,?,?)').run(s,id,JSON.stringify({target,...data}))
    if(command?.startsWith('성장')){
      const enabled=command.endsWith('켜')
      set('trace'+s+target,enabled?'yes':'no')
      return {message:enabled?'성장 확인을 켰어요.':'성장 확인을 껐어요.'}
    }
    if(command?.includes('진화')){
      const mode=command.split('진화')[1]
      if(mode==='꺼'){
        set('art'+target,'no')
        resetChoice(target)
        return {message:'이 플러그인의 그림 승인 요청을 껐어요. 기존 모습은 유지돼요.'}
      }
      if(mode==='켜')set('art'+target,'yes')
      if(get('art'+target)==='no')return {message:'그림 요청을 꺼 두셨어요. “츄 AI 진화 켜줘”로 다시 받을 수 있어요.'}
      record({redraw:true,mode,submitted:Date.now()})
      return {message:['승인','보류'].includes(mode)?'이 대화의 그림 요청을 확인할게요.':'부화하거나 진화해 새 모습이 필요할 때마다 승인을 요청할게요.'}
    }
    if(show)return {show,target,session:s,mode:'보기'}
    const text=normalize(input),features=observe(text)
    const trace=get('trace'+s+target)==='yes'
    if(features.length)record({trace,event:{id,fingerprint:hash('text',target,text),features}})
    else if(trace&&!/츄|chatchew/iu.test(input))record({miss:true})
  })
}

async function evolve(user,work,pet,meal){
  const {target,session,mode,submitted,ticket}=work
  const [stage,,label]=pet.stage
  if(!stage||pet.look?.at>=stage)return mode&&mode!=='보기'?(stage?'이 단계의 모습이 이미 있어요.':'부화하면 새 모습을 그릴 수 있어요.'):undefined
  const same=()=>config()?.write===user.write&&transact((db,hash,get)=>get('art'+target)!=='no')
  if(!same())return
  return withApproval({identity:'google:'+user.account,stage,label,session,mode,submitted,target,ticket},async()=>{
    if(!same())return
    try{
      const plan=await api('/api/direction',user.read)
      if(plan.stage!==stage||!same())return '현재 단계가 바뀌었거나 이미 그림이 있어 생성을 건너뛰었어요.'
      if(!valid(plan.instruction)||plan.instruction.length>16000)throw Error('plan')
      updateWindow(target,{...pet,look:{...pet.look,stage,status:'drawing'}},meal)
      const art=illustrate(plan.instruction)
      if(!same())return
      const {look}=await post({action:'art',stage,art},user.write)
      if(!look?.art)throw Error('save')
      if(!same())return
      pet.look=look
      return '✦ '+(stage===3?'부화':label+' 진화')+' 완료! '+look.art.title+' 탄생 ✦'
    }catch(err){
      if(same())pet.look={...pet.look,stage,status:'failed'}
      return (err.message==='artist'?service+' 설치와 로그인, 사용량을 확인하세요.':err.message==='shape'?'직전 모습과 너무 닮았어요.':'새 모습을 완성하지 못했어요.')+' “츄 AI 진화 재시도”로 다시 요청하세요.'
    }finally{
      if(config()?.write===user.write){
        const latest=await loadPet(user).catch(()=>pet)
        if(latest.stage[0]===stage&&!(latest.look?.at>=stage))latest.look=pet.look
        if(config()?.write===user.write)updateWindow(target,latest)
      }
    }
  })
}

async function run(){
  if(process.env.CHATCHEW_DRAWING)return
  process.umask(0o077)
  const user=config()
  const input=JSON.parse(readFileSync(0,'utf8'))
  if(process.argv[2]==='--window-choice'){
    if(!user||transact((db,hash)=>hash('account',user.account))!==input.target)return
    return windowChoice(input,async work=>{
      if(config()?.write!==user.write)return
      const pet=await loadPet(user)
      if(pet.stage[0]!==work.stage||config()?.write!==user.write)return
      await evolve(user,work,pet)
    })
  }
  const work=processEvent(input,user)
  if(!work)return
  const {target,command}=work
  if(command==='로그인')return tell(await login(),'챗츄가 로그인 요청을 처리했습니다. 연결 번호는 훅 알림에만 표시합니다.')
  if(command==='로그아웃'){
    if(target){resetChoice(target);updateWindow(target,null)}
    return report(await logout())
  }
  if(work.message)return report(work.message)
  if(work.miss)return tell('일치하는 성장 단서가 없어 집계하지 않았어요.')
  const result=work.event?await api('/api/turn',user.write,work.event):{pet:await loadPet(user)}
  if(config()?.write!==user.write)return
  const {pet,meal}=result
  if(command==='연결확인')return report('구글 계정에 연결됐어요. 누적 '+pet.xp+' XP')
  if(work.show){
    resetChoice(target)
    await openWindow(target,pet,user.read)
    const notice=await evolve(user,work,pet).catch(()=>'새 모습을 확인하지 못했어요. “츄 AI 진화 재시도”로 다시 요청하세요.')
    return report(['츄의 작은 창을 열었어요.',notice].filter(Boolean).join(' '))
  }
  const messages=[]
  if(work.trace)messages.push((result.accepted?result.signals.map(x=>labels[x]).join(' · '):'중복 입력')+' · 누적 '+pet.xp+' XP')
  if(meal)messages.push('🍽️ '+meals[meal]+' 냠냠! '+labels[meal]+' +1 · 누적 '+pet.xp+' XP')
  if(result.accepted||work.redraw){
    updateWindow(target,pet,meal)
    const notice=await evolve(user,work,pet,meal).catch(()=>'성장은 저장됐어요. 그림 승인 요청을 확인하지 못했어요.')
    if(config()?.write!==user.write)return
    if(notice)messages.push(notice)
    else if(result.evolved)messages.push('✦ '+(pet.stage[0]===3?'부화':pet.stage[2]+' 진화')+'! ✦')
  }
  tell(messages.join(' · '))
}
run().catch(err=>tell(err.message==='expired'?'연결이 만료됐어요. “츄 로그아웃” 후 “츄 로그인”으로 다시 연결해 주세요.':'챗츄 연결과 실행 환경을 확인해 주세요.'))

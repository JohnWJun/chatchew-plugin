import {createHash,randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {provider,service} from './engine.mjs'
import {offerChoice,receiveChoice,resetChoice} from './choice.mjs'

const folder=join(homedir(),'.chatchew-approvals')
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const retry='“츄 AI 진화 재시도”로 다시 요청할 수 있어요.'
const validity=600000
const bind=session=>hash([provider,session])

function transaction(fn){
  mkdirSync(folder,{recursive:true,mode:0o700})
  const db=new DatabaseSync(join(folder,'state.sqlite'))
  try{
    db.exec(`PRAGMA busy_timeout=1500; BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS requests (
        k TEXT PRIMARY KEY, session TEXT, owner TEXT, state TEXT, stamp INTEGER
      );`)
    const result=fn(db)
    db.exec('COMMIT')
    return result
  }finally{db.close()}
}

export function windowChoice(data,submit){
  const {key,ticket,session}=data
  const active=()=>transaction(db=>!!db.prepare(
    "SELECT 1 FROM requests WHERE k=? AND session=? AND owner=? AND state='pending' AND stamp>?")
    .get(key,bind(session),ticket,Date.now()-validity))
  return receiveChoice(data,active,mode=>submit({...data,mode,submitted:Date.now()}))
}

// 제안은 즉시 반환한다. 대화의 단독 명령과 창 버튼은 동일한 일회성 요청을 소비한다.
export async function withApproval({identity,stage,label,session,mode,submitted,target,ticket,extra},draw){
  if(!identity||!session||!Number.isSafeInteger(stage)||stage<=0)return
  const key=hash([identity,stage]),owner=randomUUID(),binding=bind(session)
  const decision=mode==='승인'||mode==='보류'
  const now=Date.now()
  const claim=transaction(db=>{
    const row=db.prepare('SELECT * FROM requests WHERE k=?').get(key)
    const age=now-row?.stamp
    if(row&&['asking','drawing'].includes(row.state)&&age<240000)return 'busy'
    if(decision){
      if(row?.state!=='pending'||row.session!==binding||!(submitted>=row.stamp)||age<0||age>validity||
         (ticket&&row.owner!==ticket))return 'expired'
    }else if(row&&!['켜','재시도','보기'].includes(mode)&&!['asking','drawing','later'].includes(row.state))return 'skip'
    const state=!decision?'pending':mode==='승인'?'drawing':'held'
    db.prepare('INSERT OR REPLACE INTO requests VALUES(?,?,?,?,?)').run(key,binding,owner,state,now)
    return state
  })
  if(claim==='expired')return '이 대화에 유효한 그림 요청이 없어요. '+retry
  if(claim==='skip')return
  if(claim==='busy')return mode?'이미 새 모습을 확인하고 있어요.':undefined
  resetChoice(target)
  if(claim==='held')return '그림은 보류했어요. 성장은 그대로예요. '+retry
  if(claim==='pending'){
    const name=/^[가-힣 ]{1,12}$/u.test(label)?label:'현재 단계'
    try{offerChoice({key,ticket:owner,stage,target,session,label:name,expires:now+validity},extra)}catch{}
    return '✦ '+name+' 모습을 그릴까요? 한 장을 그리면 '+service+' 사용량이 소모돼요. 10분 안에 이 대화에 “츄 AI 진화 승인” 또는 “츄 AI 진화 보류”를 입력하세요. '+retry
  }
  try{return await draw()}
  finally{
    transaction(db=>db.prepare("UPDATE requests SET state='used',stamp=? WHERE k=? AND owner=?")
      .run(Date.now(),key,owner))
  }
}

import {spawnSync} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'

const folder=join(homedir(),'.chatchew-approvals')
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const retry='“츄 AI 진화 재시도”로 다시 요청할 수 있어요.'
const cost='이번 그림 한 장에 이 기기의 코덱스 사용량이 소모돼요.'

// 두 플러그인이 같은 계정의 같은 단계에서 동시에 묻지 않도록 짧게 잠근다.
// 승인창이나 그림 생성을 기다리는 동안에는 쓰기 잠금을 잡지 않는다.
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

const dialog=`on run argv
  try
    set reply to display dialog (item 1 of argv) with title "챗츄 · 새 모습" buttons {"나중에", "이번만 그리기"} default button "나중에" cancel button "나중에" giving up after 45
    if gave up of reply then return "later"
    if (button returned of reply) is "이번만 그리기" then return "yes"
  on error number -128
    return "later"
  end try
  return "later"
end run`

function ask(title){
  const {env,platform}=process
  if(env.CHATCHEW_NO_NOTIFICATIONS==='1'||env.SSH_CONNECTION||env.CI)return 'pending'
  const text=title+'\n\n'+cost+'\n츄의 특성과 능력치, 이전 도안을 사용해요. 나중에 그려도 성장은 유지돼요.'
  const options={timeout:48000,encoding:'utf8',stdio:['ignore','pipe','ignore'],env:{}}
  if(platform==='darwin'){
    const result=spawnSync('/usr/bin/osascript',['-e',dialog,text],options)
    if(result.status===0)return result.stdout.trim()==='yes'?'yes':'later'
    if(result.error?.code==='ETIMEDOUT'||result.signal)return 'later'
  }
  if(platform==='linux'&&(env.DISPLAY||env.WAYLAND_DISPLAY)){
    for(const k of ['DISPLAY','WAYLAND_DISPLAY','XDG_RUNTIME_DIR','XAUTHORITY','LANG','HOME'])if(env[k])options.env[k]=env[k]
    const result=spawnSync('/usr/bin/zenity',['--question','--default-cancel','--timeout=45',
      '--title=챗츄 · 새 모습','--ok-label=이번만 그리기','--cancel-label=나중에','--no-markup','--text='+text],options)
    if(result.status===0)return 'yes'
    if(result.status===1||result.status===5||result.signal)return 'later'
  }
  return 'pending'
}

// 승인 한 건은 한 단계의 한 번의 시도에만 유효하다. 묵시적 재시도나 영구 허용은 없다.
export async function withApproval({identity,stage,label,session,mode,submitted},draw){
  if(!identity||!session||!Number.isSafeInteger(stage)||stage<=0)return
  const key=hash([identity,stage]),owner=randomUUID(),binding=hash(session)
  const textMode=mode==='승인'
  const claim=transaction(db=>{
    const now=Date.now()
    const row=db.prepare('SELECT * FROM requests WHERE k=?').get(key)
    const age=now-row?.stamp
    if(row&&['asking','drawing'].includes(row.state)&&age<240000)return 'busy'
    if(textMode){
      if(row?.state!=='pending'||row.session!==binding||!(submitted>=row.stamp)||age<0||age>600000)return 'expired'
    }else if(row&&!['켜','재시도'].includes(mode)&&!['asking','drawing'].includes(row.state))return 'skip'
    db.prepare('INSERT OR REPLACE INTO requests VALUES(?,?,?,?,?)').run(key,binding,owner,'asking',now)
    return 'ok'
  })
  if(claim==='expired')return '이 대화에 유효한 그림 요청이 없어요. '+retry
  if(claim!=='ok')return mode?'이미 새 모습을 확인하고 있어요.':undefined
  const set=state=>transaction(db=>db.prepare('UPDATE requests SET state=?,stamp=? WHERE k=? AND owner=?')
    .run(state,Date.now(),key,owner).changes)
  const name=/^[가-힣 ]{1,12}$/u.test(label)?label:'현재 단계'
  const title=stage===3?'츄가 부화했어요! 아기 모습을 그릴까요?':name+'로 성장한 츄의 새 모습을 그릴까요?'
  const answer=textMode?'yes':ask(title)
  if(answer!=='yes'){
    if(!set(answer))return
    if(answer==='pending')return title+' '+cost+' 그리려면 10분 안에 이 대화에 “츄 AI 진화 승인”을 입력하세요. '+retry
    return '그림은 보류했어요. 성장은 그대로예요. '+retry
  }
  if(!set('drawing'))return
  try{return await draw()}
  finally{set('used')}
}

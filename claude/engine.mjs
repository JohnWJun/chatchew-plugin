import {spawnSync} from 'node:child_process'
import {existsSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {homedir,tmpdir,userInfo} from 'node:os'
import {delimiter,isAbsolute,join} from 'node:path'

// 설치본마다 한 제공자만 사용한다. 오류가 나도 다른 서비스로 전환하지 않는다.
export const provider='claude'
export const service=provider==='claude'?'클로드 코드':'코덱스'

export function artistEnv(source=process.env){
  const env={CHATCHEW_DRAWING:'1'}
  if(source.CHATCHEW_NO_NOTIFICATIONS==='1')env.CHATCHEW_NO_NOTIFICATIONS='1'
  for(const k of ['HOME','USERPROFILE','PATH','SystemRoot','LANG','LC_ALL','TMPDIR','TEMP','TMP',
    provider==='claude'?'CLAUDE_CONFIG_DIR':'CODEX_HOME'])
    if(source[k])env[k]=source[k]
  // macOS의 클로드 코드는 로그인한 사용자 이름으로 키체인의 계정을 찾는다.
  if(provider==='claude'&&process.platform==='darwin')env.USER=source.USER||userInfo().username
  env.PATH=[join(homedir(),'.local','bin'),...(env.PATH||'').split(delimiter).filter(isAbsolute)].join(delimiter)
  return env
}

export function runArtist(instruction,schema){
  const cwd=mkdtempSync(join(tmpdir(),'chatchew-art-'))
  try{
    const local=join(homedir(),'.local','bin',provider)
    const file=join(cwd,'design.json')
    if(provider==='codex')writeFileSync(file,JSON.stringify(schema),{mode:0o600})
    const args=provider==='claude'?
      ['--print','--safe-mode','--no-session-persistence','--strict-mcp-config','--tools','',
       '--disable-slash-commands','--output-format','json','--json-schema',JSON.stringify(schema),
       '--system-prompt','받은 도안 지시를 따라 지정된 형식의 도형 데이터 한 건만 반환하세요.']:
      ['exec','--ignore-user-config','--ephemeral','--no-subagents','--skip-git-repo-check',
       '--sandbox','read-only','--disable','hooks','--disable','plugins','--disable','apps',
       '--disable','shell_tool','--disable','image_generation','-c','web_search="disabled"',
       '-c','model_reasoning_effort="low"','--output-schema',file,'-']
    const result=spawnSync(existsSync(local)?local:provider,args,{
      cwd,env:artistEnv(),input:instruction,encoding:'utf8',timeout:140000,maxBuffer:1024*1024
    })
    if(result.status!==0)throw Error('artist')
    const output=JSON.parse(result.stdout)
    if(provider==='codex')return output
    if(output?.is_error!==false||!output.structured_output)throw Error('artist')
    return output.structured_output
  }finally{rmSync(cwd,{recursive:true,force:true})}
}

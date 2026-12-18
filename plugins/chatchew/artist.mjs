import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, isAbsolute, join } from 'node:path';
import './room/sprite.js';

const {layers,parse}=globalThis.ChewRender;
const strings = { type:'array', items:{type:'string'} };
const schema = {
  type:'object', additionalProperties:false, required:['title','colors',...layers],
  properties:{ title:{type:'string'}, colors:strings, ...Object.fromEntries(layers.map(k=>[k,strings])) }
};

// 실제 작업 폴더와 대화, 서버 접속 환경은 생성 과정에 전달하지 않는다.
export function artistEnv(source=process.env) {
  const env={CHATCHEW_DRAWING:'1'};
  if(source.CHATCHEW_NO_NOTIFICATIONS==='1') env.CHATCHEW_NO_NOTIFICATIONS='1';
  for(const k of ['HOME','USERPROFILE','PATH','SystemRoot','LANG','LC_ALL','TMPDIR','TEMP','TMP','CODEX_HOME'])
    if(source[k]) env[k]=source[k];
  env.PATH = [join(homedir(),'.local','bin'),... (env.PATH||'').split(delimiter).filter(isAbsolute)].join(delimiter);
  return env;
}

export function illustrate(instruction) {
  const cwd=mkdtempSync(join(tmpdir(),'chatchew-art-'));
  try {
    const env=artistEnv();
    const local = join(homedir(),'.local','bin','codex');
    const path = join(cwd,'design.json');
    writeFileSync(path,JSON.stringify(schema),{mode:0o600});
    const args = ['exec','--ignore-user-config','--ephemeral','--no-subagents','--skip-git-repo-check',
      '--sandbox','read-only','--disable','hooks','--disable','plugins','--disable','apps',
      '--disable','shell_tool','--disable','image_generation','-c','web_search="disabled"',
      '-c','model_reasoning_effort="low"','--output-schema',path,'-'];
    const result=spawnSync(existsSync(local)?local:'codex',args,{
      cwd,env,input:instruction,encoding:'utf8',timeout:140000,maxBuffer:1024*1024
    });
    if (result.status!==0) throw Error('생성 실패');
    return parse(JSON.parse(result.stdout));
  } finally { rmSync(cwd,{recursive:true,force:true}); }
}

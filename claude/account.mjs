import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, rmSync, lstatSync } from 'node:fs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { dir } from './pet.mjs';
import { artistEnv } from './artist.mjs';
import {origin,post} from './net.mjs';
import { visit } from './viewer.mjs';

const path=join(dir,'account.json');
const kind='claude';
const hash=value=>createHash('sha256').update(value).digest('hex');
function save(data){
  mkdirSync(dir,{recursive:true,mode:0o700});
  const tmp=path+'.'+randomUUID();
  writeFileSync(tmp,JSON.stringify(data),{mode:0o600,flag:'wx'});
  renameSync(tmp,path);
}
function load(){
  if(!existsSync(path))return null;
  const st=lstatSync(path);
  if(!st.isFile() || (process.getuid && (st.uid!==process.getuid() || st.mode&0o077)))throw Error('계정 파일 권한 오류');
  return JSON.parse(readFileSync(path,'utf8'));
}
function valid(data){
  return /^cc_r_[0-9a-f]{64}$/.test(data?.read)&&/^cc_w_[0-9a-f]{64}$/.test(data?.write)
    &&/^[a-f0-9-]{36}$/.test(data?.account);
}
export function config(){
  const data=load();
  if(!data || data.pending)return null;
  if(!valid(data))throw Error('계정 파일 오류');
  return data;
}
export async function login(){
  if(valid(load()))return '이미 연결했어요. 다른 계정으로 바꾸려면 먼저 “츄 로그아웃”을 입력해 주세요.';
  const proof=randomBytes(32).toString('hex');
  const challenge=hash(proof);
  save({pending:challenge,start:Date.now()});
  await visit(origin+'/#'+kind+'-'+challenge.slice(0,-6));
  const child=spawn(process.execPath,['--no-warnings',fileURLToPath(new URL('./pair.mjs',import.meta.url))],
    {env:artistEnv(),detached:true,stdio:['pipe','ignore','ignore']});
  child.on('error',()=>{});child.stdin.on('error',()=>{});
  child.stdin.end(proof);child.unref();
  return '구글 로그인 후 연결 번호 '+challenge.slice(-6).toUpperCase()+' 를 5분 안에 입력해 주세요. “츄 연결 확인”으로 확인할 수 있어요.';
}
export async function poll(proof){
  const challenge=hash(proof);
  const start=load()?.start;
  while(Date.now()-start<300000 && load()?.pending===challenge){
    await delay(3000);
    try{
      const data=await post({action:'exchange',kind,proof});
      if(!valid(data))continue;
      if(load()?.pending!==challenge){await post({action:'forget'},data.write);return;}
      save({read:data.read,write:data.write,account:data.account});
      return;
    }catch{}
  }
}
export async function logout(){
  const data=load();
  rmSync(path,{force:true});
  if(valid(data)){
    try{await post({action:'forget'},data.write);}
    catch{return '기기에서 로그아웃했어요. 챗츄 웹에서도 해당 기기 연결을 해제해 주세요.';}
  }
  return '이 기기에서 구글 계정 연결을 해제했어요.';
}

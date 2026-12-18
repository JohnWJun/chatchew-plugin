import { watchRoom } from './live.mjs';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dir } from './pet.mjs';

const room = new URL('./room/', import.meta.url);
const folder = target => join(dir, 'room-' + target);

function replace(file, text) {
  const temp = file + '.' + randomUUID();
  writeFileSync(temp, text, { mode: 0o600 });
  renameSync(temp, file);
}

// 계정별 비공개 폴더에 표시 정보만 기록한다.
export function updateWindow(target, pet, meal = null) {
  if (!existsSync(folder(target))) return;
  const data=pet?{...pet,meal}:null;
  replace(join(folder(target),'current.js'),'renderSnapshot('+JSON.stringify(data)+');');
}

function browsers() {
  if (process.platform === 'darwin') return [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium'
  ];
  if (process.platform === 'win32') return [
    process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA
  ].filter(Boolean).flatMap(root => [
    join(root, 'Google/Chrome/Application/chrome.exe'),
    join(root, 'Microsoft/Edge/Application/msedge.exe')
  ]);
  return ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'];
}

export function prepareWindow(target, pet, readKey) {
  const path = folder(target);
  mkdirSync(path, { recursive: true, mode: 0o700 });
  if (!existsSync(join(path,'choice.js'))) replace(join(path,'choice.js'),'renderChoice(null);');
  const html = readFileSync(new URL('panel.html', room), 'utf8')
    .replace('<head>', '<head><base href="' + room.href.replaceAll('&', '&amp;') + '">');
  const index = join(path, 'index.html');
  replace(index, html);
  updateWindow(target, pet);
  try { watchRoom(target,readKey); } catch { /* 기기 내 훅 갱신은 계속한다. */ }
  return index;
}

export async function openWindow(target, pet, readKey) {
  const browser = browsers().find(path => existsSync(path));
  if (!browser) throw Error('browser_unavailable');
  const index=prepareWindow(target,pet,readKey);
  return start(browser,['--app=' + pathToFileURL(index).href, '--window-size=344,452']);
}

export function visit(url) {
  const browser=browsers().find(path=>existsSync(path));
  if(!browser)throw Error('browser_unavailable');
  return start(browser,[url]);
}
async function start(browser,args) {
  const env={};
  for(const key of ['HOME','PATH','USERPROFILE','SystemRoot','TEMP','TMPDIR','LANG','DISPLAY','XDG_RUNTIME_DIR','WAYLAND_DISPLAY','DBUS_SESSION_BUS_ADDRESS'])
    if(process.env[key])env[key]=process.env[key];
  await new Promise((resolve, reject) => {
    const child = spawn(browser, args,
      { stdio: 'ignore', detached: true, env });
    child.once('error', reject);
    child.once('spawn', () => { child.unref(); resolve(); });
  });
}

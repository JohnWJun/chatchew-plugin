import {runArtist} from './engine.mjs';
export {artistEnv} from './engine.mjs';
import './room/sprite.js';

const {layers,parse}=globalThis.ChewRender;
const strings = { type:'array', items:{type:'string'} };
const schema = {
  type:'object', additionalProperties:false, required:['title','colors',...layers],
  properties:{ title:{type:'string'}, colors:strings, ...Object.fromEntries(layers.map(k=>[k,strings])) }
};

// 실제 작업 폴더와 대화, 서버 접속 환경은 생성 과정에 전달하지 않는다.
export function illustrate(instruction) {
  return parse(runArtist(instruction,schema));
}

import { config } from './account.mjs';
import { createInterface } from 'node:readline';
import {loadPet} from './net.mjs';

const tool = {
  name: 'get_pet',
  description: '츄의 경험치, 성장 수치, 다음 식사까지의 진행도와 마지막 식사를 조회합니다.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
};
const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const error = (code, message) => ({ error: { code, message } });
async function handle({ method, params }) {
  switch (method) {
    case 'initialize':
      return { result: {
        protocolVersion: versions.includes(params?.protocolVersion) ? params.protocolVersion : versions[0],
        capabilities: { tools: {} }, serverInfo: { name: 'chatchew', version: '0.8.1' }
      }};
    case 'ping': return { result: {} };
    case 'tools/list': return { result: { tools: [tool] } };
    case 'tools/call': {
      const args = params?.arguments === undefined ? {} : params.arguments;
      if (params?.name !== tool.name || !args || typeof args !== 'object' ||
          Array.isArray(args) || Object.keys(args).length) return error(-32602, 'Invalid tool or arguments');
      try { const account=config(); if(!account)return error(-32603,'먼저 츄 로그인을 입력해 주세요.'); const {xp,stats,progress,lastMeal}=await loadPet(account);return { result: { content: [{ type: 'text', text: JSON.stringify({xp,stats,progress,lastMeal}) }] } }; }
      catch { return error(-32603, 'Cannot read pet'); }
    }
    default: return error(-32601, 'Method not found');
  }
}

for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  if (!line.trim()) continue;
  let request;
  const respond = (value, id = null) => console.log(JSON.stringify({ jsonrpc: '2.0', id, ...value }));
  try { request = JSON.parse(line); }
  catch { respond(error(-32700,'Parse error')); continue; }
  if (request?.jsonrpc !== '2.0' || typeof request.method !== 'string') {
    respond(error(-32600, 'Invalid request')); continue;
  }
  if ('id' in request) respond(await handle(request), request.id);
}

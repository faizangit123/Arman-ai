import {NativeModules} from 'react-native';
import type {LlamaContext} from 'llama.rn';
import type {Message} from './assistant';

let context: Promise<LlamaContext> | undefined;
function localContext() {
  return context ??= (async () => {
    const model: string = await NativeModules.ArmanOnDevice.modelPath();
    const {initLlama} = await import('llama.rn');
    return initLlama({model, n_ctx: 2048, n_batch: 128, n_threads: 4, n_gpu_layers: 0, use_mlock: false});
  })().catch(error => { context = undefined; throw error; });
}

export async function localChat(text: string, history: Message[], onText?: (text: string) => void) {
  const model = await localContext();
  const system = {role:'system', content:'You are Arman, a friendly personal assistant. Answer the user directly and briefly in plain language. You can draft and explain things. Never claim to have performed an external action.'};
  const turns = history.slice(-6).map(row => ({role:row.role === 'model' ? 'assistant' : 'user', content:row.body.slice(0,700)}));
  while (turns.length && turns[0].role !== 'user') turns.shift();
  let partial = '';
  let lastUpdate = 0;
  const result = await model.completion({
    messages:[system, ...turns, {role:'user',content:text}], n_predict:160, temperature:0.45, stop:['<|im_end|>','<|im_start|>'],
  }, onText ? chunk => {
    partial += chunk.token;
    if(Date.now()-lastUpdate>=75 || /[.!?]\s*$/.test(partial)) { lastUpdate=Date.now();onText(partial); }
  } : undefined);
  const answer = result.text.trim();
  if (!answer) throw Error('I missed that. Could you phrase it another way?');
  return answer;
}

export async function describeLocalPhoto(uri: string) {
  const labels: string = await NativeModules.ArmanOnDevice.describePhoto(uri);
  return labels ? 'On this phone, I can pick out these details: ' + labels + '.' : 'I couldn’t make out clear details in this photo.';
}

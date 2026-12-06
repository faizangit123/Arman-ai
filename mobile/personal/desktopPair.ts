import * as SecureStore from 'expo-secure-store';

type DesktopPair={token:string;certificate:string|null};
const key='desktop.pair.v2';
export async function desktopPair():Promise<DesktopPair|null>{
  const saved=await SecureStore.getItemAsync(key);
  if(saved!==null)return JSON.parse(saved);
  const token=await SecureStore.getItemAsync('desktop.token');
  return token?{token,certificate:await SecureStore.getItemAsync('desktop.certificate')}:null;
}
export async function storeDesktopPair(pair:DesktopPair|null){
  await SecureStore.setItemAsync(key,JSON.stringify(pair));
  // The single replacement above also makes a forgotten legacy pair inaccessible after a restart.
  await Promise.all(['desktop.token','desktop.certificate'].map(old=>SecureStore.deleteItemAsync(old)));
}

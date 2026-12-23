import {useWindowDimensions} from 'react-native';
import {useSafeAreaFrame} from 'react-native-safe-area-context';
import {viewport} from './viewport';

// Both hooks subscribe to resize. No key or orientation remount, so a new
// window allocation cannot reset the focused input or interrupt a voice turn.
export function useAssistantWindow(){
  const window=useWindowDimensions();
  const frame=useSafeAreaFrame();
  return {...window,...viewport(window,frame)};
}

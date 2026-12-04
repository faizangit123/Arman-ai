import {useEffect, useState} from "react";

const text = "Hi, I’m Arman, your personal AI assistant. I’m here to help you manage your work, organize your life and get things done. Just tell me what you need, and I’ll take care of it.";
export function Introduction() {
  const [visible,setVisible] = useState(()=>!localStorage.getItem("arman.introduction"));
  useEffect(()=>{
    if(!visible || !window.speechSynthesis) return;
    const speech=new SpeechSynthesisUtterance(text);
    speech.onend=()=>localStorage.setItem("arman.introduction","heard");
    const timer=window.setTimeout(()=>window.speechSynthesis.speak(speech),250);
    return ()=>{window.clearTimeout(timer);window.speechSynthesis.cancel();};
  },[visible]);
  if(!visible) return null;
  return <div><p>{text}</p><button onClick={()=>{
    localStorage.setItem("arman.introduction","dismissed");
    setVisible(false);
  }}>Dismiss introduction</button></div>;
}

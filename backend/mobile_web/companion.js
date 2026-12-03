const el=id=>document.getElementById(id);
let token=sessionStorage.getItem("arman-device")||"",busy=false;
function view(){el("pair").hidden=!!token;el("connected").hidden=!token;}
async function post(path,data){
  const res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(data)});
  if(!res.ok)throw Error(res.status===401?"Pair this phone again.":"Desktop returned "+res.status+".");
  return res.json();
}
el("pair").onsubmit=async e=>{e.preventDefault();try{
  const r=await post("/pair",{label:el("label").value,code:el("code").value.trim()});token=r.token;sessionStorage.setItem("arman-device",token);
  el("code").value="";view();el("status").textContent="Paired. Keep this page open for handoffs.";
}catch(err){el("status").textContent=err.message;}};
el("share").onsubmit=async e=>{e.preventDefault();try{await post("/share",{text:el("message").value});el("message").value="";el("status").textContent="Saved in Arman’s Phone notes.";}catch(err){el("status").textContent=err.message;}};
el("forget").onclick=()=>{sessionStorage.removeItem("arman-device");location.reload();};
el("action").onclick=()=>{el("action").hidden=true;el("details").textContent="";};
async function poll(){
  if(!token||busy||document.hidden||!el("action").hidden)return;
  busy=true;try{
    const {job}=await post("/poll",{battery:-1});if(!job)return;
    if(!/^\+[1-9][0-9]{6,14}$/.test(job.destination))return;
    const dial=job.kind==="dial";
    el("details").textContent=job.body;el("action").href=dial?"tel:"+job.destination:"sms:"+job.destination+(/iPad|iPhone/i.test(navigator.userAgent)?"&":"?")+"body="+encodeURIComponent(job.body);
    el("action").textContent=(dial?"Open dialer for ":"Open message to ")+job.destination;el("action").hidden=false;
  }catch(err){el("status").textContent=err.message;}finally{busy=false;}
}
view();setInterval(poll,5000);

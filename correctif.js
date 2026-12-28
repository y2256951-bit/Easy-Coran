// Correctif de la reconnaissance vocale (à charger après le script principal)
// 1) les signes d'arrêt ne prennent plus l'identifiant du mot suivant
const renderOrigine=render;
render=function(){
 renderOrigine.apply(this,arguments);
 document.querySelectorAll("#text .w.silent").forEach(e=>e.removeAttribute("id"));
};
// 2) tous les mots entendus sont traités, même avant la fin de la phrase
advance=function(R,final){
 if(!R.length)return;
 if(allowBism){
  if(sim(R[0],"بسم")>=.6){
   if(R.length<4&&!final)return;
   if(R.length>=4&&BISM.split(" ").every((w,k)=>sim(R[k],w)>=.5)){lastLen=4;allowBism=false}
  } else allowBism=false;
 }
 const sens=+$("sens").value,free=sens===0,th=free?.35:sens,strict=Math.max(th,.75);
 const ok=(r,w,t=th)=>!!r&&!!w&&sim(r,w)>=t;
 const good=n=>{for(let k=0;k<n;k++){okW(pos);pos++}errAt=-1};
 if(lastLen>R.length)lastLen=R.length;
 while(lastLen<R.length&&pos<words.length){
  const r=R[lastLen],r1=R[lastLen+1],w=words[pos],w1=words[pos+1],nm=fw[pos];
  if(ok(r,w)){good(1);lastLen++;continue}
  if(nm&&ok(r,nm[0],.5)){
   if(nm.every((n,k)=>ok(R[lastLen+k],n,.5))){good(1);lastLen+=nm.length;continue}
   if(!final)break;
  }
  if(r1&&ok(r+r1,w,strict)){good(1);lastLen+=2;continue}
  if(w1&&ok(r,w+w1,strict)){good(2);lastLen++;continue}
  // mot mal entendu : les deux suivants confirment qu'on a continué
  if(ok(r,w1,strict)&&ok(r1,words[pos+2],strict)){
   if(!free){setCls(pos,"w bad");beep()}else{setCls(pos,"w bad");vibOnly()}
   pos++;errAt=-1;continue;
  }
  // répétition d'un mot déjà validé
  if(words.slice(Math.max(0,pos-6),pos).some(x=>ok(r,x,strict))){lastLen++;continue}
  if(!final)break;
  if(free){setCls(pos,"w bad");vibOnly();pos++;lastLen++;continue}
  if(errAt!==pos){errAt=pos;setCls(pos,"w bad")}
  if(!beepedThis){beepedThis=true;beep()}
  lastLen++;
 }
};

"use strict";
const K={db:"pos_handover_v2",seq:"pos_handover_seq_v2",draft:"pos_handover_draft_v2",bk:"pos_handover_backup_at"};
const ACK="أقر أنا التاجر المذكور بياناته أعلاه بأنني راجعت جميع البيانات الواردة بهذا المحضر وهي صحيحة، وأن الماكينة وملحقاتها المبيّنة أعلاه تم استلامها/تسليمها بالحالة الموضحة، وذلك بكامل إرادتي وبحضور مندوب المنطقة السابق ومشرف المنطقة. وأقر بأن هذا المحضر حجة عليّ، ولا أملك الرجوع فيه أو الطعن على ما ورد به مستقبلًا، وأتحمل المسؤولية الكاملة عن الماكينة وملحقاتها اعتبارًا من تاريخ هذا المحضر.";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const digits=s=>String(s).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d));
const fmt=d=>new Date(d).toLocaleString("ar-EG",{dateStyle:"short",timeStyle:"short"});
const P=n=>window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins[n];
const native=()=>!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
let records=load(),photo="",current=null,tt,editingId=null;
function load(){try{const a=JSON.parse(localStorage.getItem(K.db)||"[]");return Array.isArray(a)?a:[]}catch{return[]}}
function persist(){localStorage.setItem(K.db,JSON.stringify(records))}
function toast(t){const el=$("#toast");el.textContent=t;el.classList.add("show");clearTimeout(tt);tt=setTimeout(()=>el.classList.remove("show"),3500)}
const seq=()=>Number(localStorage.getItem(K.seq)||0);
const serial=n=>"POS-"+String(n).padStart(5,"0");
function head(){$("#serial").textContent=serial(seq()+1);$("#count").textContent=records.length?"("+records.length+")":""}
$("#ackText").textContent=ACK;

/* ---- tabs ---- */
function showTab(t){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("on",b.dataset.tab===t));$("#new").classList.toggle("hide",t!=="new");$("#records").classList.toggle("hide",t!=="records");if(t==="records")render()}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));

/* ---- draft (auto-save while typing) ---- */
const form=$("#form"),TEXT=["village","merchant","machine","phone"];
function saveDraft(){if(editingId)return;const d={};TEXT.forEach(n=>d[n]=form[n].value);["charger","battery","sim"].forEach(n=>d[n]=form[n].checked);localStorage.setItem(K.draft,JSON.stringify(d))}
function restoreDraft(){try{const d=JSON.parse(localStorage.getItem(K.draft)||"null");if(!d)return;TEXT.forEach(n=>form[n].value=d[n]||"");["charger","battery","sim"].forEach(n=>form[n].checked=!!d[n])}catch{}}
form.addEventListener("input",saveDraft);restoreDraft();

/* ---- photo ---- */
$("#photo").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{photo=await compress(f);$("#preview").src=photo;$("#preview").classList.remove("hide")}catch{toast("الصورة لم تُفتح، جرّب صورة أخرى")}};
function compress(file){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>{const i=new Image();i.onload=()=>{const s=Math.min(1,1600/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=Math.round(i.width*s);c.height=Math.round(i.height*s);c.getContext("2d").drawImage(i,0,0,c.width,c.height);ok(c.toDataURL("image/jpeg",.82))};i.onerror=no;i.src=r.result};r.onerror=no;r.readAsDataURL(file)})}

/* ---- GPS ---- */
$("#gpsBtn").onclick=()=>{if(!navigator.geolocation)return toast("الموقع غير مدعوم");$("#gpsMsg").textContent="جارٍ التحديد...";navigator.geolocation.getCurrentPosition(p=>{form.lat.value=p.coords.latitude;form.lng.value=p.coords.longitude;$("#gpsMsg").textContent="تم تحديد الموقع ✓"},()=>{$("#gpsMsg").textContent="تعذر تحديد الموقع";toast("فعّل GPS وأذن التطبيق بالموقع")},{enableHighAccuracy:true,timeout:20000})};

/* ---- save / update record ---- */
const submitBtn=form.querySelector('button[type="submit"]');
const cancelEditBtn=document.createElement("button");
cancelEditBtn.type="button";
cancelEditBtn.id="cancelEdit";
cancelEditBtn.className="btn alt full hide";
cancelEditBtn.textContent="إلغاء التعديل";
submitBtn.insertAdjacentElement("afterend",cancelEditBtn);

function resetEditor(){
  editingId=null;
  form.reset();
  photo="";
  $("#preview").removeAttribute("src");
  $("#preview").classList.add("hide");
  $("#gpsMsg").textContent="لم يتحدد الموقع";
  submitBtn.textContent="حفظ المحضر";
  cancelEditBtn.classList.add("hide");
  head();
}
function beginEdit(id){
  const r=records.find(x=>x.id===id);
  if(!r||r.status==="void")return;
  editingId=r.id;
  form.reset();
  TEXT.forEach(n=>form[n].value=r[n]||"");
  ["charger","battery","sim"].forEach(n=>form[n].checked=!!r[n]);
  form.lat.value=r.lat||"";
  form.lng.value=r.lng||"";
  form.ack.checked=true;
  photo=r.photo||"";
  if(photo){$("#preview").src=photo;$("#preview").classList.remove("hide")}
  else{$("#preview").removeAttribute("src");$("#preview").classList.add("hide")}
  $("#gpsMsg").textContent=r.lat&&r.lng?"الموقع المحفوظ موجود":"لم يتحدد الموقع";
  submitBtn.textContent="حفظ التعديلات";
  cancelEditBtn.classList.remove("hide");
  $("#dlg").close();
  showTab("new");
  window.scrollTo({top:0,behavior:"smooth"});
  toast("تعديل المحضر "+r.id);
}
cancelEditBtn.onclick=()=>{resetEditor();toast("تم إلغاء التعديل")};

form.addEventListener("submit",e=>{
  e.preventDefault();
  const g=n=>String(form[n].value||"").trim();
  const machine=digits(g("machine")).replace(/\s+/g,""),phone=digits(g("phone")).replace(/[\s-]/g,"");
  if(!machine)return toast("اكتب رقم الماكينة");
  if(!/^\d{8,15}$/.test(phone))return toast("رقم التليفون أرقام فقط (من 8 إلى 15 رقم)");
  if(records.some(r=>r.id!==editingId&&r.status!=="void"&&String(r.machine).toLowerCase()===machine.toLowerCase()))
    return toast("رقم الماكينة ده مسجل قبل كده في محضر آخر");
  if(!form.ack.checked)return toast("لازم تؤكد الإقرار");

  const now=new Date().toISOString();
  if(editingId){
    const idx=records.findIndex(r=>r.id===editingId);
    if(idx<0){resetEditor();return toast("المحضر غير موجود")}
    const old={...records[idx]};
    const updated={...old,village:g("village"),merchant:g("merchant"),machine,phone,
      charger:form.charger.checked,battery:form.battery.checked,sim:form.sim.checked,
      lat:form.lat.value,lng:form.lng.value,photo,ack:true,ackText:old.ackText||ACK,
      updatedAt:now};
    records[idx]=updated;
    try{persist()}catch{records[idx]=old;return toast("تعذر حفظ التعديلات. مساحة التخزين قد تكون ممتلئة")}
    resetEditor();
    head();render();toast("تم تحديث المحضر "+updated.id);openDetail(updated.id);
    return;
  }

  const n=seq()+1;
  const r={id:serial(n),createdAt:now,village:g("village"),merchant:g("merchant"),machine,phone,
    charger:form.charger.checked,battery:form.battery.checked,sim:form.sim.checked,
    lat:form.lat.value,lng:form.lng.value,photo,ack:true,ackText:ACK,status:"active"};
  records.unshift(r);
  try{persist();localStorage.setItem(K.seq,n)}
  catch{records.shift();return toast("المساحة ممتلئة. احفظ نسخة احتياطية واحذف الصور القديمة")}
  resetEditor();localStorage.removeItem(K.draft);head();
  toast("تم حفظ المحضر "+r.id);openDetail(r.id);
});

/* ---- list ---- */
function render(){
  const q=$("#search").value.trim().toLowerCase();
  const list=records.filter(r=>[r.merchant,r.machine,r.village,r.id].some(x=>String(x).toLowerCase().includes(q)));
  $("#list").innerHTML=list.length?list.map(r=>`<button class="card ${r.status==="void"?"void":""}" data-id="${esc(r.id)}"><b>${esc(r.merchant)} — ${esc(r.machine)}</b><small>${esc(r.id)} · ${esc(r.village)} · ${fmt(r.createdAt)}${r.updatedAt?" · عُدّل "+fmt(r.updatedAt):""}</small>${r.status==="void"?' <span class="tag">ملغي</span>':""}</button>`).join(""):"<p>لا توجد محاضر.</p>";
  const last=Number(localStorage.getItem(K.bk)||0);
  $("#bkWarn").classList.toggle("hide",!(records.length&&Date.now()-last>7*864e5));
}
$("#search").oninput=render;
$("#list").onclick=e=>{const c=e.target.closest(".card");if(c)openDetail(c.dataset.id)};

/* ---- detail ---- */
function openDetail(id){const r=records.find(x=>x.id===id);if(!r)return;current=r;
  const rows=[["رقم المحضر",r.id],["تاريخ الإنشاء",fmt(r.createdAt)]];
  if(r.updatedAt)rows.push(["آخر تعديل",fmt(r.updatedAt)]);
  rows.push(["القرية",r.village],["التاجر",r.merchant],["رقم الماكينة",r.machine],["التليفون",r.phone],
    ["الشاحن",r.charger?"موجود":"غير موجود"],["البطارية",r.battery?"موجودة":"غير موجودة"],
    ["الشريحة",r.sim?"موجودة":"غير موجودة"],["الموقع",r.lat?r.lat+", "+r.lng:"غير محدد"]);
  if(r.status==="void")rows.push(["الحالة","ملغي: "+(r.voidReason||"")]);
  $("#dlgBody").innerHTML=`<div class="grid">${rows.map(a=>`<div><b>${a[0]}</b><span>${esc(a[1])}</span></div>`).join("")}</div>${r.photo?`<img class="dphoto" src="${r.photo}" alt="">`:""}`;
  $("#dlgEdit").classList.toggle("hide",r.status==="void");
  $("#dlgVoid").classList.toggle("hide",r.status==="void");
  $("#dlg").showModal();
}
$("#dlgClose").onclick=()=>$("#dlg").close();
$("#dlgEdit").onclick=()=>{if(current)beginEdit(current.id)};
$("#dlgVoid").onclick=()=>{const why=(prompt("سبب إلغاء المحضر؟ (المحضر يفضل ظاهر في السجل بعلامة ملغي)")||"").trim();if(!why)return;current.status="void";current.voidReason=why;current.voidAt=new Date().toISOString();persist();render();openDetail(current.id);toast("تم إلغاء المحضر")};
$("#dlgSave").onclick=()=>exportImage("save");
$("#dlgShare").onclick=()=>exportImage("share");

/* ---- record image ---- */
const FONT=(s,w)=>`${w||"normal"} ${s}px "Segoe UI",Tahoma,Arial,sans-serif`;
function wrap(x,text,max){const out=[];let line="";for(const w of text.split(" ")){const t=line?line+" "+w:w;if(line&&x.measureText(t).width>max){out.push(line);line=w}else line=t}if(line)out.push(line);return out}
function loadImg(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src})}
async function drawRecord(r){
  const W=1200,M=70,IW=W-2*M,void_=r.status==="void";
  const m=document.createElement("canvas").getContext("2d");m.direction="rtl";m.font=FONT(28);
  const lines=wrap(m,r.ackText||ACK,IW);
  const img=r.photo?await loadImg(r.photo).catch(()=>null):null;
  const ph=img?Math.min(520,img.height*Math.min(IW/img.width,1)):0,pw=img?img.width*(ph/img.height):0;
  const rows=[...(r.updatedAt?[["آخر تعديل",fmt(r.updatedAt)]]:[]),["القرية",r.village],["اسم التاجر",r.merchant],["رقم الماكينة",r.machine],["رقم التليفون",r.phone],["الشاحن",r.charger?"موجود":"غير موجود"],["البطارية",r.battery?"موجودة":"غير موجودة"],["الشريحة",r.sim?"موجودة":"غير موجودة"],["الموقع",r.lat?Number(r.lat).toFixed(5)+" , "+Number(r.lng).toFixed(5):"غير محدد"]];
  let y=170+(void_?70:0);const rowsTop=y;y+=rows.length*70+30;const ackTop=y;y+=60+lines.length*46+30;const photoTop=y;if(img)y+=ph+40;const sigTop=y;y+=240;
  const c=document.createElement("canvas");c.width=W;c.height=y;const x=c.getContext("2d");x.direction="rtl";
  x.fillStyle="#fff";x.fillRect(0,0,W,y);x.fillStyle="#0f2a43";x.fillRect(0,0,W,140);
  x.fillStyle="#fff";x.textAlign="right";x.font=FONT(46,"bold");x.fillText("محضر استلام / تسليم ماكينة",W-M,66);
  x.font=FONT(28);x.fillText(r.id+"   |   "+fmt(r.createdAt),W-M,112);
  if(void_){x.fillStyle="#b3261e";x.fillRect(0,140,W,70);x.fillStyle="#fff";x.font=FONT(30,"bold");x.fillText("محضر ملغي: "+(r.voidReason||""),W-M,188)}
  rows.forEach((a,i)=>{const yy=rowsTop+i*70+48;x.textAlign="right";x.fillStyle="#44596b";x.font=FONT(28);x.fillText(a[0],W-M,yy);
    let fs=32;x.font=FONT(fs,"bold");const vw=IW-280;while(x.measureText(String(a[1])).width>vw&&fs>18){fs-=2;x.font=FONT(fs,"bold")}
    x.fillStyle="#10202e";x.fillText(String(a[1]),W-M-280,yy);x.strokeStyle="#dbe3e9";x.lineWidth=2;x.beginPath();x.moveTo(M,yy+20);x.lineTo(W-M,yy+20);x.stroke()});
  x.fillStyle="#0f2a43";x.font=FONT(34,"bold");x.textAlign="right";x.fillText("إقرار",W-M,ackTop+36);
  x.fillStyle="#10202e";x.font=FONT(28);lines.forEach((l,i)=>x.fillText(l,W-M,ackTop+90+i*46));
  if(img)x.drawImage(img,(W-pw)/2,photoTop,pw,ph);
  const bw=(IW-60)/3,names=["توقيع التاجر","المندوب السابق","مشرف المنطقة"];
  names.forEach((n,i)=>{const bx=W-M-bw-i*(bw+30);x.strokeStyle="#9fb1c0";x.lineWidth=3;x.strokeRect(bx,sigTop+50,bw,150);x.fillStyle="#44596b";x.font=FONT(26,"bold");x.textAlign="center";x.fillText(n,bx+bw/2,sigTop+36)});
  if(void_){x.save();x.translate(W/2,y/2);x.rotate(-.5);x.globalAlpha=.2;x.fillStyle="#b3261e";x.font=FONT(260,"bold");x.textAlign="center";x.fillText("ملغي",0,0);x.restore()}
  return c;
}
function toB64(str){const b=new TextEncoder().encode(str);let s="";for(let i=0;i<b.length;i+=0x8000)s+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(s)}
async function deliver(name,b64,mime,mode,title){
  if(native()){const FS=P("Filesystem");
    if(mode==="save"){await FS.writeFile({path:"POS-Handover/"+name,data:b64,directory:"DOCUMENTS",recursive:true});return "تم الحفظ في: Documents ← POS-Handover"}
    const f=await FS.writeFile({path:name,data:b64,directory:"CACHE"});await P("Share").share({title,files:[f.uri],dialogTitle:title});return ""}
  const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  const file=new File([u],name,{type:mime});
  if(mode==="share"&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title});return ""}
  const a=document.createElement("a");a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return "تم التنزيل";
}
async function exportImage(mode){if(!current)return;try{toast("جارٍ تجهيز الصورة...");const c=await drawRecord(current);const msg=await deliver(current.id+".jpg",c.toDataURL("image/jpeg",.92).split(",")[1],"image/jpeg",mode,"محضر "+current.id);toast(msg||"تم")}catch(err){if(/cancel/i.test(String(err&&err.message||err)))return;toast(mode==="save"?"تعذر الحفظ. استخدم زر الإرسال واختر حفظ":"تعذر تجهيز الصورة")}}

/* ---- backup ---- */
$("#exportBtn").onclick=async()=>{try{const d=new Date().toISOString().slice(0,10);const m=await deliver("pos-handover-backup-"+d+".json",toB64(JSON.stringify({version:2,records})),"application/json","share","نسخة احتياطية");localStorage.setItem(K.bk,Date.now());render();toast(m||"تم تجهيز النسخة الاحتياطية")}catch(err){if(!/cancel/i.test(String(err&&err.message||err)))toast("تعذر حفظ النسخة")}};
$("#importFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text()),inc=Array.isArray(d)?d:d.records;if(!Array.isArray(inc))throw 0;const ids=new Set(records.map(r=>r.id));let n=0;for(const r of inc){if(!r||!r.id||!r.machine||ids.has(r.id))continue;r.status=r.status||"active";records.push(r);ids.add(r.id);n++}records.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));const mx=Math.max(seq(),...records.map(r=>parseInt(String(r.id).replace(/\D/g,""))||0));persist();localStorage.setItem(K.seq,mx);head();render();toast("تم استرجاع "+n+" محضر")}catch{toast("ملف النسخة الاحتياطية غير صالح")}e.target.value=""};

/* ---- android back button + service worker ---- */
const App=P("App");
if(App)App.addListener("backButton",()=>{if($("#dlg").open)return $("#dlg").close();if(!$("#records").classList.contains("hide"))return showTab("new");App.exitApp()});
if(!native()&&"serviceWorker" in navigator)addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
head();

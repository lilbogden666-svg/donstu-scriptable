// DonSTU Scriptable — remote main script
// Version: 1.0.0
const API = "https://donstu-schedule-bot-production.up.railway.app";
const TOKEN_KEY = "donstu_scriptable_access_token";
const SUBGROUP_KEY = "donstu_scriptable_subgroup";
const DEFAULT_SUBGROUP = "2";
const REFRESH_MINUTES = 15;

const C = {bg:"#111827",white:"#F8FAFC",muted:"#AAB7C8",blue:"#69A7FF",pink:"#F472B6",green:"#69D6A5"};

async function api(url, method="GET", token=null, body=null) {
  const r = new Request(url);
  r.method = method;
  r.timeoutInterval = 25;
  r.headers = {"Accept":"application/json",...(token?{"Authorization":"Bearer "+token}:{}),...(body!==null?{"Content-Type":"application/json"}:{})};
  if (body!==null) r.body = JSON.stringify(body);
  return await r.loadJSON();
}
async function pair() {
  const a = new Alert();
  a.title = "ДГТУ · Привязка";
  a.message = "Введи одноразовый код из Telegram.";
  a.addTextField("Код привязки");
  a.addAction("Привязать"); a.addCancelAction("Отмена");
  if (await a.present()!==0) return false;
  const code = a.textFieldValue(0).trim();
  if (!code) throw new Error("Не введён код.");
  const result = await api(API+"/v1/pair/redeem","POST",null,{code,device_name:"iPhone · Scriptable"});
  if (!result.access_token) throw new Error("Сервер не вернул токен.");
  Keychain.set(TOKEN_KEY,result.access_token); return true;
}
function subgroup(){return Keychain.contains(SUBGROUP_KEY)?Keychain.get(SUBGROUP_KEY):DEFAULT_SUBGROUP;}
async function chooseSubgroup(){
  const a=new Alert(); a.title="Подгруппа";
  a.addAction("Подгруппа 1"); a.addAction("Подгруппа 2"); a.addAction("Обе подгруппы"); a.addCancelAction("Отмена");
  const n=await a.present(); if(n>=0&&n<=2) Keychain.set(SUBGROUP_KEY,["1","2","all"][n]);
}
function belongs(x){
  const s=subgroup(); if(s==="all") return true;
  const m=String(x.subject||"").match(/(?:п\s*\/\s*г|подгруппа)\s*(\d+)/i);
  return !m||m[1]===s;
}
function val(x,keys){
  for(const k of keys){const v=x?x[k]:null;if(v!==undefined&&v!==null&&v!==""){if(typeof v==="object") return v.name||v.full_name||v.title||v.fio||"";return String(v);}}
  return "";
}
function teacher(x){return val(x,["teacher","teacher_name","lecturer","lecturer_name","professor","fio"]);}
function number(x){return val(x,["lesson_number","pair_number","number","lesson_no","order"]);}
function lessonsOf(d){return (d.next_lessons||[]).filter(belongs);}
function time(x){return (x.start||"--:--")+(x.end?"–"+x.end:"");}
function left(x){
  if(!x||!x.starts_at) return "";
  const d=new Date(x.starts_at).getTime(); if(Number.isNaN(d)) return "";
  const m=Math.ceil((d-Date.now())/60000);
  if(m<=0) return "Начинается сейчас";
  return m<60?m+" мин":Math.floor(m/60)+" ч "+(m%60)+" мин";
}
function short(s,n){s=String(s||"").trim();return s.length<=n?s:s.slice(0,n-1).trim()+"…";}
function txt(w,s,size,color,bold=false){
  const t=w.addText(String(s||"")); t.font=bold?Font.boldSystemFont(size):Font.systemFont(size); t.textColor=new Color(color); t.lineLimit=1; return t;
}
function currentOf(d){return d.current_lesson&&belongs(d.current_lesson)?d.current_lesson:null;}
function lockRectangle(d,ls){
  const w=new ListWidget(); w.addAccessoryWidgetBackground=true; w.setPadding(0,0,0,0);
  const cur=currentOf(d), x=cur||ls[0];
  txt(w,"ДГТУ · "+(d.group||"РАСПИСАНИЕ")+" · "+(cur?"СЕЙЧАС":"СЛЕДУЮЩАЯ ПАРА"),9,cur?C.green:C.blue,true);
  if(!x){w.addSpacer(2);txt(w,"Пар больше нет 🎉",12,C.white,true);return w;}
  w.addSpacer(2);
  txt(w,short(x.subject||"Занятие",38),12,C.white,true);
  txt(w,(x.date?x.date+" · ":"")+time(x)+" · "+(x.room||"Ауд. —"),9,C.white);
  const t=teacher(x);
  if(t) txt(w,short("Преп. "+t,42),8,C.muted);
  txt(w,cur?("До конца: "+(x.end||"—")):("До пары: "+(left(x)||"—")),9,cur?C.green:C.blue,true);
  const next=cur?ls:ls.slice(1);
  if(next.length){
    const y=next[0];
    txt(w,short("Далее: "+time(y)+" "+(y.subject||"Занятие"),46),8,C.muted);
  }
  return w;
}
function compact(d,ls){
  const w=new ListWidget(); w.backgroundColor=new Color(C.bg); w.setPadding(9,10,9,10);
  const cur=currentOf(d),x=cur||ls[0];
  txt(w,"ДГТУ · "+(d.group||"РАСПИСАНИЕ")+" · ПГ "+subgroup(),9,C.blue,true);
  w.addSpacer(3);
  if(!x){txt(w,"Пар больше нет 🎉",13,C.white,true);return w;}
  txt(w,cur?"● СЕЙЧАС ИДЁТ":"БЛИЖАЙШАЯ ПАРА",9,cur?C.green:C.pink,true);
  txt(w,short(x.subject||"Занятие",48),12,C.white,true);
  txt(w,[x.date||"",time(x)].filter(Boolean).join(" · "),9,C.blue,true);
  txt(w,short("Ауд. "+(x.room||"—")+(teacher(x)?" · "+teacher(x):""),54),8,C.muted);
  txt(w,cur?("До конца: "+(x.end||"—")):("До пары: "+(left(x)||"—")),9,cur?C.green:C.pink,true);
  const next=cur?ls:ls.slice(1);
  if(next.length){
    const y=next[0];
    txt(w,short("Далее: "+time(y)+" · "+(y.subject||"Занятие"),54),8,C.white);
  }
  return w;
}
function expanded(d,ls){
  const w=new ListWidget(); w.backgroundColor=new Color(C.bg); w.setPadding(10,12,10,12);
  const cur=currentOf(d),main=cur||ls[0];
  txt(w,"ДГТУ · "+(d.group||"МОЯ ГРУППА")+" · ПГ "+subgroup(),10,C.blue,true);
  w.addSpacer(3);
  if(!main){txt(w,"Пар больше нет 🎉",14,C.white,true);return w;}
  txt(w,cur?"● СЕЙЧАС ИДЁТ":"БЛИЖАЙШАЯ ПАРА",9,cur?C.green:C.pink,true);
  txt(w,short(main.subject||"Занятие",64),13,C.white,true);
  txt(w,[main.date||"",time(main)].filter(Boolean).join(" · "),10,C.blue,true);
  const meta=["Ауд. "+(main.room||"—"),teacher(main)].filter(Boolean).join("  ·  ");
  txt(w,short(meta,76),9,C.muted);
  txt(w,cur?("До конца: "+(main.end||"—")):("До пары: "+(left(main)||"—")),9,cur?C.green:C.pink,true);
  const upcoming=cur?ls:ls.slice(1);
  if(upcoming.length){
    w.addSpacer(5);
    txt(w,"СЛЕДУЮЩИЕ ЗАНЯТИЯ",9,C.pink,true);
    for(const x of upcoming.slice(0,3)){
      const line=[x.date||"",time(x),x.room?("ауд. "+x.room):"",x.subject||"Занятие"].filter(Boolean).join(" · ");
      txt(w,short(line,86),9,C.white);
    }
  }
  const week=d.week||{};
  w.addSpacer(3);
  txt(w,"НЕДЕЛЯ  ·  "+(week.lesson_count??"—")+" пар  ·  "+(week.free_days??"—")+" свободных дней",8,C.muted,true);
  return w;
}
async function dashboard(){
  if(!Keychain.contains(TOKEN_KEY)){if(!await pair()) return null;}
  return await api(API+"/v1/widget/dashboard","GET",Keychain.get(TOKEN_KEY));
}
async function menu(){
  const a=new Alert(); a.title="ДГТУ · Настройки"; a.message="Подгруппа: "+subgroup();
  a.addAction("Показать расписание"); a.addAction("Изменить подгруппу"); a.addAction("Перепривязать iPhone");
  a.addAction("Компактный предпросмотр"); a.addAction("Расширенный предпросмотр"); a.addCancelAction("Закрыть");
  const n=await a.present();
  if(n===1){await chooseSubgroup();return;}
  if(n===2){Keychain.remove(TOKEN_KEY);await pair();return;}
  if(n>=0){const d=await dashboard();if(!d)return;const ls=lessonsOf(d);if(n===3)await compact(d,ls).presentMedium();else await expanded(d,ls).presentMedium();}
}
try{
  if(!config.runsInWidget){await menu();}
  else{
    const d=await dashboard();
    if(d){
      const ls=lessonsOf(d),f=config.widgetFamily; let w;
      if(f==="accessoryRectangular") w=lockRectangle(d,ls);
      else if(f==="accessoryInline"){
        const x=currentOf(d)||ls[0]; w=new ListWidget(); w.addAccessoryWidgetBackground=true;
        txt(w,x?(x.start||"")+" · "+(x.subject||"Пара"):"ДГТУ · Нет пар",12,C.white);
      }else if(f==="accessoryCircular"){
        const x=ls[0];w=new ListWidget();w.addAccessoryWidgetBackground=true;
        txt(w,x?(x.start||"—"):"✓",14,C.white,true).centerAlignText();
      }else if(f==="small") w=compact(d,ls); else w=expanded(d,ls);
      w.refreshAfterDate=new Date(Date.now()+REFRESH_MINUTES*60000); Script.setWidget(w);
    }
  }
}catch(e){
  if(!config.runsInWidget){const a=new Alert();a.title="ДГТУ · Ошибка";a.message=String(e.message||e);a.addAction("OK");await a.present();}
}
Script.complete();

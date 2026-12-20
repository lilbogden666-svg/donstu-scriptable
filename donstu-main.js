// DonSTU Scriptable — remote main script
// Version: 1.0.0
const API = "https://donstu-schedule-bot-production.up.railway.app";
const TOKEN_KEY = "donstu_scriptable_access_token";
const SUBGROUP_KEY = "donstu_scriptable_subgroup";
const DEFAULT_SUBGROUP = "2";
const REFRESH_MINUTES = 15;

const C = {bg:"#17191F",bg2:"#252832",white:"#F7F7FA",muted:"#A6A9B4",blue:"#9BB8FF",pink:"#FF6FAE",green:"#72DDB4"};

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
  txt(w,"ДГТУ  ·  "+(d.group||"РАСПИСАНИЕ"),9,C.blue,true);
  if(!x){w.addSpacer(2);txt(w,"Сегодня пар больше нет",11,C.white,true);return w;}
  w.addSpacer(2);
  txt(w,short(x.subject||"Занятие",30),12,C.white,true);
  txt(w,time(x)+"  ·  "+(x.room||"Ауд. —"),10,C.white);
  const status=cur?("Идёт · до "+(x.end||"—")):("Через "+(left(x)||"—"));
  txt(w,short(status+(teacher(x)?" · "+teacher(x):""),39),9,cur?C.green:C.muted,true);
  return w;
}
function compact(d,ls){
  const w=new ListWidget();
  const g=new LinearGradient(); g.locations=[0,1]; g.colors=[new Color(C.bg2),new Color(C.bg)];
  w.backgroundGradient=g; w.setPadding(12,13,12,13); w.cornerRadius=20;
  const cur=currentOf(d),x=cur||ls[0];
  const head=w.addStack(); head.layoutHorizontally(); head.centerAlignContent();
  const mark=head.addText("●"); mark.font=Font.boldSystemFont(8); mark.textColor=new Color(cur?C.green:C.pink);
  head.addSpacer(5);
  const title=head.addText("ДГТУ  ·  "+(d.group||"РАСПИСАНИЕ")); title.font=Font.boldSystemFont(10); title.textColor=new Color(C.blue);
  head.addSpacer();
  const pg=head.addText("ПГ "+subgroup()); pg.font=Font.mediumSystemFont(9); pg.textColor=new Color(C.muted);
  w.addSpacer(7);
  if(!x){txt(w,"На сегодня пар больше нет 🎉",14,C.white,true);return w;}
  txt(w,cur?"СЕЙЧАС ИДЁТ":"БЛИЖАЙШАЯ ПАРА",9,cur?C.green:C.pink,true);
  w.addSpacer(2);
  txt(w,short(x.subject||"Занятие",42),14,C.white,true);
  w.addSpacer(3);
  const info=w.addStack(); info.layoutHorizontally(); info.centerAlignContent();
  const clock=info.addText("◷  "+time(x)); clock.font=Font.semiboldSystemFont(10); clock.textColor=new Color(C.white);
  info.addSpacer(10);
  const room=info.addText("⌖  "+(x.room||"—")); room.font=Font.mediumSystemFont(10); room.textColor=new Color(C.muted);
  if(teacher(x)){w.addSpacer(3);txt(w,short("Преподаватель: "+teacher(x),48),9,C.muted);}
  w.addSpacer(4);
  const foot=w.addStack(); foot.layoutHorizontally(); foot.centerAlignContent();
  const remain=foot.addText(cur?("До конца: "+(x.end||"—")):("До пары: "+(left(x)||"—")));
  remain.font=Font.boldSystemFont(9); remain.textColor=new Color(cur?C.green:C.pink);
  const next=cur?ls:ls.slice(1);
  if(next.length){foot.addSpacer();const n=foot.addText("Далее "+time(next[0]));n.font=Font.mediumSystemFont(9);n.textColor=new Color(C.muted);}
  return w;
}
function expanded(d,ls){
  const w=new ListWidget();
  const g=new LinearGradient(); g.locations=[0,0.55,1]; g.colors=[new Color("#292B35"),new Color(C.bg2),new Color(C.bg)];
  w.backgroundGradient=g; w.setPadding(13,15,12,15); w.cornerRadius=22;
  const cur=currentOf(d),main=cur||ls[0];
  const head=w.addStack(); head.layoutHorizontally(); head.centerAlignContent();
  const brand=head.addText("ДГТУ"); brand.font=Font.boldSystemFont(11); brand.textColor=new Color(C.blue);
  head.addSpacer(5);
  const group=head.addText("· "+(d.group||"МОЯ ГРУППА")); group.font=Font.mediumSystemFont(10); group.textColor=new Color(C.muted);
  head.addSpacer();
  const pg=head.addText("ПОДГРУППА "+subgroup()); pg.font=Font.boldSystemFont(8); pg.textColor=new Color(C.pink);
  w.addSpacer(8);
  if(!main){txt(w,"На сегодня пар больше нет 🎉",16,C.white,true);return w;}
  const status=w.addStack(); status.layoutHorizontally(); status.centerAlignContent();
  const dot=status.addText("●"); dot.font=Font.boldSystemFont(8); dot.textColor=new Color(cur?C.green:C.pink);
  status.addSpacer(5);
  const st=status.addText(cur?"ЗАНЯТИЕ ИДЁТ":"БЛИЖАЙШАЯ ПАРА"); st.font=Font.boldSystemFont(9); st.textColor=new Color(cur?C.green:C.pink);
  w.addSpacer(3);
  txt(w,short(main.subject||"Занятие",58),16,C.white,true);
  w.addSpacer(5);
  const meta=w.addStack(); meta.layoutHorizontally(); meta.centerAlignContent();
  const tm=meta.addText("◷  "+time(main)); tm.font=Font.semiboldSystemFont(11); tm.textColor=new Color(C.white);
  meta.addSpacer(12);
  const rm=meta.addText("⌖  "+(main.room||"Ауд. —")); rm.font=Font.mediumSystemFont(10); rm.textColor=new Color(C.muted);
  if(teacher(main)){w.addSpacer(4);txt(w,short("Преподаватель  ·  "+teacher(main),58),9,C.muted);}
  w.addSpacer(5);
  const line=w.addStack(); line.layoutHorizontally(); line.centerAlignContent();
  const remain=line.addText(cur?("До конца · "+(main.end||"—")):("До пары · "+(left(main)||"—")));
  remain.font=Font.boldSystemFont(10); remain.textColor=new Color(cur?C.green:C.pink);
  const upcoming=cur?ls:ls.slice(1);
  if(upcoming.length){
    w.addSpacer(7);
    const label=w.addText("ДАЛЕЕ ПО РАСПИСАНИЮ"); label.font=Font.boldSystemFont(8); label.textColor=new Color(C.pink);
    for(const x of upcoming.slice(0,2)){
      const row=w.addStack(); row.layoutHorizontally(); row.centerAlignContent();
      const when=row.addText(time(x)); when.font=Font.semiboldSystemFont(9); when.textColor=new Color(C.blue);
      row.addSpacer(7);
      const what=row.addText(short(x.subject||"Занятие",48)); what.font=Font.mediumSystemFont(9); what.textColor=new Color(C.white);
    }
  }
  const week=d.week||{};
  w.addSpacer();
  const foot=w.addStack(); foot.layoutHorizontally(); foot.centerAlignContent();
  const stat=foot.addText("НЕДЕЛЯ  ·  "+(week.lesson_count??"—")+" пар"); stat.font=Font.mediumSystemFont(8); stat.textColor=new Color(C.muted);
  foot.addSpacer();
  const free=foot.addText((week.free_days??"—")+" свободных дней"); free.font=Font.mediumSystemFont(8); free.textColor=new Color(C.muted);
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

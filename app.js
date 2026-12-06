import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const cfg = window.CULE_CONFIG || {};
const supabase = createClient(cfg.SUPABASE_URL || "", cfg.SUPABASE_PUBLISHABLE_KEY || "", {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
const $ = (id) => document.getElementById(id);
const state = { user:null, profile:null, conversation:null, model:"cule-1.1", mode:"", think:false, web:false, connected:localStorage.getItem("cule-connected")==="true", busy:false, conversations:[] };
const CULE_KEY = "cule-ai";
const sevenDaysAgo = () => new Date(Date.now()-7*24*60*60*1000).toISOString();

function toast(message){ const el=$("toast"); el.textContent=message; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2600); }
function setAuthMessage(message){ $("authMessage").textContent=message || ""; }
function showGate(){ $("authGate").classList.remove("hidden"); $("app").classList.add("hidden"); $("consentGate").classList.add("hidden"); }
function showApp(){ $("authGate").classList.add("hidden"); $("consentGate").classList.add("hidden"); $("app").classList.remove("hidden"); }
function safeText(value){return String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function updateModeUI(){
  const learn=state.mode==="learn";
  $("topMode").textContent=learn?"Learn Mode":"Private Mode";
  $("learnNotice").classList.toggle("hidden",!learn);
  document.querySelectorAll('input[name="privacyMode"]').forEach(r=>r.checked=r.value===state.mode);
}
function updateModelUI(){
  $("selectedModel").textContent=state.model==="cule-gen-alpha"?"Cule Gen Alpha":"Cule 1.1";
  document.querySelectorAll(".model-option").forEach(b=>b.classList.toggle("selected",b.dataset.model===state.model));
  $("thinkingModel").textContent=state.model==="cule-gen-alpha"?"Cule Gen Alpha":"Cule 1.1";
}
function updateConnectionUI(){
  $("connectMetxon").checked=state.connected;
  $("connectionStatus").textContent=state.connected?"Connected for relevant, user-requested lookups":"Not connected";
  $("connectionStatus").classList.toggle("connected",state.connected);
}
function username(){return state.profile?.username || state.profile?.display_name || state.user?.email?.split("@")[0] || "Metxon user";}
function updateUserUI(){
  const name=username();
  $("sideUsername").textContent=name; $("topUsername").textContent=name; $("avatarInitial").textContent=name.slice(0,1).toUpperCase();
}
async function loadPrivacyPreference(){
  try{
    const {data,error}=await supabase.from("cule_user_preferences").select("privacy_mode").eq("owner_id",state.user.id).maybeSingle();
    if(error){console.warn("Privacy preference lookup:",error.message);state.mode="";return;}
    state.mode=data?.privacy_mode || "";
    if(state.mode)localStorage.setItem("cule-mode",state.mode);
  }catch(e){console.warn("Privacy preference lookup:",e);state.mode="";}
}
async function loadProfile(){
  const {data,error}=await supabase.from("profiles").select("username,display_name").eq("id",state.user.id).maybeSingle();
  if(error) console.warn("Profile lookup:",error.message);
  state.profile=data || null; updateUserUI();
}
async function purgeExpiredChats(){
  const {data,error}=await supabase.from("mettin_ai_conversations").select("id").eq("owner_id",state.user.id).eq("assistant_key",CULE_KEY).lt("created_at",sevenDaysAgo());
  if(error){console.warn("History expiry check:",error.message);return;}
  if(data?.length){const ids=data.map(x=>x.id); await supabase.from("mettin_ai_messages").delete().in("conversation_id",ids); await supabase.from("mettin_ai_conversations").delete().in("id",ids);}
}
async function loadHistory(){
  const {data,error}=await supabase.from("mettin_ai_conversations").select("id,title,created_at,updated_at").eq("owner_id",state.user.id).eq("assistant_key",CULE_KEY).gte("created_at",sevenDaysAgo()).order("updated_at",{ascending:false}).limit(60);
  if(error){console.warn("Chat history:",error.message);return;}
  state.conversations=data||[]; renderHistory();
}
function renderHistory(){
  const host=$("chatHistory");
  if(!state.conversations.length){host.innerHTML='<div class="history-empty">Your recent chats appear here.</div>';return;}
  host.innerHTML=state.conversations.map(c=>'<button class="history-item '+(state.conversation?.id===c.id?'active':'')+'" data-id="'+c.id+'"><span class="history-dot"></span><span>'+safeText(c.title||"New chat")+'</span></button>').join("");
  host.querySelectorAll("[data-id]").forEach(b=>b.addEventListener("click",()=>openConversation(b.dataset.id)));
}
async function createConversation(title){
  const {data,error}=await supabase.from("mettin_ai_conversations").insert({owner_id:state.user.id,assistant_key:CULE_KEY,title:(title||"New chat").slice(0,80)}).select("id,title,created_at,updated_at").single();
  if(error) throw error;
  state.conversation=data; state.conversations.unshift(data); renderHistory(); $("messages").innerHTML=""; $("welcome").classList.remove("hidden"); return data;
}
async function openConversation(id){
  const c=state.conversations.find(x=>x.id===id); if(!c)return;
  state.conversation=c; $("welcome").classList.add("hidden");
  const {data,error}=await supabase.from("mettin_ai_messages").select("id,role,content,created_at").eq("conversation_id",id).eq("owner_id",state.user.id).order("created_at",{ascending:true});
  if(error){toast("Could not load this conversation.");return;}
  $("messages").innerHTML=""; (data||[]).forEach(renderMessage); renderHistory();
}
function renderMessage(m){
  const host=$("messages"), item=document.createElement("div");
  item.className="message "+(m.role==="user"?"user":"assistant");
  if(m.role==="user") item.innerHTML='<div class="message-body"></div>';
  else item.innerHTML='<div class="message-avatar">C</div><div><div class="message-meta">'+safeText(m.model||"Cule AI")+'</div><div class="message-body"></div></div>';
  item.querySelector(".message-body").textContent=m.content;
  if(m.role!=="user" && Array.isArray(m.sources) && m.sources.length){
    const list=document.createElement("div"); list.className="message-sources";
    const label=document.createElement("div"); label.className="message-meta"; label.textContent="Sources"; list.appendChild(label);
    m.sources.forEach(source=>{
      if(!source?.url) return;
      try{
        const url=new URL(source.url);
        if(url.protocol!=="https:" && url.protocol!=="http:") return;
        const link=document.createElement("a"); link.href=url.href; link.target="_blank"; link.rel="noopener noreferrer";
        link.textContent=source.title || url.hostname; list.appendChild(link);
      }catch(_){}
    });
    if(list.querySelector("a")) item.querySelector(".message-body").after(list);
  }
  host.appendChild(item); host.scrollTop=host.scrollHeight;
}
async function saveMessage(role,content){
  const {error}=await supabase.from("mettin_ai_messages").insert({conversation_id:state.conversation.id,owner_id:state.user.id,role,content});
  if(error) console.warn("Could not save message:",error.message);
}
async function getMetxonContext(query){
  if(!state.connected)return {};
  const q=query.toLowerCase();
  const jobs=[];
  const add=(key,table,columns,limit=12)=>jobs.push((async()=>{
    try{
      const {data,error}=await supabase.from(table).select(columns).limit(limit);
      if(!error && data?.length) return [key,data];
      if(error) console.warn("Metxon connector",table,error.message);
    }catch(e){console.warn("Metxon connector",table,e);}
    return [key,null];
  })());
  if(/stock|share|portfolio|holding|ticker|investment|metcount/i.test(q)){
    add("portfolio_holdings","portfolio_holdings","ticker,shares,average_buy,updated_at");
    add("stock_observations","stock_observations","ticker,price,observed_at");
  }
  if(/order|purchase|cart|delivery|shipment|metcart/i.test(q)){
    add("metcart_orders","metcart_orders","order_id,items,total,jp_total,status,created_at,expected_delivery_date,delivery_status,delivery_note");
  }
  if(/mettin|project|task|workspace/i.test(q)){
    add("mettin_projects","mettin_projects","name,code,updated_at,source_language");
  }
  if(/wallet|transaction|payment|metcount|balance|spend|spent/i.test(q)){
    add("transactions","transactions","type,amount,note,created_at");
  }
  if(!jobs.length)return {metxon_context_notice:"Connect Metxon is enabled, but the question did not identify a supported Metxon data category. Ask specifically about stocks, transactions, orders, or Mettin projects."};
  const result={};
  for(const [key,data] of await Promise.all(jobs)) if(data) result[key]=data;
  return {metxon_context:result,metxon_context_notice:"Only relevant fields from rows visible under the signed-in user's Supabase row-level security policies were retrieved."};
}
async function sendMessage(text){
  const prompt=(text ?? $("prompt").value).trim();
  if(!prompt || state.busy)return;
  if(!state.user){showGate();return;}
  if(!state.conversation) await createConversation(prompt);
  $("welcome").classList.add("hidden");
  renderMessage({role:"user",content:prompt}); $("prompt").value=""; autoResize();
  await saveMessage("user",prompt);
  state.busy=true; $("sendButton").disabled=true; $("thinking").classList.remove("hidden"); $("thinkingModel").textContent=state.model==="cule-gen-alpha"?"Cule Gen Alpha":"Cule 1.1";
  try{
    if(!cfg.CULE_API_URL){
      throw new Error("Cule's inference service has not been deployed yet. The web app and Metxon sign-in are connected, but the model server URL still needs to be configured.");
    }
    const context=await getMetxonContext(prompt);
    const {data:{session}}=await supabase.auth.getSession();
    const response=await fetch(cfg.CULE_API_URL.replace(/\/$/,"")+"/chat",{
      method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token},
      body:JSON.stringify({message:prompt,model:state.model,mode:state.mode,think:state.think,web_search:state.web,student_observer:state.mode==="learn"&&state.model==="cule-1.1",training_consent:state.mode==="learn",...context})
    });
    if(!response.ok)throw new Error("Cule service returned "+response.status);
    const payload=await response.json();
    if(!payload.answer)throw new Error("Cule returned an empty answer.");
    renderMessage({role:"assistant",content:payload.answer,model:payload.model||state.model,sources:payload.sources||[]}); await saveMessage("assistant",payload.answer);
  }catch(error){
    const msg=error.message||"Something went wrong.";
    renderMessage({role:"assistant",content:msg,model:"Cule status"});
    toast(msg.length>90?"Cule service is not ready.":msg);
  }finally{
    $("thinking").classList.add("hidden"); state.busy=false; $("sendButton").disabled=false;
    if(state.conversation){await supabase.from("mettin_ai_conversations").update({updated_at:new Date().toISOString()}).eq("id",state.conversation.id); await loadHistory();}
  }
}
async function startNewChat(){state.conversation=null;$("messages").innerHTML="";$("welcome").classList.remove("hidden");renderHistory();$("prompt").focus();}
async function finishLogin(user){
  state.user=user; await loadProfile(); await loadPrivacyPreference(); await purgeExpiredChats(); await loadHistory(); showApp();
  if(!state.mode){$("consentGate").classList.remove("hidden");$("app").classList.add("hidden");return;}
  updateModeUI(); updateConnectionUI(); updateModelUI();
}
async function signIn(email,password){
  setAuthMessage("Signing in...");
  const {data,error}=await supabase.auth.signInWithPassword({email,password});
  if(error){setAuthMessage(error.message);return;}
  await finishLogin(data.user);
}
$("signInForm").addEventListener("submit",async e=>{e.preventDefault();await signIn($("email").value.trim(),$("password").value);});
$("acceptLearn").addEventListener("click",async()=>{await setMode("learn");updateModeUI();showApp();});
$("choosePrivate").addEventListener("click",async()=>{await setMode("private");updateModeUI();showApp();});
$("sendButton").addEventListener("click",()=>sendMessage());
$("prompt").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage();}});
function autoResize(){const el=$("prompt");el.style.height="auto";el.style.height=Math.min(el.scrollHeight,160)+"px";}
$("prompt").addEventListener("input",autoResize);
$("newChat").addEventListener("click",startNewChat); $("newChatWide").addEventListener("click",startNewChat);
$("modelPicker").addEventListener("click",()=>$("modelMenu").classList.toggle("hidden"));
document.querySelectorAll(".model-option").forEach(b=>b.addEventListener("click",()=>{state.model=b.dataset.model;updateModelUI();$("modelMenu").classList.add("hidden");}));
$("thinkToggle").addEventListener("click",()=>{state.think=!state.think;$("thinkToggle").setAttribute("aria-pressed",String(state.think));});
$("webToggle").addEventListener("click",()=>{state.web=!state.web;$("webToggle").setAttribute("aria-pressed",String(state.web));});
$("noticePrivate").addEventListener("click",()=>setMode("private"));
document.querySelectorAll('input[name="privacyMode"]').forEach(r=>r.addEventListener("change",()=>setMode(r.value)));
async function setMode(mode){state.mode=mode;localStorage.setItem("cule-mode",mode);updateModeUI();if(state.user){const {error}=await supabase.from("cule_user_preferences").upsert({owner_id:state.user.id,privacy_mode:mode,updated_at:new Date().toISOString()},{onConflict:"owner_id"});if(error)toast("Could not save privacy preference: "+error.message);}toast(mode==="learn"?"Learn Mode enabled.":"Private Mode enabled.");}
function openPanel(){ $("settingsPanel").classList.remove("hidden");$("panelShade").classList.remove("hidden");}
function closePanel(){ $("settingsPanel").classList.add("hidden");$("panelShade").classList.add("hidden");}
$("openSettings").addEventListener("click",openPanel);
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener("click",openPanel));
document.querySelectorAll(".close-panel").forEach(b=>b.addEventListener("click",closePanel)); $("panelShade").addEventListener("click",closePanel);
$("connectMetxon").addEventListener("change",e=>{state.connected=e.target.checked;localStorage.setItem("cule-connected",String(state.connected));updateConnectionUI();toast(state.connected?"Metxon connections enabled for relevant requests.":"Metxon connections disabled.");});
$("collapseSidebar").addEventListener("click",()=>{if(innerWidth<=760){$("sidebar").classList.toggle("mobile-open");}else $("sidebar").classList.toggle("collapsed");});
$("mobileMenu").addEventListener("click",()=>$("sidebar").classList.toggle("mobile-open"));
$("chatHistory").addEventListener("click",()=>{if(innerWidth<=760)$("sidebar").classList.remove("mobile-open");});
$("signOut").addEventListener("click",async()=>{await supabase.auth.signOut();state.user=null;showGate();});
$("panelSignOut").addEventListener("click",async()=>{closePanel();await supabase.auth.signOut();state.user=null;showGate();});
document.querySelectorAll(".suggestion").forEach(b=>b.addEventListener("click",()=>sendMessage(b.dataset.prompt)));
supabase.auth.onAuthStateChange((_event,session)=>{if(session?.user&&!state.user)finishLogin(session.user);if(!session){state.user=null;showGate();}});
const {data:{session}}=await supabase.auth.getSession();
if(session?.user) await finishLogin(session.user); else showGate();

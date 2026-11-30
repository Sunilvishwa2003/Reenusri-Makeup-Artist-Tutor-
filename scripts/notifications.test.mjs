import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { createHmac, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, URL } from "node:url";
import { runInThisContext } from "node:vm";
import process from "node:process";
import test from "node:test";
import ts from "typescript";

const root=fileURLToPath(new URL("../src/",import.meta.url));
const { Headers,Request,Response }=globalThis;
const modules=new Map();
const load=(name,from=root)=>{
  if (name==="server-only") return {};
  if (!name.startsWith("@/") && !name.startsWith(".")) return createRequire(import.meta.url)(name);
  const path=resolve(name.startsWith("@/") ? root : from,name.startsWith("@/") ? name.slice(2) : name)+".ts";
  if (modules.has(path)) return modules.get(path).exports;
  const module={exports:{}};
  modules.set(path,module);
  const source=ts.transpileModule(readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  runInThisContext("(function(exports,require,module){\n"+source+"\n})",{filename:path})(module.exports,input=>load(input,dirname(path)),module);
  return module.exports;
};

const {renderEmail,interpolate,whatsappParameters}=load("@/lib/notifications/templates");
const {resendEmail,checkResend}=load("@/lib/notifications/providers/email");
const {sendWhatsApp,checkWhatsApp}=load("@/lib/notifications/providers/whatsapp");
const {authorizeNotificationCron,verifyResendSignature,verifyMetaSignature,webhookBody}=load("@/lib/notifications/signatures");
const {resendObservations,whatsappObservations}=load("@/lib/notifications/webhooks");
const email={key:"fixture",name:"QA",address:"qa@example.invalid"};
const whatsapp={token:"fixture",version:"v25.0",accountId:"10001",phoneId:"10002"};
const json=(value,status=200)=>new Response(JSON.stringify(value),{status});

test("email templates escape values, include a plain text alternative and reject unknown or missing variables",()=>{
  const rendered=renderEmail("Hello {{customer_name}}","{{booking_reference}}\nSecond line",{
    customer_name:"<img onerror='x'>",booking_reference:"QA-010",business_name:"A & B",
  });
  assert.match(rendered.html,/&lt;img onerror=&#39;x&#39;&gt;/);
  assert.match(rendered.html,/A &amp; B/);
  assert.match(rendered.text,/QA-010\nSecond line/);
  assert.equal(renderEmail("Subject","{{appointment_date}}",{business_name:"QA"}),null);
  assert.equal(interpolate("{{constructor}}",{}),null);
  assert.equal(interpolate("{{customer_name + 2}}",{customer_name:"QA"}),null);
  assert.deepEqual(whatsappParameters(["artist_name","booking_reference"],{artist_name:" A\nB ",booking_reference:"QA-1"}),
    [{type:"text",text:"A B"},{type:"text",text:"QA-1"}]);
  assert.equal(whatsappParameters(["service_name"],{}),null);
});

test("Resend submits the HTML and text with one delivery idempotency key and records provider acceptance",async()=>{
  const message={subject:"QA",html:"<p>QA</p>",text:"QA"};
  const accepted=await resendEmail(email,"customer@example.invalid",message,"job-010",undefined,async(url,options)=>{
    assert.equal(url,"https://api.resend.com/emails");
    assert.equal(options.headers["Idempotency-Key"],"notification/job-010");
    const body=JSON.parse(options.body);
    assert.deepEqual(body.to,["customer@example.invalid"]);
    assert.equal(body.text,"QA");
    return json({id:"resend-qa"});
  });
  assert.deepEqual(accepted,{outcome:"provider_accepted",messageId:"resend-qa"});
  assert.equal((await resendEmail(email,"qa@example.invalid",message,"job-010",undefined,async()=>json({},429))).outcome,"transient");
  assert.equal((await resendEmail(email,"qa@example.invalid",message,"job-010",undefined,async()=>json({},422))).outcome,"failed");
  assert.equal((await resendEmail(email,"qa@example.invalid",message,"job-010",undefined,async()=>{throw Error("timeout");})).outcome,"unknown");
  assert.equal(await checkResend(email,async()=>json({data:[{name:"example.invalid",status:"verified"}]})),true);
  assert.equal(await checkResend(email,async()=>json({data:[{name:"example.invalid",status:"pending"}]})),false);
});

test("WhatsApp requires an approved utility template and a fresh eligibility check before POST",async()=>{
  const params=[{type:"text",text:"QA-010"}];
  const approved={data:[{name:"qa_template",language:"en",status:"APPROVED",category:"UTILITY",parameter_format:"POSITIONAL",components:[{type:"BODY",text:"Reference {{1}}"}]}]};
  let posts=0;
  const fetcher=async(url,options)=>{
    if (options.method==="GET") return json(approved);
    posts++;
    assert.match(url,/10002\/messages$/);
    const body=JSON.parse(options.body);
    assert.deepEqual(body.template.components,[{type:"body",parameters:params}]);
    assert.equal(body.biz_opaque_callback_data,"job-010");
    return json({messages:[{id:"wamid.QA"}]});
  };
  assert.equal((await sendWhatsApp(whatsapp,"12025550100","qa_template","en",params,"job-010",fetcher,async()=>false)).code,"eligibility_changed");
  assert.equal(posts,0);
  assert.deepEqual(await sendWhatsApp(whatsapp,"12025550100","qa_template","en",params,"job-010",fetcher,async()=>true),
    {outcome:"provider_accepted",messageId:"wamid.QA"});
  assert.equal(posts,1);
  assert.equal((await sendWhatsApp(whatsapp,"12025550100","qa_template","en",[],"job-010",fetcher)).code,"template_not_approved");
  assert.equal((await sendWhatsApp(whatsapp,"12025550100","qa_template","en",params,"job-010",async()=>json({data:[{...approved.data[0],category:"MARKETING"}]}))).code,"template_not_approved");
  assert.equal((await sendWhatsApp(whatsapp,"12025550100","qa_template","en",params,"job-010",async(_url,options)=>options.method==="GET" ? json(approved) : json({},503))).outcome,"unknown");
  assert.equal((await sendWhatsApp(whatsapp,"12025550100","qa_template","en",params,"job-010",async()=>{throw Error("template check timeout");})).outcome,"transient");
  assert.equal(await checkWhatsApp(whatsapp,async()=>json({data:[{id:"10002"}]})),true);
});

test("webhook signatures use exact bytes and the Resend timestamp tolerance",async()=>{
  const body=Buffer.from('{"title":"QA"}');
  const time=Date.now();
  const stamp=String(Math.floor(time/1000));
  const key=randomBytes(32);
  const signature=createHmac("sha256",key).update("msg_test."+stamp+".").update(body).digest("base64");
  const headers=new Headers({"svix-id":"msg_test","svix-timestamp":stamp,"svix-signature":"v1,"+signature});
  assert.ok(verifyResendSignature(body,headers,"whsec_"+key.toString("base64"),time));
  assert.equal(verifyResendSignature(body,headers,"whsec_"+key.toString("base64"),time+400000),false);
  assert.equal(verifyResendSignature(Buffer.concat([body,Buffer.from(" ")]),headers,"whsec_"+key.toString("base64"),time),false);
  const meta="sha256="+createHmac("sha256","qa-secret").update(body).digest("hex");
  assert.ok(verifyMetaSignature(body,meta,"qa-secret"));
  assert.equal(verifyMetaSignature(body,meta,"another-secret"),false);
  const cron=randomBytes(32).toString("hex");
  assert.ok(authorizeNotificationCron("Bearer "+cron,cron));
  assert.equal(authorizeNotificationCron("Bearer unauthorized",cron),false);
  assert.equal(await webhookBody(new Request("http://localhost",{method:"POST",body}),4),null);
});

test("provider webhook projections retain delivery states and identifiers without message content",()=>{
  const timestamp=String(Math.floor(Date.now()/1000));
  const date=new Date().toISOString();
  const result=resendObservations({type:"email.delivered",created_at:date,data:{email_id:"email_qa",to:["private@example.invalid"]}},"msg_test");
  assert.deepEqual(result,[{event_key:"msg_test",message_id:"email_qa",status:"delivered",observed_at:date}]);
  const value={object:"whatsapp_business_account",entry:[{id:"10001",changes:[{field:"messages",value:{
    metadata:{phone_number_id:"10002"},statuses:[{id:"wamid.QA",status:"read",timestamp,recipient_id:"12025550100"}],
  }}]}]};
  const meta=whatsappObservations(value,"10001","10002");
  assert.equal(meta[0].status,"delivered");
  assert.equal(meta[0].recipient_id,undefined);
  assert.deepEqual(whatsappObservations(value,"10001","10003"),[]);
  assert.deepEqual(whatsappObservations(value,"10001","10002"),meta);
});

test("dispatch gates external delivery and labels simulation with an explicitly permitted test recipient",async t=>{
  t.mock.method(globalThis,"fetch",async()=>{throw Error("Unexpected outbound request");});
  const {dispatchNotification}=load("@/lib/notifications/processor");
  const settings=["NODE_ENV","NOTIFICATIONS_MODE","NOTIFICATION_TEST_EMAIL","RESEND_API_KEY","NOTIFICATION_MOCK_RESULT",
    "DEPLOYMENT_ENV","NEXT_PUBLIC_SUPABASE_URL","SUPABASE_PROJECT_REF","PRODUCTION_SUPABASE_PROJECT_REF"];
  const previous=settings.map(name=>process.env[name]);
  t.after(()=>settings.forEach((name,index)=>previous[index]===undefined ? delete process.env[name] : (process.env[name]=previous[index])));
  const job={event:"booking_requested",channel:"email",audience:"customer",language:"en",recipient:"fixture@example.invalid",
    template:null,timezone:"Asia/Kolkata",appointment:null,batch_date:null,logo_path:null,
    values:{business_name:"QA",booking_reference:"QA-010",customer_name:"QA customer"}};
  process.env.NODE_ENV="development";
  process.env.NOTIFICATIONS_MODE="off";
  assert.equal((await dispatchNotification(job,"id",async()=>true)).code,"delivery_disabled");
  process.env.NOTIFICATIONS_MODE="mock";
  assert.equal((await dispatchNotification({...job,recipient:"invalid"},"id",async()=>true)).code,"recipient_unavailable");
  process.env.NOTIFICATION_TEST_EMAIL="other@example.invalid";
  assert.equal((await dispatchNotification(job,"id",async()=>true)).code,"test_recipient_not_allowed");
  process.env.NOTIFICATION_TEST_EMAIL="fixture@example.invalid";
  delete process.env.NOTIFICATION_MOCK_RESULT;
  assert.deepEqual(await dispatchNotification(job,"id",async()=>true),
    {provider:"mock",simulated:true,outcome:"provider_accepted",code:null,message_id:"mock-id"});
  process.env.NODE_ENV="production";
  assert.equal((await dispatchNotification(job,"id",async()=>true)).code,"delivery_disabled");
  process.env.NOTIFICATIONS_MODE="live";
  assert.equal((await dispatchNotification(job,"id",async()=>true)).code,"delivery_disabled");
  const project = "a".repeat(20);
  process.env.DEPLOYMENT_ENV="production";
  process.env.NEXT_PUBLIC_SUPABASE_URL=`https://${project}.supabase.co`;
  process.env.SUPABASE_PROJECT_REF=project;
  process.env.PRODUCTION_SUPABASE_PROJECT_REF=project;
  delete process.env.RESEND_API_KEY;
  assert.equal((await dispatchNotification(job,"id",async()=>true)).code,"provider_not_configured");
});

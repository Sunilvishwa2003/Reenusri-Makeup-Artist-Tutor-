import "server-only";
import { z } from "zod";
import type { WhatsAppConfig } from "../config";
import type { ProviderResult } from "./email";

type Parameter = { type:"text"; text:string };
const component = z.object({type:z.string(),text:z.string().optional()});
const definition = z.object({name:z.string(),language:z.string(),status:z.string(),category:z.string(),
  parameter_format:z.string().optional(),components:z.array(component)});

function graph(config: WhatsAppConfig, path: string, request: typeof fetch, body?: object) {
  return request("https://graph.facebook.com/"+config.version+"/"+path,{
    method:body ? "POST" : "GET",cache:"no-store",signal:AbortSignal.timeout(5000),
    headers:{Authorization:"Bearer "+config.token,"Content-Type":"application/json"},body:body ? JSON.stringify(body) : undefined,
  });
}

export async function checkWhatsApp(config: WhatsAppConfig, request: typeof fetch = fetch) {
  try {
    const response = await graph(config,config.accountId+"/phone_numbers?fields=id&limit=100",request);
    if (!response.ok) return false;
    const result = z.object({data:z.array(z.object({id:z.string()}))}).safeParse(await response.json());
    return result.success && result.data.data.some(item=>item.id===config.phoneId);
  } catch { return false; }
}

export async function sendWhatsApp(config: WhatsAppConfig, to: string, name: string, language: string, parameters: Parameter[], id: string,
  request: typeof fetch = fetch, beforeSend?: () => Promise<boolean>): Promise<ProviderResult> {
  let submitted=false;
  try {
    const query = new URLSearchParams({ name, fields:"name,language,status,category,parameter_format,components", limit:"100" });
    const check = await graph(config,config.accountId+"/message_templates?"+query,request);
    if (check.status === 429 || check.status >= 500) return { outcome:"transient",code:"template_check_unavailable" };
    if (!check.ok) return { outcome:"failed",code:"template_check_failed" };
    const source = z.object({data:z.array(definition)}).safeParse(await check.json());
    const approved = source.success ? source.data.data.find(item=>item.name===name && item.language===language
      && item.category==="UTILITY" && item.status==="APPROVED" && item.parameter_format!=="NAMED") : undefined;
    const body = approved?.components.find(item=>item.type==="BODY")?.text;
    const slots = new Set([...body?.matchAll(/\{\{(\d+)\}\}/g) ?? []].map(match=>Number(match[1])));
    if (!approved || !body || approved.components.some(item=>!["BODY","FOOTER"].includes(item.type))
      || slots.size!==parameters.length || !parameters.every((_,i)=>slots.has(i+1))) return {outcome:"skipped",code:"template_not_approved"};
    if (beforeSend && !(await beforeSend())) return {outcome:"skipped",code:"eligibility_changed"};
    submitted=true;
    const response = await graph(config,config.phoneId+"/messages",request,{
      messaging_product:"whatsapp",recipient_type:"individual",to,type:"template",biz_opaque_callback_data:id,
      template:{ name, language:{code:language}, components:parameters.length ? [{type:"body",parameters}] : [] },
    });
    if (response.status===429) return {outcome:"transient",code:"provider_temporarily_unavailable"};
    if (response.status>=500) return {outcome:"unknown",code:"ambiguous_provider_response"};
    if (!response.ok) return {outcome:"failed",code:"provider_rejected"};
    const parsed=z.object({messages:z.array(z.object({id:z.string().min(1).max(200)})).min(1)}).safeParse(await response.json());
    return parsed.success ? {outcome:"provider_accepted",messageId:parsed.data.messages[0].id} : {outcome:"unknown",code:"invalid_provider_response"};
  } catch {
    return submitted ? {outcome:"unknown",code:"ambiguous_provider_response"} : {outcome:"transient",code:"template_check_unavailable"};
  }
}

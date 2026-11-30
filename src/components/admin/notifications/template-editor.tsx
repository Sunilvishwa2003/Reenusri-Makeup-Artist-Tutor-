"use client";

import { startTransition,useActionState,useState } from "react";
import { Button } from "@/components/ui/button";
import { Input,Textarea } from "@/components/ui/form-field";
import { saveNotificationTemplate } from "@/lib/notifications/settings-actions";
import { interpolate,renderEmail,templateVariables,whatsappParameters } from "@/lib/notifications/templates";
import type { NotificationTemplate } from "@/types/notification";

const sample={
  customer_name:"Sample customer",booking_reference:"SAMPLE-010",service_name:"Sample service",artist_name:"Sample artist",
  appointment_date:"14 December",appointment_time:"10:30",venue:"Sample venue",course_name:"Sample course",batch_start_date:"15 December",
  business_name:"Reenusri Makeup Artist & Tutor",business_phone:"Sample business phone",business_email:"contact@example.invalid",
};
type EditorTemplate=Omit<NotificationTemplate,"id"|"created_at"|"updated_at"> & {updated_at:string|null};

export function TemplateEditor({ template }: Readonly<{template:EditorTemplate}>) {
  const [subject,setSubject]=useState(template.subject ?? "");
  const [body,setBody]=useState(template.body);
  const [mapping,setMapping]=useState(template.provider_variables.join(", "));
  const [result,submit,pending]=useActionState(saveNotificationTemplate.bind(null,template.updated_at),{});
  const email=template.channel==="email";
  const preview=interpolate(body,sample);
  const branded=email ? renderEmail(subject,body,sample) : null;
  const mapped=whatsappParameters(mapping.trim() ? mapping.trim().split(/[,\s]+/) : [],sample);
  return <form action={submit} className="grid gap-4" onSubmit={event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget,(event.nativeEvent as SubmitEvent).submitter);
    if (!pending) startTransition(()=>submit(data));
  }}>
    {(["event_type","audience","channel","language"] as const).map(key=><input key={key} name={key} type="hidden" value={template[key]} />)}
    <Input defaultValue={template.name} label="Template name" maxLength={120} name="name" required />
    {email && <Input label="Email subject" maxLength={180} name="subject" onChange={event=>setSubject(event.target.value)} required value={subject} />}
    <Textarea label="Message body" maxLength={4000} name="body" onChange={event=>setBody(event.target.value)} required rows={6} value={body} />
    {!email && <>
      <Input defaultValue={template.provider_template ?? ""} label="Approved Meta template name" maxLength={100} name="provider_template" />
      <Input description="Enter variables in the same order as the approved numbered BODY placeholders." label="Provider variable order"
        maxLength={600} name="provider_variables" onChange={event=>setMapping(event.target.value)} value={mapping} />
    </>}
    <label className="flex min-h-11 items-center gap-3 text-sm"><input className="size-4 accent-action" defaultChecked={template.enabled} name="enabled" type="checkbox" />Enable this template</label>
    <p className="text-xs text-muted [overflow-wrap:anywhere]">Allowed variables {templateVariables.map(key=>"{{"+key+"}}").join(", ")}</p>
    <div className="rounded-lg border border-line bg-background p-3">
      <h3 className="mb-2 font-semibold">Preview with sample data</h3>
      {branded ? <iframe className="h-80 w-full rounded-lg border border-line bg-surface" sandbox="" srcDoc={branded.html} title="Email template preview" />
        : !email && preview && mapped ? <>
          <p className="whitespace-pre-line [overflow-wrap:anywhere]">{preview}</p>
          {mapped.length>0 && <ol className="mt-2 list-decimal ps-5 text-sm">{mapped.map((entry,index)=><li key={index}>{entry.text}</li>)}</ol>}
        </> : <p className="text-sm text-muted">Complete the subject or message and check the template variables to preview.</p>}
    </div>
    {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
    {result.message && <p className="text-sm" role="status">{result.message}</p>}
    <div className="flex flex-wrap gap-2">
      <Button disabled={pending} type="submit">Save template</Button>
      <Button disabled={pending || !template.updated_at} formNoValidate name="restore" type="submit" value="yes" variant="outline">Restore default</Button>
    </div>
  </form>;
}

export function readCommunicationPreferences(form: FormData) {
  return {
    email:form.get("updates_email")==="on",
    whatsapp:form.get("updates_whatsapp")==="on",
    reminders:form.get("updates_reminders")==="on",
  };
}

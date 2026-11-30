# Meta WhatsApp Business setup

1. Use the client’s WhatsApp Business Account, Business phone number and Meta application. Choose a supported Graph API version configured for that application. [Meta WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/)
2. Configure the server-only values in the deployment secret manager.

| Setting | Purpose |
| --- | --- |
| WHATSAPP_ACCESS_TOKEN | App credentials with messaging and template read permissions |
| WHATSAPP_PHONE_NUMBER_ID | Business sending phone identifier |
| WHATSAPP_BUSINESS_ACCOUNT_ID | Business account identifier |
| WHATSAPP_API_VERSION | Supported Graph version for the app |
| WHATSAPP_WEBHOOK_VERIFY_TOKEN | Shared secret for Meta’s verification challenge |
| WHATSAPP_APP_SECRET | Meta application secret used to verify callbacks |

3. In Meta, approve Utility templates for the transactional events and languages to be enabled. This implementation accepts numbered BODY placeholders and an optional footer. Enter the approved template name and the corresponding notification variables in order. Before sending, the adapter checks approval, category, template language and placeholder count. [Meta template definitions](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-hsm/) · [Template listing permissions](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/)
4. Register the app’s HTTPS /api/webhooks/whatsapp endpoint. Use the configured verify token and subscribe the business account to message status callbacks. The app verifies signed POSTs and matches the configured account and phone identifiers. [Meta webhook setup](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/webhooks-for-whatsapp/)
5. Use **Verify WhatsApp** to check the sending number belongs to the configured account. Enable WhatsApp after the approved templates and recipient opt-in wording are ready. Test through an explicitly approved international-format recipient in an isolated environment.

WhatsApp delivery requires opt-in and a number entered with + and its country code. The public manual WhatsApp links remain available through the existing approved business number. The local preview shows the sample mapping, while the provider renders the approved template.

Use approved Meta account credentials and separate staged test resources. Check the official rate card for the recipient country and template category. Keep automated delivery disabled until approval, provider verification and an authorized delivery test. Plan provider callback access separately from the protected staging site and retain signature verification on every public webhook.

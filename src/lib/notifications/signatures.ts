import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export function secureEqual(first: string, second: string) {
  const left = Buffer.from(first);
  const right = Buffer.from(second);
  return left.length === right.length && timingSafeEqual(left,right);
}

export function authorizeNotificationCron(header: string | null, secret: string) {
  return secret.length>=32 && header!==null && secureEqual(header,"Bearer "+secret);
}

export function verifyResendSignature(raw: Uint8Array, headers: Headers, secret: string, now = Date.now()) {
  const id=headers.get("svix-id");
  const timestamp=headers.get("svix-timestamp");
  const signatures=headers.get("svix-signature");
  if (!id || !/^[A-Za-z0-9_-]{1,128}$/.test(id) || !timestamp || !/^\d{9,12}$/.test(timestamp)
    || Math.abs(now/1000-Number(timestamp))>300 || !signatures || signatures.length>1024 || !/^whsec_[A-Za-z0-9+/=]+$/.test(secret)) return false;
  const key=Buffer.from(secret.slice(6),"base64");
  if (key.length<16) return false;
  const digest=createHmac("sha256",key).update(id+"."+timestamp+".").update(raw).digest("base64");
  return signatures.split(/\s+/).some(signature=>signature.startsWith("v1,") && secureEqual(signature.slice(3),digest));
}

export function verifyMetaSignature(raw: Uint8Array, value: string | null, secret: string) {
  return Boolean(secret && value && /^sha256=[a-f0-9]{64}$/.test(value)
    && secureEqual(value,"sha256="+createHmac("sha256",secret).update(raw).digest("hex")));
}

export async function webhookBody(request: Request, limit = 262144) {
  const length = Number(request.headers.get("content-length"));
  if (length>limit || !request.body) return null;
  const reader=request.body.getReader();
  const chunks: Uint8Array[]=[];
  let size=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if (done) break;
      size+=value.byteLength;
      if (size>limit) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    return Buffer.concat(chunks,size);
  } catch { return null; }
  finally { reader.releaseLock(); }
}

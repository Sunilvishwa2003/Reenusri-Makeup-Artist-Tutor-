import { MessageCircle } from "lucide-react";

export function getWhatsAppHref() {
  const number = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim().replace(/^\+/, "");
  return number && /^[1-9]\d{7,14}$/.test(number) ? `https://wa.me/${number}` : undefined;
}

export function WhatsAppContact({ href }: Readonly<{ href: string }>) {
  return (
    <a
      aria-label="Contact Reenusri on WhatsApp (opens in a new tab)"
      className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 grid size-13 place-items-center rounded-full bg-whatsapp text-white shadow-soft hover:bg-whatsapp-hover motion-safe:transition-colors"
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      <MessageCircle aria-hidden="true" size={24} />
    </a>
  );
}

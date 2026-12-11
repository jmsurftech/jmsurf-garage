// JMSURF floating WhatsApp button (owner 12-11): official glyph, "Chat with us" slides out on hover/focus.
import { track } from "@/lib/tracking";
import { WA_GLYPH_PATH, waFloatHref } from "@/lib/waFloat";

export default function WhatsAppFloat({ text, number }: { text: string; number?: string }) {
  return (
    <a className="jm-wa" href={waFloatHref(text, number)} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"
      onClick={() => track("Contact", { method: "whatsapp" })}>
      <span className="jm-wa__btn"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={WA_GLYPH_PATH} /></svg></span>
      <span className="jm-wa__label">Chat with us</span>
    </a>
  );
}

import { env } from "../config/env.js";
import logger from "../config/logger.js";
import { emailService } from "./email.service.js";
import type { QuotationStatus } from "../utils/quotation-workflow.js";

export type BuyerLanguage = "en" | "es" | "nl" | "de" | "ar";

const esc = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? values[key]! : match));

/** Buyer-facing copy. Placeholders are filled with escaped values. */
export const BUYER_COPY = {
  en: {
    hello: "Hello {name},",
    view: "View your quotation",
    offerNote: "You can accept this offer, make a counter-offer or send us a message from your account: {link}",
    acceptedSubject: "Quotation {number}: thank you for accepting",
    acceptedBody: "Thank you for accepting our offer for quotation {number}. We will send you the proforma invoice with the payment details.",
    proofSubject: "Quotation {number}: design proof ready",
    proofBody: "A design proof for {line} is ready. Please approve it or tell us what to change.",
    sampleQuotedSubject: "Quotation {number}: your sample request",
    sampleQuotedBody: "Sample charge: {charge}. Courier: {courier}. Please confirm the request in your account so we can send the samples.",
    sampleFreeBody: "We will send these samples free of charge. Please confirm the request in your account.",
    sampleSentSubject: "Quotation {number}: samples on their way",
    sampleSentBody: "Your samples have been sent. Carrier: {carrier}. Tracking number: {tracking}.",
    messageSubject: "Quotation {number}: new message",
    messageBody: "{author} sent you a message about quotation {number}.",
    statusSubject: "Quotation {number}: {status}",
    statusBody: "The status of your quotation {number} is now: {status}.",
    status: {
      draft: "Draft",
      new: "Received",
      "in-review": "In review",
      quoted: "Quoted",
      negotiating: "In negotiation",
      accepted: "Accepted",
      sample: "Samples",
      order: "Order confirmed",
      declined: "Declined",
      expired: "Expired",
    } satisfies Record<QuotationStatus, string>,
    free: "free",
  },
  es: {
    hello: "Hola {name}:",
    view: "Ver su cotización",
    offerNote: "Puede aceptar esta oferta, hacer una contraoferta o enviarnos un mensaje desde su cuenta: {link}",
    acceptedSubject: "Cotización {number}: gracias por su aceptación",
    acceptedBody: "Gracias por aceptar nuestra oferta para la cotización {number}. Le enviaremos la factura proforma con los datos de pago.",
    proofSubject: "Cotización {number}: prueba de diseño lista",
    proofBody: "Hay una prueba de diseño lista para {line}. Apruébela o indíquenos qué cambiar.",
    sampleQuotedSubject: "Cotización {number}: su solicitud de muestras",
    sampleQuotedBody: "Coste de las muestras: {charge}. Mensajería: {courier}. Confirme la solicitud en su cuenta para que podamos enviarlas.",
    sampleFreeBody: "Le enviaremos estas muestras sin coste. Confirme la solicitud en su cuenta.",
    sampleSentSubject: "Cotización {number}: muestras en camino",
    sampleSentBody: "Hemos enviado sus muestras. Transportista: {carrier}. Número de seguimiento: {tracking}.",
    messageSubject: "Cotización {number}: nuevo mensaje",
    messageBody: "{author} le ha enviado un mensaje sobre la cotización {number}.",
    statusSubject: "Cotización {number}: {status}",
    statusBody: "El estado de su cotización {number} es ahora: {status}.",
    status: {
      draft: "Borrador",
      new: "Recibida",
      "in-review": "En revisión",
      quoted: "Cotizada",
      negotiating: "En negociación",
      accepted: "Aceptada",
      sample: "Muestras",
      order: "Pedido confirmado",
      declined: "Rechazada",
      expired: "Caducada",
    } satisfies Record<QuotationStatus, string>,
    free: "gratis",
  },
  nl: {
    hello: "Beste {name},",
    view: "Bekijk uw offerte",
    offerNote: "U kunt dit aanbod accepteren, een tegenbod doen of ons een bericht sturen via uw account: {link}",
    acceptedSubject: "Offerte {number}: bedankt voor uw akkoord",
    acceptedBody: "Bedankt dat u ons aanbod voor offerte {number} heeft geaccepteerd. We sturen u de proforma-factuur met de betaalgegevens.",
    proofSubject: "Offerte {number}: ontwerpproef klaar",
    proofBody: "Er staat een ontwerpproef klaar voor {line}. Keur deze goed of laat ons weten wat er moet veranderen.",
    sampleQuotedSubject: "Offerte {number}: uw monsteraanvraag",
    sampleQuotedBody: "Kosten monsters: {charge}. Koerier: {courier}. Bevestig de aanvraag in uw account, dan versturen wij de monsters.",
    sampleFreeBody: "We sturen deze monsters kosteloos. Bevestig de aanvraag in uw account.",
    sampleSentSubject: "Offerte {number}: monsters onderweg",
    sampleSentBody: "Uw monsters zijn verzonden. Vervoerder: {carrier}. Trackingnummer: {tracking}.",
    messageSubject: "Offerte {number}: nieuw bericht",
    messageBody: "{author} heeft u een bericht gestuurd over offerte {number}.",
    statusSubject: "Offerte {number}: {status}",
    statusBody: "De status van uw offerte {number} is nu: {status}.",
    status: {
      draft: "Concept",
      new: "Ontvangen",
      "in-review": "In behandeling",
      quoted: "Geoffreerd",
      negotiating: "In onderhandeling",
      accepted: "Geaccepteerd",
      sample: "Monsters",
      order: "Order bevestigd",
      declined: "Afgewezen",
      expired: "Verlopen",
    } satisfies Record<QuotationStatus, string>,
    free: "kosteloos",
  },
  de: {
    hello: "Guten Tag {name},",
    view: "Ihr Angebot ansehen",
    offerNote: "Sie können dieses Angebot annehmen, ein Gegenangebot machen oder uns in Ihrem Konto eine Nachricht senden: {link}",
    acceptedSubject: "Angebot {number}: vielen Dank für Ihre Zusage",
    acceptedBody: "Vielen Dank, dass Sie unser Angebot {number} angenommen haben. Wir senden Ihnen die Proforma-Rechnung mit den Zahlungsdaten.",
    proofSubject: "Angebot {number}: Designabzug bereit",
    proofBody: "Für {line} liegt ein Designabzug bereit. Bitte geben Sie ihn frei oder teilen Sie uns Änderungswünsche mit.",
    sampleQuotedSubject: "Angebot {number}: Ihre Musteranfrage",
    sampleQuotedBody: "Musterkosten: {charge}. Kurier: {courier}. Bitte bestätigen Sie die Anfrage in Ihrem Konto, damit wir die Muster versenden können.",
    sampleFreeBody: "Wir senden Ihnen diese Muster kostenlos. Bitte bestätigen Sie die Anfrage in Ihrem Konto.",
    sampleSentSubject: "Angebot {number}: Muster unterwegs",
    sampleSentBody: "Ihre Muster wurden versandt. Versanddienst: {carrier}. Sendungsnummer: {tracking}.",
    messageSubject: "Angebot {number}: neue Nachricht",
    messageBody: "{author} hat Ihnen eine Nachricht zu Angebot {number} gesendet.",
    statusSubject: "Angebot {number}: {status}",
    statusBody: "Der Status Ihres Angebots {number} lautet jetzt: {status}.",
    status: {
      draft: "Entwurf",
      new: "Eingegangen",
      "in-review": "In Prüfung",
      quoted: "Angeboten",
      negotiating: "In Verhandlung",
      accepted: "Angenommen",
      sample: "Muster",
      order: "Auftrag bestätigt",
      declined: "Abgelehnt",
      expired: "Abgelaufen",
    } satisfies Record<QuotationStatus, string>,
    free: "kostenlos",
  },
  ar: {
    hello: "مرحباً {name}،",
    view: "عرض عرض السعر",
    offerNote: "يمكنك قبول هذا العرض أو تقديم عرض مضاد أو مراسلتنا من حسابك: {link}",
    acceptedSubject: "عرض السعر {number}: شكراً لقبولك",
    acceptedBody: "شكراً لقبولك عرضنا لعرض السعر {number}. سنرسل إليك الفاتورة المبدئية مع تفاصيل الدفع.",
    proofSubject: "عرض السعر {number}: نموذج التصميم جاهز",
    proofBody: "نموذج تصميم {line} جاهز. يرجى اعتماده أو إخبارنا بما يجب تغييره.",
    sampleQuotedSubject: "عرض السعر {number}: طلب العينات",
    sampleQuotedBody: "تكلفة العينات: {charge}. الشحن السريع: {courier}. يرجى تأكيد الطلب من حسابك لنرسل العينات.",
    sampleFreeBody: "سنرسل هذه العينات مجاناً. يرجى تأكيد الطلب من حسابك.",
    sampleSentSubject: "عرض السعر {number}: العينات في الطريق",
    sampleSentBody: "تم إرسال العينات. شركة الشحن: {carrier}. رقم التتبع: {tracking}.",
    messageSubject: "عرض السعر {number}: رسالة جديدة",
    messageBody: "أرسل إليك {author} رسالة بخصوص عرض السعر {number}.",
    statusSubject: "عرض السعر {number}: {status}",
    statusBody: "أصبحت حالة عرض السعر {number}: {status}.",
    status: {
      draft: "مسودة",
      new: "مُستلم",
      "in-review": "قيد المراجعة",
      quoted: "تم التسعير",
      negotiating: "قيد التفاوض",
      accepted: "مقبول",
      sample: "عينات",
      order: "تم تأكيد الطلب",
      declined: "مرفوض",
      expired: "منتهي الصلاحية",
    } satisfies Record<QuotationStatus, string>,
    free: "مجاناً",
  },
} as const;

type BuyerCopy = (typeof BUYER_COPY)["en"];
const copyFor = (language?: string): BuyerCopy =>
  (BUYER_COPY[(language as BuyerLanguage) ?? "en"] ?? BUYER_COPY.en) as BuyerCopy;

export interface NotifyTarget {
  _id: unknown;
  quotationNumber: string;
  language?: string;
  currency?: string;
  client: { name: string; email: string; company?: string };
}

const accountLink = (quotation: NotifyTarget) =>
  `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/account/quotations/${String(quotation._id)}`;
const adminLink = (quotation: NotifyTarget) =>
  `${(env.ADMIN_APP_URL ?? env.APP_PUBLIC_URL).replace(/\/$/, "")}/quotations?open=${String(quotation._id)}`;

function layout(language: string | undefined, paragraphs: string[], button?: { href: string; label: string }) {
  // Text runs right-to-left for Arabic; the layout itself stays as it is.
  const dir = language === "ar" ? ' dir="auto"' : "";
  const body = paragraphs.map((text) => `<p style="margin:0 0 12px;line-height:1.55;">${text}</p>`).join("");
  const action = button
    ? `<p style="margin:20px 0 0;"><a href="${esc(button.href)}" style="display:inline-block;background:#1f3d2b;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:600;">${esc(button.label)}</a></p>`
    : "";
  return `<div${dir} style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#1a1a1a;font-size:15px;">${body}${action}</div>`;
}

const money = (amount: number | null | undefined, currency: string | undefined, language: string | undefined) =>
  new Intl.NumberFormat(language === "ar" ? "ar" : language ?? "en", { style: "currency", currency: currency ?? "EUR" }).format(amount ?? 0);

/** Never let a failed email break the action that triggered it. */
async function safeSend(to: string, subject: string, html: string) {
  try {
    return await emailService.sendHtml(to, subject, html);
  } catch (error) {
    logger.error(error instanceof Error ? error.message : String(error));
    return false;
  }
}

export const quotationNotify = {
  /** The extra line added to the quotation PDF email: where to accept or counter. */
  offerNote(quotation: NotifyTarget) {
    return fill(copyFor(quotation.language).offerNote, { link: accountLink(quotation) });
  },

  async toBuyer(
    quotation: NotifyTarget,
    event:
      | { type: "accepted" }
      | { type: "proof"; line: string }
      | { type: "sample-quoted"; charge?: number | null; courier?: number | null; free?: boolean }
      | { type: "sample-sent"; carrier?: string; tracking?: string }
      | { type: "message"; author: string }
      | { type: "status"; status: QuotationStatus },
  ) {
    const copy = copyFor(quotation.language);
    const number = esc(quotation.quotationNumber);
    const hello = fill(copy.hello, { name: esc(quotation.client.name) });
    const button = { href: accountLink(quotation), label: copy.view };
    let subject = "";
    let text = "";
    switch (event.type) {
      case "accepted":
        subject = fill(copy.acceptedSubject, { number: quotation.quotationNumber });
        text = fill(copy.acceptedBody, { number });
        break;
      case "proof":
        subject = fill(copy.proofSubject, { number: quotation.quotationNumber });
        text = fill(copy.proofBody, { line: esc(event.line) });
        break;
      case "sample-quoted":
        subject = fill(copy.sampleQuotedSubject, { number: quotation.quotationNumber });
        text = event.free
          ? copy.sampleFreeBody
          : fill(copy.sampleQuotedBody, {
              charge: esc(money(event.charge, quotation.currency, quotation.language)),
              courier: event.courier ? esc(money(event.courier, quotation.currency, quotation.language)) : copy.free,
            });
        break;
      case "sample-sent":
        subject = fill(copy.sampleSentSubject, { number: quotation.quotationNumber });
        text = fill(copy.sampleSentBody, { carrier: esc(event.carrier || "—"), tracking: esc(event.tracking || "—") });
        break;
      case "message":
        subject = fill(copy.messageSubject, { number: quotation.quotationNumber });
        text = fill(copy.messageBody, { author: esc(event.author), number });
        break;
      case "status": {
        const status = copy.status[event.status] ?? event.status;
        subject = fill(copy.statusSubject, { number: quotation.quotationNumber, status });
        text = fill(copy.statusBody, { number, status: esc(status) });
        break;
      }
    }
    return safeSend(quotation.client.email, subject, layout(quotation.language, [hello, text], button));
  },

  /** Admin emails stay in English. */
  async toTeam(quotation: NotifyTarget, subjectLine: string, lines: string[]) {
    const to = await emailService.adminRecipient();
    if (!to) return false;
    const who = esc(quotation.client.company || quotation.client.name);
    return safeSend(
      to,
      `${quotation.quotationNumber}: ${subjectLine}`,
      layout("en", [`<strong>${who}</strong> · ${esc(quotation.quotationNumber)}`, ...lines.map(esc)], {
        href: adminLink(quotation),
        label: "Open in the dashboard",
      }),
    );
  },
};

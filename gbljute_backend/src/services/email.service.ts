import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";
import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import logger from "../config/logger.js";
import { ICart, ICartItem } from "../models/cart.model.js";
import { IOrder } from "../models/order.model.js";
import { IProduct } from "../models/product.model.js";
import { PreferredLanguage } from "../models/user.model.js";
import { getLocalizedField } from "../utils/language.util.js";

const templatesDirCandidates = [
  join(dirname(fileURLToPath(import.meta.url)), "../templates/emails"),
  join(process.cwd(), "src/templates/emails"),
  join(process.cwd(), "dist/templates/emails"),
];

/** Escape text for HTML email bodies. Every customer- or staff-entered value must pass through this. */
const esc = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Multi-line text: escaped, with line breaks kept. */
const escLines = (value: string) => esc(value).replace(/\r?\n/g, "<br/>");

/** Only http(s) links may become clickable in emails. */
const safeHref = (value: string) => (/^https?:\/\//i.test(value.trim()) ? esc(value.trim()) : "");

/** Buyer approval emails in the five site languages. */
const BUYER_DECISION_COPY: Record<
  string,
  {
    greeting: string;
    signOff: string;
    approved: { subject: string; body: string };
    rejected: { subject: string; body: string };
  }
> = {
  en: {
    greeting: "Hello",
    signOff: "Kind regards,",
    approved: {
      subject: "Your GBL Jute trade account is approved",
      body: "Your trade account has been approved. Sign in to see wholesale prices and build your quotation.",
    },
    rejected: {
      subject: "Your GBL Jute trade account",
      body: "Thank you for registering. We are unable to approve your trade account at this time. You can still send us a quotation request, and we will reply with prices.",
    },
  },
  es: {
    greeting: "Hola",
    signOff: "Saludos cordiales,",
    approved: {
      subject: "Su cuenta comercial de GBL Jute está aprobada",
      body: "Su cuenta comercial ha sido aprobada. Inicie sesión para ver los precios al por mayor y preparar su cotización.",
    },
    rejected: {
      subject: "Su cuenta comercial de GBL Jute",
      body: "Gracias por registrarse. Por ahora no podemos aprobar su cuenta comercial. Puede enviarnos una solicitud de cotización y le responderemos con precios.",
    },
  },
  nl: {
    greeting: "Beste",
    signOff: "Met vriendelijke groet,",
    approved: {
      subject: "Uw zakelijke account bij GBL Jute is goedgekeurd",
      body: "Uw zakelijke account is goedgekeurd. Log in om de groothandelsprijzen te zien en uw offerte samen te stellen.",
    },
    rejected: {
      subject: "Uw zakelijke account bij GBL Jute",
      body: "Bedankt voor uw registratie. We kunnen uw zakelijke account op dit moment niet goedkeuren. U kunt ons wel een offerteaanvraag sturen; we antwoorden dan met prijzen.",
    },
  },
  de: {
    greeting: "Guten Tag",
    signOff: "Mit freundlichen Grüßen",
    approved: {
      subject: "Ihr Händlerkonto bei GBL Jute ist freigeschaltet",
      body: "Ihr Händlerkonto wurde freigeschaltet. Melden Sie sich an, um die Großhandelspreise zu sehen und Ihr Angebot zusammenzustellen.",
    },
    rejected: {
      subject: "Ihr Händlerkonto bei GBL Jute",
      body: "Vielen Dank für Ihre Registrierung. Wir können Ihr Händlerkonto derzeit nicht freischalten. Sie können uns trotzdem eine Angebotsanfrage senden; wir antworten mit Preisen.",
    },
  },
  ar: {
    greeting: "مرحباً",
    signOff: "مع أطيب التحيات،",
    approved: {
      subject: "تمت الموافقة على حسابك التجاري لدى GBL Jute",
      body: "تمت الموافقة على حسابك التجاري. سجّل الدخول لعرض أسعار الجملة وإعداد طلب عرض السعر.",
    },
    rejected: {
      subject: "حسابك التجاري لدى GBL Jute",
      body: "شكراً لتسجيلك. لا يمكننا الموافقة على حسابك التجاري في الوقت الحالي. لا يزال بإمكانك إرسال طلب عرض سعر وسنرد عليك بالأسعار.",
    },
  },
};

export class EmailService {
  private transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth:
      env.SMTP_USER && env.SMTP_PASS
        ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
        : undefined,
  });

  createUnsubscribeUrl(userId: string) {
    const token = jwt.sign(
      { sub: userId, purpose: "email-unsubscribe" },
      env.JWT_SECRET,
      { expiresIn: "30d" } as SignOptions,
    );
    return `${env.APP_PUBLIC_URL}/api/v1/notifications/unsubscribe?token=${encodeURIComponent(token)}`;
  }

  async sendAbandonedCartEmail(
    to: string,
    cart: ICart,
    options: {
      reminder: 1 | 2;
      userName?: string;
      userId: string;
      language?: PreferredLanguage;
    },
  ) {
    const language = options.language ?? "en";
    const unsubscribeUrl = this.createUnsubscribeUrl(options.userId);
    const checkoutUrl = `${env.APP_PUBLIC_URL}/cart`;
    const isSecond = options.reminder === 2;
    const copy =
      language === "es"
        ? {
            subject: isSecond
              ? "Último recordatorio: tu carrito sigue esperando"
              : "Has dejado artículos en tu carrito",
            heading: isSecond
              ? "Tus artículos pueden agotarse pronto"
              : "Has dejado algo atrás",
            intro: isSecond
              ? "Este es un segundo recordatorio enviado 24 horas después de detectar tu carrito inactivo. Completa la compra si aún quieres estos artículos."
              : "Tienes artículos esperando en tu carrito. Completa el pedido cuando quieras.",
          }
        : {
            subject: isSecond
              ? "Last reminder: your cart is still waiting"
              : "You left items in your cart",
            heading: isSecond
              ? "Your items may sell out soon"
              : "You left something behind",
            intro: isSecond
              ? "This is a second reminder sent 24 hours after we first noticed your cart was idle. Complete checkout if you still want these items."
              : "You have items waiting in your cart. Complete your order whenever you are ready.",
          };

    const html = this.renderTemplate("abandoned-cart", language, {
      userName: options.userName ?? (language === "es" ? "tú" : "there"),
      heading: copy.heading,
      intro: copy.intro,
      items: this.buildCartItemRows(cart.items, language),
      checkoutUrl,
      unsubscribeUrl,
    });

    return this.send(to, copy.subject, html, {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  }

  async sendLowStockEmail(
    to: string,
    products: Array<{ name: string; sku: string; stock: number }>,
  ) {
    const rows = products
      .map(
        (item) =>
          `<tr><td style="padding:8px;border-bottom:1px solid #eee;">${esc(item.name)}</td><td style="padding:8px;border-bottom:1px solid #eee;">${esc(item.sku)}</td><td style="padding:8px;border-bottom:1px solid #eee;">${esc(item.stock)}</td></tr>`,
      )
      .join("");

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#222;">
        <h1 style="font-size:20px;">Low stock alert</h1>
        <p>The following variants have stock below 5:</p>
        <table style="width:100%;border-collapse:collapse;">
          <thead>
            <tr>
              <th style="text-align:left;padding:8px;">Product</th>
              <th style="text-align:left;padding:8px;">SKU</th>
              <th style="text-align:left;padding:8px;">Stock</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

    return this.send(to, "Low stock alert", html);
  }

  async sendOrderConfirmation(
    to: string,
    order: IOrder,
    language: PreferredLanguage = "en",
  ) {
    const orderNumber = order.orderNumber || String(order._id);
    const subject =
      language === "es"
        ? `Confirmación de pedido #${orderNumber}`
        : `Order confirmation #${orderNumber}`;

    const items = order.items
      .map(
        (item) =>
          `<li>${esc(item.name)} (${esc(item.variant.sku)}) x ${esc(item.quantity)} — ${esc(item.price)}</li>`,
      )
      .join("");

    const html = this.renderTemplate("order-confirmation", language, {
      orderNumber,
      items,
      total: String(order.total),
    });

    return this.send(to, subject, html);
  }

  async sendShippingUpdate(
    to: string,
    order: IOrder,
    language: PreferredLanguage = "en",
  ) {
    const orderNumber = order.orderNumber || String(order._id);
    const tracking = order.trackingNumber || "";
    const url = safeHref(order.trackingUrl || "");
    const subject =
      language === "es"
        ? `Actualización de envío #${orderNumber}`
        : `Shipping update #${orderNumber}`;
    const trackingBlock = tracking
      ? `<p>${language === "es" ? "Número de seguimiento" : "Tracking number"}: <strong>${esc(tracking)}</strong></p>`
      : "";
    const urlBlock = url
      ? `<p><a href="${url}">${language === "es" ? "Rastrear pedido" : "Track shipment"}</a></p>`
      : "";
    const html = `<p>${language === "es" ? "Tu pedido ha sido actualizado." : "Your order has been updated."}</p><p>Order #${esc(orderNumber)}</p>${trackingBlock}${urlBlock}`;
    return this.send(to, subject, html);
  }

  async sendCustomOrderEmail(to: string, subject: string, message: string) {
    const html = `<p>${escLines(message)}</p>`;
    return this.send(to, subject, html);
  }

  async sendWholesaleInquiry(inquiry: {
    company: string;
    contactName: string;
    email: string;
    phone?: string;
    country: string;
    vatId?: string;
    estimatedVolume?: string;
    message: string;
  }) {
    const rows = [
      ["Company", inquiry.company],
      ["Contact", inquiry.contactName],
      ["Email", inquiry.email],
      ["Phone", inquiry.phone ?? "—"],
      ["Country", inquiry.country],
      ["VAT ID", inquiry.vatId ?? "—"],
      ["Estimated volume", inquiry.estimatedVolume ?? "—"],
    ]
      .map(
        ([label, value]) =>
          `<tr><td style="padding:8px;border-bottom:1px solid #eee;width:160px;"><strong>${esc(label)}</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${esc(value)}</td></tr>`,
      )
      .join("");

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#222;">
        <h1 style="font-size:20px;">B2B wholesale inquiry</h1>
        <table style="width:100%;border-collapse:collapse;">${rows}</table>
        <p style="margin-top:16px;white-space:pre-wrap;">${esc(inquiry.message)}</p>
      </div>
    `;

    return this.send(
      env.ADMIN_EMAIL,
      `Wholesale inquiry from ${inquiry.company}`,
      html,
    );
  }

  private buildCartItemRows(items: ICartItem[], language: PreferredLanguage) {
    return items
      .map((item) => {
        const product = item.product as unknown as IProduct | undefined;
        const name =
          product && typeof product === "object" && "name" in product
            ? getLocalizedField(product, language).name
            : "Item";
        return `<tr>
          <td style="padding:12px 0;border-bottom:1px solid #eee;">${esc(name)}<br/><span style="color:#666;font-size:12px;">${esc(item.variant.sku)} · ${esc(item.variant.size)} · ${esc(item.variant.color)}</span></td>
          <td style="padding:12px 0;border-bottom:1px solid #eee;">x ${esc(item.quantity)}</td>
          <td style="padding:12px 0;border-bottom:1px solid #eee;">${esc(item.price)}</td>
        </tr>`;
      })
      .join("");
  }

  private renderTemplate(
    name: string,
    language: PreferredLanguage,
    variables: Record<string, string>,
    /** Variables that already hold HTML built (and escaped) by this service. */
    rawHtmlKeys: string[] = ["items"],
  ) {
    const fileName = `${name}.${language}.html`;
    const fallbackName = `${name}.en.html`;
    const dir = templatesDirCandidates.find((candidate) => existsSync(candidate));

    if (!dir) {
      throw new Error("Email templates directory not found");
    }

    const preferredPath = join(dir, fileName);
    const path = existsSync(preferredPath) ? preferredPath : join(dir, fallbackName);
    let html = readFileSync(path, "utf8");

    for (const [key, value] of Object.entries(variables)) {
      html = html.replaceAll(`{{${key}}}`, rawHtmlKeys.includes(key) ? value : esc(value));
    }

    return html;
  }

  /** Tells the admin that a new trade buyer is waiting for review. */
  async sendBuyerRegistrationToAdmin(buyer: {
    name: string;
    email: string;
    companyName?: string;
    country?: string;
    vatNumber?: string;
    eoriNumber?: string;
    phone?: string;
  }) {
    const rows = [
      ["Company", buyer.companyName || "—"],
      ["Contact", buyer.name],
      ["Email", buyer.email],
      ["Phone", buyer.phone || "—"],
      ["Country", buyer.country || "—"],
      ["VAT number", buyer.vatNumber || "—"],
      ["EORI number", buyer.eoriNumber || "—"],
    ]
      .map(
        ([label, value]) =>
          `<tr><td style="padding:8px;border-bottom:1px solid #eee;width:160px;"><strong>${esc(label)}</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${esc(value)}</td></tr>`,
      )
      .join("");
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#222;">
        <h1 style="font-size:20px;">New trade buyer to review</h1>
        <p>Check the company details, then approve or reject the account under Buyers → Users in the admin panel. Prices stay hidden for this buyer until you approve.</p>
        <table style="width:100%;border-collapse:collapse;">${rows}</table>
      </div>
    `;
    return this.send(env.ADMIN_EMAIL, `Trade buyer to review: ${buyer.companyName || buyer.name}`, html);
  }

  /** Tells a trade buyer whether their account was approved. */
  async sendBuyerDecision(payload: {
    to: string;
    name: string;
    status: "approved" | "rejected";
    note?: string;
    language?: PreferredLanguage;
  }) {
    const copy = BUYER_DECISION_COPY[payload.language ?? "en"] ?? BUYER_DECISION_COPY.en;
    const text = payload.status === "approved" ? copy.approved : copy.rejected;
    const note = payload.note ? `<p style="white-space:pre-wrap;">${esc(payload.note)}</p>` : "";
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#222;">
        <p>${esc(copy.greeting)} ${esc(payload.name)},</p>
        <p>${esc(text.body)}</p>
        ${note}
        <p>${esc(copy.signOff)}<br/>GBL Jute</p>
      </div>
    `;
    return this.send(payload.to, text.subject, html);
  }

  async sendQuotationRequestToAdmin(payload: {
    quotationNumber: string;
    client: { name: string; email: string; company?: string };
    total: number;
    totalCbm: number;
    itemCount: number;
  }) {
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#222;">
        <h1 style="font-size:20px;">New quotation request ${esc(payload.quotationNumber)}</h1>
        <p>${esc(payload.client.company || payload.client.name)} submitted a quotation with ${payload.itemCount} item(s).</p>
        <p>Total: ${payload.total.toFixed(2)} EUR · CBM: ${payload.totalCbm.toFixed(4)}</p>
        <p>Contact: ${esc(payload.client.name)} &lt;${esc(payload.client.email)}&gt;</p>
      </div>
    `;
    return this.send(env.ADMIN_EMAIL, `Quotation request ${payload.quotationNumber}`, html);
  }

  async sendQuotationToClient(payload: {
    to: string;
    quotationNumber: string;
    clientName: string;
    message?: string;
    pdf: Buffer;
  }) {
    const extra = payload.message
      ? `<p>${escLines(payload.message)}</p>`
      : "";
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#222;">
        <h1 style="font-size:20px;">Quotation ${esc(payload.quotationNumber)}</h1>
        <p>Hello ${esc(payload.clientName)},</p>
        <p>Please find your quotation attached as a PDF.</p>
        ${extra}
      </div>
    `;
    return this.send(
      payload.to,
      `Quotation ${payload.quotationNumber} — GBL Jute`,
      html,
      undefined,
      [
        {
          filename: `${payload.quotationNumber}.pdf`,
          content: payload.pdf,
          contentType: "application/pdf",
        },
      ],
    );
  }

  async sendQuotationStatusUpdate(payload: {
    to: string;
    quotationNumber: string;
    clientName: string;
    status: string;
  }) {
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#222;">
        <h1 style="font-size:20px;">Quotation ${esc(payload.quotationNumber)} updated</h1>
        <p>Hello ${esc(payload.clientName)},</p>
        <p>Your quotation status is now <strong>${esc(payload.status)}</strong>.</p>
      </div>
    `;
    return this.send(payload.to, `Quotation ${payload.quotationNumber} — ${payload.status}`, html);
  }

  private async send(
    to: string,
    subject: string,
    html: string,
    headers?: Record<string, string>,
    attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>,
  ) {
    try {
      await this.transporter.sendMail({
        from: env.SMTP_FROM,
        to,
        subject,
        html,
        headers,
        attachments,
      });
      return true;
    } catch (error) {
      logger.error(
        error instanceof Error ? error.stack || error.message : String(error),
      );
      return false;
    }
  }
}

export const emailService = new EmailService();

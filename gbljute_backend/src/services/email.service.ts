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
          `<tr><td style="padding:8px;border-bottom:1px solid #eee;">${item.name}</td><td style="padding:8px;border-bottom:1px solid #eee;">${item.sku}</td><td style="padding:8px;border-bottom:1px solid #eee;">${item.stock}</td></tr>`,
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
          `<li>${item.name} (${item.variant.sku}) x ${item.quantity} — ${item.price}</li>`,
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
    const url = order.trackingUrl || "";
    const subject =
      language === "es"
        ? `Actualización de envío #${orderNumber}`
        : `Shipping update #${orderNumber}`;
    const trackingBlock = tracking
      ? `<p>${language === "es" ? "Número de seguimiento" : "Tracking number"}: <strong>${tracking}</strong></p>`
      : "";
    const urlBlock = url
      ? `<p><a href="${url}">${language === "es" ? "Rastrear pedido" : "Track shipment"}</a></p>`
      : "";
    const html = `<p>${language === "es" ? "Tu pedido ha sido actualizado." : "Your order has been updated."}</p><p>Order #${orderNumber}</p>${trackingBlock}${urlBlock}`;
    return this.send(to, subject, html);
  }

  async sendCustomOrderEmail(to: string, subject: string, message: string) {
    const html = `<p>${message.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br/>")}</p>`;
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
          `<tr><td style="padding:8px;border-bottom:1px solid #eee;width:160px;"><strong>${label}</strong></td><td style="padding:8px;border-bottom:1px solid #eee;">${value}</td></tr>`,
      )
      .join("");

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#222;">
        <h1 style="font-size:20px;">B2B wholesale inquiry</h1>
        <table style="width:100%;border-collapse:collapse;">${rows}</table>
        <p style="margin-top:16px;white-space:pre-wrap;">${inquiry.message
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")}</p>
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
          <td style="padding:12px 0;border-bottom:1px solid #eee;">${name}<br/><span style="color:#666;font-size:12px;">${item.variant.sku} · ${item.variant.size} · ${item.variant.color}</span></td>
          <td style="padding:12px 0;border-bottom:1px solid #eee;">x ${item.quantity}</td>
          <td style="padding:12px 0;border-bottom:1px solid #eee;">${item.price}</td>
        </tr>`;
      })
      .join("");
  }

  private renderTemplate(
    name: string,
    language: PreferredLanguage,
    variables: Record<string, string>,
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
      html = html.replaceAll(`{{${key}}}`, value);
    }

    return html;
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
        <h1 style="font-size:20px;">New quotation request ${payload.quotationNumber}</h1>
        <p>${payload.client.company || payload.client.name} submitted a quotation with ${payload.itemCount} item(s).</p>
        <p>Total: ${payload.total.toFixed(2)} EUR · CBM: ${payload.totalCbm.toFixed(4)}</p>
        <p>Contact: ${payload.client.name} &lt;${payload.client.email}&gt;</p>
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
      ? `<p>${payload.message.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br/>")}</p>`
      : "";
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#222;">
        <h1 style="font-size:20px;">Quotation ${payload.quotationNumber}</h1>
        <p>Hello ${payload.clientName},</p>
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
        <h1 style="font-size:20px;">Quotation ${payload.quotationNumber} updated</h1>
        <p>Hello ${payload.clientName},</p>
        <p>Your quotation status is now <strong>${payload.status}</strong>.</p>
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

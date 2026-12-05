export function formatINR(amount: number | string): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  const safe = Number.isFinite(num) ? num : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getTodayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60_000);
  return local.toISOString().split("T")[0];
}

export function normalizePhoneForWhatsApp(mobile: string): string {
  const digits = mobile.replace(/\D/g, "");
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export interface WhatsAppBillItem {
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface WhatsAppBillPayload {
  shopName?: string;
  customerName: string;
  customerMobile: string;
  billDate: string;
  items: WhatsAppBillItem[];
  todaysTotal: number;
  previousBalance: number;
  finalBalance: number;
}

export function buildWhatsAppBillMessage(payload: WhatsAppBillPayload): string {
  const shop = payload.shopName || process.env.NEXT_PUBLIC_SHOP_NAME || "Chai Khata";
  const lines: string[] = [
    `*${shop} - Digital Khata Bill*`,
    `Customer: *${payload.customerName}*`,
    `Date: ${formatDate(payload.billDate)}`,
    "",
  ];

  if (payload.items.length > 0) {
    lines.push("*Items Purchased:*");
    payload.items.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. ${item.product_name} x ${item.quantity} (${formatINR(item.unit_price)}) = ${formatINR(item.line_total)}`
      );
    });
    lines.push("");
    lines.push(`Today's Total: *${formatINR(payload.todaysTotal)}*`);
  } else {
    lines.push("No new items today.");
  }

  lines.push(`Previous Balance: ${formatINR(payload.previousBalance)}`);
  lines.push(`*Final Outstanding Balance: ${formatINR(payload.finalBalance)}*`);
  lines.push("");
  lines.push("Thank you for your business!");

  return lines.join("\n");
}

export function buildWhatsAppBillUrl(payload: WhatsAppBillPayload): string {
  const phone = normalizePhoneForWhatsApp(payload.customerMobile);
  const text = encodeURIComponent(buildWhatsAppBillMessage(payload));
  return `https://wa.me/${phone}?text=${text}`;
}

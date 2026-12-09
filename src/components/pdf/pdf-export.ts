"use client";

import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { formatINR, formatMonthLabel } from "@/lib/billing-math";
import {
  buildUpiPaymentUri,
  toTenantPdfInvoiceData,
  type PdfInvoiceData,
} from "@/lib/export-utils";
import type { Invoice } from "@/types/billing";

function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildInvoiceHtml(
  data: PdfInvoiceData,
  qrDataUrl?: string | null
): string {
  const monthLabel = formatMonthLabel(data.billingMonth);
  const generatedDate = new Date(data.createdAt || Date.now()).toLocaleDateString(
    "en-IN",
    { day: "2-digit", month: "short", year: "numeric" }
  );
  const payeeDisplay = data.upiPayeeName || data.propertyName;

  // Uses explicit hex colors so html2canvas never parses Tailwind v4 oklch() tokens.
  return `
    <div style="width:794px;min-height:1123px;padding:48px;background:#ffffff;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:20px;margin-bottom:28px;">
          <div>
            <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;font-weight:600;">Utility &amp; Maintenance Invoice</div>
            <div style="font-size:26px;font-weight:700;color:#0f172a;margin-top:4px;">${escapeHtml(data.propertyName)}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:14px;font-weight:600;color:#0f172a;">Billing Month: ${escapeHtml(monthLabel)}</div>
            <div style="font-size:12px;color:#475569;margin-top:4px;">Invoice Ref: ${escapeHtml(data.id.slice(0, 24))}</div>
            <div style="font-size:12px;color:#475569;margin-top:2px;">Issued: ${escapeHtml(generatedDate)}</div>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:18px 20px;margin-bottom:28px;">
          <div>
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;font-weight:600;">Billed To</div>
            <div style="font-size:18px;font-weight:700;color:#0f172a;margin-top:4px;">${escapeHtml(data.businessName)}</div>
            <div style="font-size:13px;color:#334155;margin-top:2px;">Attn: ${escapeHtml(data.tenantName)}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;font-weight:600;">Unit Details</div>
            <div style="font-size:16px;font-weight:600;color:#0f172a;margin-top:4px;">${escapeHtml(data.type)} #${escapeHtml(data.shop)}</div>
            <div style="font-size:12px;color:#475569;margin-top:2px;">Sub-Meter Utility Bill</div>
          </div>
        </div>

        <div style="margin-bottom:24px;">
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;font-weight:600;margin-bottom:8px;">Sub-Meter Reading Summary</div>
          <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;">
            <thead>
              <tr style="background:#f1f5f9;">
                <th style="text-align:left;padding:10px 12px;font-size:12px;color:#334155;border-bottom:1px solid #e2e8f0;">Previous Reading</th>
                <th style="text-align:left;padding:10px 12px;font-size:12px;color:#334155;border-bottom:1px solid #e2e8f0;">Current Reading</th>
                <th style="text-align:right;padding:10px 12px;font-size:12px;color:#334155;border-bottom:1px solid #e2e8f0;">Units Consumed</th>
                <th style="text-align:right;padding:10px 12px;font-size:12px;color:#334155;border-bottom:1px solid #e2e8f0;">Effective Rate</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding:12px;font-size:14px;color:#0f172a;">${escapeHtml(data.prevReading)} kWh</td>
                <td style="padding:12px;font-size:14px;color:#0f172a;">${escapeHtml(data.currReading)} kWh</td>
                <td style="padding:12px;font-size:14px;font-weight:600;text-align:right;color:#0f172a;">${escapeHtml(data.unitsConsumed)} kWh</td>
                <td style="padding:12px;font-size:14px;text-align:right;color:#0f172a;">${escapeHtml(formatINR(data.perUnitRate, 2))} / kWh</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;font-weight:600;margin-bottom:8px;">Charges Breakdown</div>
          <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;">
            <thead>
              <tr style="background:#f1f5f9;">
                <th style="text-align:left;padding:10px 12px;font-size:12px;color:#334155;border-bottom:1px solid #e2e8f0;">Description</th>
                <th style="text-align:right;padding:10px 12px;font-size:12px;color:#334155;border-bottom:1px solid #e2e8f0;">Amount (INR)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding:12px;font-size:14px;border-bottom:1px solid #e2e8f0;">
                  <div style="font-weight:600;color:#0f172a;">Energy Consumption</div>
                  <div style="font-size:12px;color:#64748b;">${escapeHtml(data.unitsConsumed)} kWh &times; ${escapeHtml(formatINR(data.perUnitRate, 2))}</div>
                </td>
                <td style="padding:12px;font-size:14px;text-align:right;border-bottom:1px solid #e2e8f0;font-weight:500;">${escapeHtml(formatINR(data.unitCost, 2))}</td>
              </tr>
              <tr>
                <td style="padding:12px;font-size:14px;border-bottom:1px solid #e2e8f0;">
                  <div style="font-weight:600;color:#0f172a;">Shared Facility Electricity</div>
                  <div style="font-size:12px;color:#64748b;">Equal share of fixed demand &amp; connection charges</div>
                </td>
                <td style="padding:12px;font-size:14px;text-align:right;border-bottom:1px solid #e2e8f0;font-weight:500;">${escapeHtml(formatINR(data.fixedCost, 2))}</td>
              </tr>
              <tr>
                <td style="padding:12px;font-size:14px;border-bottom:1px solid #e2e8f0;">
                  <div style="font-weight:600;color:#0f172a;">Maintenance Fee</div>
                  <div style="font-size:12px;color:#64748b;">Monthly common area maintenance &amp; water charges</div>
                </td>
                <td style="padding:12px;font-size:14px;text-align:right;border-bottom:1px solid #e2e8f0;font-weight:500;">${escapeHtml(formatINR(data.maintenance, 2))}</td>
              </tr>
              <tr style="background:#0f172a;color:#ffffff;">
                <td style="padding:14px 12px;font-size:16px;font-weight:700;">Total Utility &amp; Maintenance Due</td>
                <td style="padding:14px 12px;font-size:18px;font-weight:700;text-align:right;">${escapeHtml(formatINR(data.totalDue))}</td>
              </tr>
            </tbody>
          </table>
        </div>
        ${
          qrDataUrl && data.upiId
            ? `
        <div style="margin-top:24px;display:flex;align-items:center;justify-content:space-between;gap:16px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:16px 20px;">
          <div>
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#475569;font-weight:700;">Scan &amp; Pay Utility Bill via UPI</div>
            <div style="font-size:15px;font-weight:700;color:#0f172a;margin-top:4px;">${escapeHtml(payeeDisplay)}</div>
            <div style="font-size:12px;color:#334155;margin-top:3px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">UPI ID: ${escapeHtml(data.upiId)}</div>
            <div style="font-size:12px;color:#0f172a;font-weight:600;margin-top:4px;">Exact Bill Amount: ${escapeHtml(formatINR(data.totalDue))}</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">Works with Google Pay, PhonePe, Paytm &amp; BHIM</div>
          </div>
          <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:6px;flex-shrink:0;">
            <img src="${qrDataUrl}" alt="UPI Payment QR" style="width:94px;height:94px;display:block;" />
          </div>
        </div>`
            : ""
        }
      </div>

      <div style="border-top:1px solid #e2e8f0;padding-top:16px;font-size:12px;color:#64748b;display:flex;justify-content:space-between;">
        <span>Note: This invoice covers electricity &amp; maintenance charges only.</span>
        <span>Generated by PropBill SaaS</span>
      </div>
    </div>
  `;
}

async function renderPdfPages(invoices: PdfInvoiceData[]): Promise<jsPDF> {
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-10000px";
  container.style.top = "0";
  container.style.zIndex = "-1";
  container.style.background = "#ffffff";
  document.body.appendChild(container);

  try {
    for (let i = 0; i < invoices.length; i += 1) {
      if (i > 0) {
        pdf.addPage();
      }
      const inv = invoices[i];
      const upiUri = buildUpiPaymentUri({
        upiId: inv.upiId,
        payeeName: inv.upiPayeeName || inv.propertyName,
        amount: inv.totalDue,
        note: `Space #${inv.shop} ${inv.billingMonth} Utility`,
      });
      const qrDataUrl = upiUri
        ? await QRCode.toDataURL(upiUri, {
            width: 220,
            margin: 1,
            color: { dark: "#0f172a", light: "#ffffff" },
          })
        : null;
      container.innerHTML = buildInvoiceHtml(inv, qrDataUrl);
      const element = container.firstElementChild as HTMLElement;
      const canvas = await html2canvas(element, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
      });
      const imgData = canvas.toDataURL("image/png");
      pdf.addImage(imgData, "PNG", 0, 0, pageWidth, pageHeight);
    }
  } finally {
    document.body.removeChild(container);
  }

  return pdf;
}

export async function downloadSingleInvoicePdf(
  invoice: Invoice,
  propertyName: string,
  upi?: { upiId?: string; upiPayeeName?: string }
): Promise<void> {
  const safeData = toTenantPdfInvoiceData(invoice, propertyName, upi);
  const pdf = await renderPdfPages([safeData]);
  const safeShop = invoice.shop.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  pdf.save(`invoice-${invoice.billingMonth}-space-${safeShop}.pdf`);
}

export async function downloadBulkMonthPdf(
  invoices: Invoice[],
  propertyName: string,
  billingMonth: string,
  upi?: { upiId?: string; upiPayeeName?: string }
): Promise<void> {
  if (invoices.length === 0) return;
  const safeDataList = invoices.map((inv) =>
    toTenantPdfInvoiceData(inv, propertyName, upi)
  );
  const pdf = await renderPdfPages(safeDataList);
  const safeProp = propertyName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  pdf.save(`${safeProp}-${billingMonth}-all-invoices.pdf`);
}

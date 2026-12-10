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
  const baseUtility =
    data.baseUtilityTotal ??
    Math.round((data.unitCost + data.fixedCost + data.maintenance) * 100) / 100;
  const carryForwardEntries = data.carryForwardBreakdown ?? [];
  const carryForwardAmount = data.carryForwardAmount ?? 0;
  const deductionItems = data.deductions ?? [];
  const deductionTotal = data.deductionTotal ?? 0;
  const partialPaid = Math.max(0, data.utilityPartialPaid ?? 0);
  const isPaidReceipt = Boolean(data.isUtilityPaid);
  const remainingPayable = isPaidReceipt
    ? 0
    : (data.utilityRemainingDue ??
      Math.max(0, Math.round((data.totalDue - partialPaid) * 100) / 100));
  const receiptNotes = data.utilityReceiptNotes ?? [];
  const excessCredit = Math.max(0, data.excessCreditGenerated ?? 0);
  const hasAdjustments =
    carryForwardEntries.length > 0 ||
    carryForwardAmount !== 0 ||
    deductionItems.length > 0 ||
    deductionTotal > 0 ||
    partialPaid > 0;
  const rowPad = hasAdjustments ? "9px 12px" : "12px";

  const carryForwardRowsHtml =
    carryForwardEntries.length > 0
      ? carryForwardEntries
          .map((entry) => {
            const isCredit = entry.amount < 0;
            const monthText =
              entry.billingMonth === "manual"
                ? "Manual Adjustment"
                : formatMonthLabel(entry.billingMonth);
            const title = isCredit
              ? `Advance / Excess Credit — ${monthText}`
              : `Previous Pending Balance — ${monthText}`;
            const sub =
              entry.description ||
              (isCredit
                ? "Prior utility credit adjusted"
                : "Unpaid utility balance carried forward");
            const bg = isCredit ? "#f0fdf4" : "#fffbeb";
            const accent = isCredit ? "#15803d" : "#b45309";
            const sign = isCredit ? "-" : "+";
            return `
              <tr style="background:${bg};">
                <td style="padding:${rowPad};font-size:13px;border-bottom:1px solid #e2e8f0;">
                  <div style="font-weight:600;color:${accent};">${escapeHtml(title)}</div>
                  <div style="font-size:11px;color:#475569;">${escapeHtml(sub)}</div>
                </td>
                <td style="padding:${rowPad};font-size:13px;text-align:right;border-bottom:1px solid #e2e8f0;font-weight:600;color:${accent};">${sign} ${escapeHtml(formatINR(Math.abs(entry.amount), 2))}</td>
              </tr>`;
          })
          .join("")
      : carryForwardAmount !== 0
        ? `
              <tr style="background:${carryForwardAmount < 0 ? "#f0fdf4" : "#fffbeb"};">
                <td style="padding:${rowPad};font-size:13px;border-bottom:1px solid #e2e8f0;">
                  <div style="font-weight:600;color:${carryForwardAmount < 0 ? "#15803d" : "#b45309"};">${carryForwardAmount < 0 ? "Previous Utility Credit" : "Previous Pending Utility"}</div>
                  <div style="font-size:11px;color:#475569;">Carried forward from prior cycle</div>
                </td>
                <td style="padding:${rowPad};font-size:13px;text-align:right;border-bottom:1px solid #e2e8f0;font-weight:600;color:${carryForwardAmount < 0 ? "#15803d" : "#b45309"};">${carryForwardAmount < 0 ? "-" : "+"} ${escapeHtml(formatINR(Math.abs(carryForwardAmount), 2))}</td>
              </tr>`
        : "";

  const deductionRowsHtml =
    deductionItems.length > 0
      ? deductionItems
          .map((item) => {
            const kindLabel =
              item.kind === "recurring" ? "Recurring" : "One-Time";
            const sub = `${kindLabel} utility deduction`;
            return `
              <tr style="background:#ecfdf5;">
                <td style="padding:${rowPad};font-size:13px;border-bottom:1px solid #e2e8f0;">
                  <div style="font-weight:600;color:#047857;">Less: ${escapeHtml(item.label)}</div>
                  <div style="font-size:11px;color:#475569;">${escapeHtml(sub)}</div>
                </td>
                <td style="padding:${rowPad};font-size:13px;text-align:right;border-bottom:1px solid #e2e8f0;font-weight:600;color:#047857;">- ${escapeHtml(formatINR(item.amount, 2))}</td>
              </tr>`;
          })
          .join("")
      : deductionTotal > 0
        ? `
              <tr style="background:#ecfdf5;">
                <td style="padding:${rowPad};font-size:13px;border-bottom:1px solid #e2e8f0;">
                  <div style="font-weight:600;color:#047857;">Less: Utility Deductions</div>
                  <div style="font-size:11px;color:#475569;">Approved utility adjustments</div>
                </td>
                <td style="padding:${rowPad};font-size:13px;text-align:right;border-bottom:1px solid #e2e8f0;font-weight:600;color:#047857;">- ${escapeHtml(formatINR(deductionTotal, 2))}</td>
              </tr>`
        : "";

  // Uses explicit hex colors so html2canvas never parses Tailwind v4 oklch() tokens.
  return `
    <div style="width:794px;min-height:1123px;padding:42px 46px;background:#ffffff;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:20px;margin-bottom:28px;">
          <div>
            <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:${isPaidReceipt ? "#047857" : "#64748b"};font-weight:600;">${isPaidReceipt ? "Utility &amp; Maintenance Receipt" : "Utility &amp; Maintenance Invoice"}</div>
            <div style="font-size:26px;font-weight:700;color:#0f172a;margin-top:4px;">${escapeHtml(data.propertyName)}</div>
          </div>
          <div style="text-align:right;">
            ${
              isPaidReceipt
                ? `<div style="display:inline-block;margin-bottom:6px;padding:3px 10px;border-radius:999px;background:#ecfdf5;border:1px solid #a7f3d0;color:#047857;font-size:11px;font-weight:700;letter-spacing:0.06em;">PAID RECEIPT</div>`
                : ""
            }
            <div style="font-size:14px;font-weight:600;color:#0f172a;">Billing Month: ${escapeHtml(monthLabel)}</div>
            <div style="font-size:12px;color:#475569;margin-top:4px;">${isPaidReceipt ? "Receipt Ref" : "Invoice Ref"}: ${escapeHtml(data.id.slice(0, 24))}</div>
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
                <td style="padding:${rowPad};font-size:14px;border-bottom:1px solid #e2e8f0;">
                  <div style="font-weight:600;color:#0f172a;">Energy Consumption</div>
                  <div style="font-size:12px;color:#64748b;">${escapeHtml(data.unitsConsumed)} kWh &times; ${escapeHtml(formatINR(data.perUnitRate, 2))}</div>
                </td>
                <td style="padding:${rowPad};font-size:14px;text-align:right;border-bottom:1px solid #e2e8f0;font-weight:500;">${escapeHtml(formatINR(data.unitCost, 2))}</td>
              </tr>
              <tr>
                <td style="padding:${rowPad};font-size:14px;border-bottom:1px solid #e2e8f0;">
                  <div style="font-weight:600;color:#0f172a;">Shared Facility Electricity</div>
                  <div style="font-size:12px;color:#64748b;">Equal share of fixed demand &amp; connection charges</div>
                </td>
                <td style="padding:${rowPad};font-size:14px;text-align:right;border-bottom:1px solid #e2e8f0;font-weight:500;">${escapeHtml(formatINR(data.fixedCost, 2))}</td>
              </tr>
              <tr>
                <td style="padding:${rowPad};font-size:14px;border-bottom:1px solid #e2e8f0;">
                  <div style="font-weight:600;color:#0f172a;">Maintenance Fee</div>
                  <div style="font-size:12px;color:#64748b;">Monthly common area maintenance &amp; water charges</div>
                </td>
                <td style="padding:${rowPad};font-size:14px;text-align:right;border-bottom:1px solid #e2e8f0;font-weight:500;">${escapeHtml(formatINR(data.maintenance, 2))}</td>
              </tr>
              ${
                hasAdjustments
                  ? `
              <tr style="background:#f8fafc;">
                <td style="padding:${rowPad};font-size:13px;font-weight:600;color:#334155;border-bottom:1px solid #e2e8f0;">Current Month Utility Subtotal</td>
                <td style="padding:${rowPad};font-size:13px;text-align:right;font-weight:600;color:#334155;border-bottom:1px solid #e2e8f0;">${escapeHtml(formatINR(baseUtility, 2))}</td>
              </tr>`
                  : ""
              }
              ${carryForwardRowsHtml}
              ${deductionRowsHtml}
              ${
                partialPaid > 0 && !isPaidReceipt
                  ? `
              <tr style="background:#f1f5f9;">
                <td style="padding:12px;font-size:14px;font-weight:700;color:#0f172a;border-bottom:1px solid #cbd5e1;">Net Utility &amp; Maintenance Due</td>
                <td style="padding:12px;font-size:15px;font-weight:700;text-align:right;color:#0f172a;border-bottom:1px solid #cbd5e1;">${escapeHtml(formatINR(data.totalDue))}</td>
              </tr>
              <tr style="background:#eff6ff;">
                <td style="padding:${rowPad};font-size:13px;border-bottom:1px solid #e2e8f0;">
                  <div style="font-weight:600;color:#1d4ed8;">Less: Utility Paid So Far (Partial)</div>
                  <div style="font-size:11px;color:#475569;">Received mid-cycle payment</div>
                </td>
                <td style="padding:${rowPad};font-size:13px;text-align:right;border-bottom:1px solid #e2e8f0;font-weight:600;color:#1d4ed8;">- ${escapeHtml(formatINR(partialPaid, 2))}</td>
              </tr>
              <tr style="background:#0f172a;color:#ffffff;">
                <td style="padding:14px 12px;font-size:16px;font-weight:700;">Remaining Utility Payable</td>
                <td style="padding:14px 12px;font-size:18px;font-weight:700;text-align:right;">${escapeHtml(formatINR(remainingPayable))}</td>
              </tr>`
                  : isPaidReceipt
                    ? `
              <tr style="background:#f1f5f9;">
                <td style="padding:12px;font-size:14px;font-weight:700;color:#0f172a;border-bottom:1px solid #cbd5e1;">${hasAdjustments ? "Net Utility &amp; Maintenance Billed" : "Total Utility &amp; Maintenance Billed"}</td>
                <td style="padding:12px;font-size:15px;font-weight:700;text-align:right;color:#0f172a;border-bottom:1px solid #cbd5e1;">${escapeHtml(formatINR(data.totalDue))}</td>
              </tr>
              <tr style="background:#065f46;color:#ffffff;">
                <td style="padding:14px 12px;font-size:16px;font-weight:700;">Remaining Utility Payable (PAID IN FULL)</td>
                <td style="padding:14px 12px;font-size:18px;font-weight:700;text-align:right;">${escapeHtml(formatINR(0))}</td>
              </tr>`
                    : `
              <tr style="background:#0f172a;color:#ffffff;">
                <td style="padding:14px 12px;font-size:16px;font-weight:700;">${hasAdjustments ? "Net Utility &amp; Maintenance Due" : "Total Utility &amp; Maintenance Due"}</td>
                <td style="padding:14px 12px;font-size:18px;font-weight:700;text-align:right;">${escapeHtml(formatINR(data.totalDue))}</td>
              </tr>`
              }
            </tbody>
          </table>
        </div>
        ${
          isPaidReceipt
            ? `
        <div style="margin-top:16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:12px 16px;font-size:12px;color:#065f46;">
          <div style="font-weight:700;margin-bottom:${receiptNotes.length > 0 ? "4px" : "0"};">Payment Received in Full &bull; No UPI Payment Required</div>
          ${
            receiptNotes.length > 0
              ? `<div style="color:#047857;">${receiptNotes.map((n) => escapeHtml(n)).join(" &nbsp;|&nbsp; ")}</div>`
              : `<div style="color:#047857;">Electricity and maintenance charges for ${escapeHtml(monthLabel)} are settled.</div>`
          }
        </div>`
            : ""
        }
        ${
          excessCredit > 0
            ? `
        <div style="margin-top:14px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:10px 14px;font-size:12px;color:#065f46;">
          <strong>Excess Utility Credit Carried Forward:</strong> ${escapeHtml(formatINR(excessCredit, 2))} will be automatically credited toward next month&apos;s utility bill.
        </div>`
            : ""
        }
        ${
          !isPaidReceipt && qrDataUrl && data.upiId && remainingPayable > 0
            ? `
        <div style="margin-top:20px;display:flex;align-items:center;justify-content:space-between;gap:16px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:16px 20px;">
          <div>
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#475569;font-weight:700;">Scan &amp; Pay Utility Bill via UPI</div>
            <div style="font-size:15px;font-weight:700;color:#0f172a;margin-top:4px;">${escapeHtml(payeeDisplay)}</div>
            <div style="font-size:12px;color:#334155;margin-top:3px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">UPI ID: ${escapeHtml(data.upiId)}</div>
            <div style="font-size:12px;color:#0f172a;font-weight:600;margin-top:4px;">Exact Payable Amount: ${escapeHtml(formatINR(remainingPayable))}${partialPaid > 0 ? ` (after ${escapeHtml(formatINR(partialPaid))} partial paid)` : ""}</div>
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
        <span>Note: This ${isPaidReceipt ? "receipt" : "invoice"} covers electricity &amp; maintenance charges only.</span>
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
      const remainingPayable = inv.isUtilityPaid
        ? 0
        : (inv.utilityRemainingDue ??
          Math.max(
            0,
            Math.round((inv.totalDue - (inv.utilityPartialPaid ?? 0)) * 100) /
              100
          ));
      const upiUri =
        remainingPayable > 0
          ? buildUpiPaymentUri({
              upiId: inv.upiId,
              payeeName: inv.upiPayeeName || inv.propertyName,
              amount: remainingPayable,
              note: `Space #${inv.shop} ${inv.billingMonth} Utility`,
            })
          : null;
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

async function buildSingleInvoicePdfArtifact(
  invoice: Invoice,
  propertyName: string,
  upi?: { upiId?: string; upiPayeeName?: string }
): Promise<{ pdf: jsPDF; filename: string }> {
  const safeData = toTenantPdfInvoiceData(invoice, propertyName, upi);
  const pdf = await renderPdfPages([safeData]);
  const safeShop = invoice.shop.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const filename = `invoice-${invoice.billingMonth}-space-${safeShop}.pdf`;
  return { pdf, filename };
}

export async function downloadSingleInvoicePdf(
  invoice: Invoice,
  propertyName: string,
  upi?: { upiId?: string; upiPayeeName?: string }
): Promise<void> {
  const { pdf, filename } = await buildSingleInvoicePdfArtifact(
    invoice,
    propertyName,
    upi
  );
  pdf.save(filename);
}

export async function shareSingleInvoicePdf(
  invoice: Invoice,
  propertyName: string,
  upi?: { upiId?: string; upiPayeeName?: string }
): Promise<"shared" | "downloaded" | "cancelled"> {
  const { pdf, filename } = await buildSingleInvoicePdfArtifact(
    invoice,
    propertyName,
    upi
  );

  if (
    typeof navigator !== "undefined" &&
    typeof File !== "undefined" &&
    typeof navigator.share === "function"
  ) {
    const blob = pdf.output("blob");
    const file = new File([blob], filename, { type: "application/pdf" });
    if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: `${propertyName} — Space #${invoice.shop}`,
          text: `Utility & Maintenance Bill (${formatMonthLabel(invoice.billingMonth)}) for ${invoice.businessName}`,
        });
        return "shared";
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return "cancelled";
        }
      }
    }
  }

  pdf.save(filename);
  return "downloaded";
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

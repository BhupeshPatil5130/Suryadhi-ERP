import React, { useState, useRef } from 'react';
import {
  Printer,
  Mail,
  X,
  RotateCcw,
  Download,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Search,
  FileSpreadsheet,
  FileText,
  Eye,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { showToast } from '@/lib/toast';
import { sanitizeCsvCell } from '@/lib/export';
import { getActiveVertical } from '@/lib/brand';
import suryadhiLogo from '@/assets/logos/suryadhi-learning.png';

export interface AdmissionReceiptData {
  studentName: string;
  program: string;
  batch?: string;
  gender?: string;
  invoiceNumber: string;
  fatherName?: string;
  motherName?: string;
  fatherMobile?: string;
  motherMobile?: string;
  uin?: string;
  email?: string;
  address?: string;
  academicYear?: string;
  franchisee?: string;
  franchiseeContactPerson?: string;
  franchiseeAddress?: string;
  franchiseePhone?: string;
}

export interface ReceiptItem {
  id: string;
  receiptDate: string;
  receiptNumber: string;
  bankName?: string | null;
  chequeNumber?: string | null;
  chequeDate?: string | null;
  amount: number;
  paymentMode: string;
  category?: string;
  invoiceId?: string | null;
  isOther?: boolean;
  notes?: string | null;
  particular?: string | null;
  source?: string;
}

export function numberToWords(amount: number): string {
  if (!amount || isNaN(amount)) return 'Zero Only';
  const num = Math.round(Math.abs(amount));
  if (num === 0) return 'Zero Only';

  const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertTwoDigits(n: number): string {
    if (n === 0) return '';
    if (n < 10) return units[n];
    if (n < 20) return teens[n - 10];
    const unit = n % 10;
    return `${tens[Math.floor(n / 10)]}${unit ? ' ' + units[unit] : ''}`;
  }

  function convertHundreds(n: number): string {
    if (n === 0) return '';
    const hundred = Math.floor(n / 100);
    const rest = n % 100;
    if (hundred > 0 && rest > 0) return `${units[hundred]} Hundred ${convertTwoDigits(rest)}`;
    if (hundred > 0) return `${units[hundred]} Hundred`;
    return convertTwoDigits(rest);
  }

  let crore = Math.floor(num / 10000000);
  let remainder = num % 10000000;
  let lakh = Math.floor(remainder / 100000);
  remainder = remainder % 100000;
  let thousand = Math.floor(remainder / 1000);
  let hundreds = remainder % 1000;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${convertHundreds(crore)} Crore`);
  if (lakh > 0) parts.push(`${convertHundreds(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${convertHundreds(thousand)} Thousand`);
  if (hundreds > 0) parts.push(convertHundreds(hundreds));

  return `${parts.join(' ')} Rupees Only`.trim();
}

export function formatReceiptDate(dateStr?: string | null): string {
  if (!dateStr || dateStr === 'N/A') return '24-Jun-2024';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch {
    return dateStr;
  }
}

export function formatInvoiceNumber(inv?: string | null): string {
  const brandCode = getActiveVertical().code;
  if (!inv || inv === 'Not Generated' || inv === 'N/A') return `${brandCode}/3201/0001/2026`;
  const str = inv.trim().replace(/^INV[-_/]/i, '');

  const parts = str.split('/');
  if (parts.length >= 4) {
    const prefix = brandCode;
    const schoolDigits = parts[1].replace(/[^0-9]/g, '');
    const schoolCode = schoolDigits ? schoolDigits.slice(-4).padStart(4, '0') : '3201';
    const seqDigits = parts[2].replace(/[^0-9]/g, '');
    const seq = seqDigits ? seqDigits.slice(-4).padStart(4, '0') : '0001';
    let year = parts[3].replace(/[^0-9]/g, '');
    if (year.length === 4 && (year.startsWith('26') || year === '2627')) {
      year = '2026';
    } else if (year.length === 4 && year.startsWith('24')) {
      year = '2024';
    } else if (year.length === 4 && year.startsWith('25')) {
      year = '2025';
    } else if (year.length === 2) {
      year = `20${year}`;
    } else if (!year) {
      year = '2026';
    }
    return `${prefix}/${schoolCode}/${seq}/${year}`;
  }

  const allNums = str.replace(/[^0-9]/g, '');
  const seq = allNums ? allNums.slice(-4).padStart(4, '0') : '0001';
  return `${brandCode}/3201/${seq}/2026`;
}

export interface FeeBreakdownItem {
  label: string;
  installment1: number;
  installment2: number;
  total: number;
  amount: number;
}

export function getFeeBreakdown(receipt: ReceiptItem, programName?: string): FeeBreakdownItem[] {
  const amt = Number(receipt.amount) || 0;
  const cat = (receipt.category || '').toLowerCase();
  const notes = (receipt.notes || (receipt as any).particular || '').toLowerCase();
  const isEnquiry = cat === 'admission' || notes === 'admission' || (receipt as any).source === 'enquiry';

  // 1. Manage Enquiry Page & Admission Form Receipts: Particular is "Admission Form"
  if (isEnquiry || cat.includes('form') || notes.includes('form')) {
    return [{ label: 'Admission Form', installment1: amt, installment2: 0, total: amt, amount: amt }];
  }

  // 3. Other Receipt
  const isOther = Boolean(receipt.isOther || cat.includes('other'));
  if (isOther) {
    const label = receipt.category && !receipt.category.toLowerCase().includes('other')
      ? receipt.category
      : 'Other Fee';
    return [{ label, installment1: amt, installment2: 0, total: amt, amount: amt }];
  }

  // 4. Academic Year Fee Receipt:
  // Approved Fee Cards with Installment 1 and Installment 2
  const prog = (programName || '').toLowerCase();
  let cardRows: FeeBreakdownItem[];

  if (prog.includes('play')) {
    cardRows = [
      { label: 'Registration Fee', installment1: 6950, installment2: 0, total: 6950, amount: 6950 },
      { label: 'Term Fee', installment1: 2750, installment2: 2750, total: 5500, amount: 5500 },
      { label: 'Tuition Fee', installment1: 4750, installment2: 4750, total: 9500, amount: 9500 },
      { label: 'HomeBuddy App Fee', installment1: 5900, installment2: 0, total: 5900, amount: 5900 },
    ];
  } else if (prog.includes('junior') || prog.includes('jr')) {
    cardRows = [
      { label: 'Registration Fee', installment1: 8000, installment2: 0, total: 8000, amount: 8000 },
      { label: 'Term Fee', installment1: 3250, installment2: 3250, total: 6500, amount: 6500 },
      { label: 'Tuition Fee', installment1: 6250, installment2: 6250, total: 12500, amount: 12500 },
      { label: 'HomeBuddy App Fee', installment1: 7000, installment2: 0, total: 7000, amount: 7000 },
      { label: 'Uniforms', installment1: 1500, installment2: 0, total: 1500, amount: 1500 },
    ];
  } else if (prog.includes('senior') || prog.includes('sr')) {
    cardRows = [
      { label: 'Registration Fee', installment1: 8500, installment2: 0, total: 8500, amount: 8500 },
      { label: 'Term Fee', installment1: 3500, installment2: 3500, total: 7000, amount: 7000 },
      { label: 'Tuition Fee', installment1: 7000, installment2: 7000, total: 14000, amount: 14000 },
      { label: 'HomeBuddy App Fee', installment1: 7500, installment2: 0, total: 7500, amount: 7500 },
      { label: 'Uniforms', installment1: 1500, installment2: 0, total: 1500, amount: 1500 },
    ];
  } else {
    cardRows = [
      { label: 'Registration Fee', installment1: 7500, installment2: 0, total: 7500, amount: 7500 },
      { label: 'Term Fee', installment1: 3000, installment2: 3000, total: 6000, amount: 6000 },
      { label: 'Tuition Fee', installment1: 5500, installment2: 5500, total: 11000, amount: 11000 },
      { label: 'HomeBuddy App Fee', installment1: 6500, installment2: 0, total: 6500, amount: 6500 },
    ];
  }

  // Partial Payment Receipts: Explicitly display the exact fee head(s) being paid
  // when receipt amount is less than the full Fee Card total.
  const fullCardTotal = cardRows.reduce((sum, row) => sum + row.total, 0);
  if (amt > 0 && amt < fullCardTotal) {
    let remaining = amt;
    const partialRows: FeeBreakdownItem[] = [];
    for (const row of cardRows) {
      if (remaining <= 0) break;
      const alloc = Math.min(remaining, row.total);
      const t1Alloc = Math.min(alloc, row.installment1);
      const t2Alloc = Math.max(0, alloc - t1Alloc);
      partialRows.push({
        label: row.label,
        installment1: t1Alloc,
        installment2: t2Alloc,
        total: alloc,
        amount: alloc,
      });
      remaining = Math.round((remaining - alloc) * 100) / 100;
    }
    return partialRows;
  }

  return cardRows;
}

export function buildReceiptPrintHtml(r: ReceiptItem, data: AdmissionReceiptData): string {
  const genderPrefix = (data.gender || 'MALE').toUpperCase() === 'FEMALE' ? 'Miss' : 'Master';
  const parentName = (data.motherName || data.fatherName || 'Parent').toUpperCase();
  const dateFormatted = formatReceiptDate(r.receiptDate);
  const chequeDateFormatted = r.chequeDate ? formatReceiptDate(r.chequeDate) : dateFormatted;
  const words = numberToWords(r.amount);
  const breakdownRows = getFeeBreakdown(r, data.program);

  const catLower = (r.category || '').toLowerCase();
  const notesLower = (r.notes || (r as any).particular || '').toLowerCase();
  const isEnquiry = catLower === 'admission' || notesLower === 'admission' || (r as any).source === 'enquiry';
  const isForm = catLower.includes('form') || notesLower.includes('form');
  const isOther = Boolean(r.isOther || catLower.includes('other'));
  const isSpecialReceipt = isEnquiry || isForm || isOther;

  let feeTableHtml = '';
  if (isSpecialReceipt) {
    const singleRows = breakdownRows
      .map(
        (row) => `
        <tr>
          <td style="border:1.2px solid #333;padding:6px 10px;text-align:left;">${row.label}</td>
          <td style="border:1.2px solid #333;padding:6px 10px;text-align:right;font-family:monospace;">${row.total.toFixed(2)}</td>
        </tr>`
      )
      .join('');

    feeTableHtml = `
      <table>
        <thead>
          <tr>
            <th>Fees for Academic year ${data.academicYear || 'April 2026 to March 2027'}</th>
            <th style="text-align:right;width:105px;">Amount Rs.</th>
          </tr>
        </thead>
        <tbody>
          ${singleRows}
          <tr style="font-weight:bold;background:#fafafa;">
            <td style="text-align:right;">Total</td>
            <td style="text-align:right;font-family:monospace;">${Number(r.amount).toFixed(2)}</td>
          </tr>
        </tbody>
      </table>`;
  } else {
    // Academic Year Course Fee Receipt - Displays Installment 1 and Installment 2 correctly arranged
    const totalInst1 = breakdownRows.reduce((sum, row) => sum + row.installment1, 0);
    const totalInst2 = breakdownRows.reduce((sum, row) => sum + row.installment2, 0);
    const grandTotal = breakdownRows.reduce((sum, row) => sum + row.total, 0);

    const multiRows = breakdownRows
      .map(
        (row) => `
        <tr>
          <td style="border:1.2px solid #333;padding:6px 8px;text-align:left;font-weight:500;">${row.label}</td>
          <td style="border:1.2px solid #333;padding:6px 8px;text-align:right;font-family:monospace;">${row.installment1 > 0 ? row.installment1.toFixed(2) : '—'}</td>
          <td style="border:1.2px solid #333;padding:6px 8px;text-align:right;font-family:monospace;">${row.installment2 > 0 ? row.installment2.toFixed(2) : '—'}</td>
          <td style="border:1.2px solid #333;padding:6px 8px;text-align:right;font-family:monospace;font-weight:600;">${row.total.toFixed(2)}</td>
        </tr>`
      )
      .join('');

    feeTableHtml = `
      <table>
        <thead>
          <tr style="background:#f2f2f2;">
            <th style="border:1.2px solid #333;padding:6px 8px;text-align:left;">Fees for Academic year ${data.academicYear || 'April 2026 to March 2027'}</th>
            <th style="border:1.2px solid #333;padding:6px 8px;text-align:right;width:95px;">Installment 1</th>
            <th style="border:1.2px solid #333;padding:6px 8px;text-align:right;width:95px;">Installment 2</th>
            <th style="border:1.2px solid #333;padding:6px 8px;text-align:right;width:95px;">Total Amount</th>
          </tr>
        </thead>
        <tbody>
          ${multiRows}
          <tr style="font-weight:bold;background:#fafafa;">
            <td style="border:1.2px solid #333;padding:6px 8px;text-align:right;">Total</td>
            <td style="border:1.2px solid #333;padding:6px 8px;text-align:right;font-family:monospace;">${totalInst1.toFixed(2)}</td>
            <td style="border:1.2px solid #333;padding:6px 8px;text-align:right;font-family:monospace;">${totalInst2.toFixed(2)}</td>
            <td style="border:1.2px solid #333;padding:6px 8px;text-align:right;font-family:monospace;color:#1d4ed8;">${grandTotal.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>`;
  }

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt Details - ${r.receiptNumber}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #111;
      margin: 0;
      padding: 16px;
      background: #ece9d8;
      font-size: 12px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      background: #fff;
      border: 1px solid #777;
      padding: 24px 32px;
      max-width: 820px;
      margin: 0 auto;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { border: 1px solid #111; box-shadow: none; padding: 16px; max-width: 100%; }
    }
    .header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }
    .logo-container {
      width: 210px;
      text-align: center;
      border: 1.5px solid #1e3a8a;
      padding: 8px 12px 10px;
      background: #fff;
    }
    .logo-title {
      font-size: 23px;
      font-weight: 900;
      color: #1d4ed8;
      letter-spacing: -0.5px;
      margin-top: 3px;
      line-height: 1;
    }
    .logo-sub {
      font-size: 11px;
      font-weight: bold;
      color: #1e3a8a;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      margin-top: 4px;
    }
    .receipt-title {
      font-size: 22px;
      font-weight: 900;
      letter-spacing: 2px;
      color: #111;
      text-align: center;
      padding-top: 12px;
    }
    .franchise-box {
      border: 1.2px solid #222;
      padding: 8px 12px;
      width: 290px;
      font-size: 11px;
      line-height: 1.35;
      color: #111;
    }
    .franchise-name {
      font-weight: bold;
      font-size: 11.5px;
      margin-bottom: 3px;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 18px;
      font-size: 12px;
    }
    .receipt-num-box {
      border: 1.2px solid #333;
      background: #f8f8f8;
      padding: 2px 14px;
      font-family: monospace;
      font-weight: bold;
      font-size: 12.5px;
      margin-left: 6px;
    }
    .statement-block {
      margin-top: 20px;
      font-size: 12px;
      line-height: 2.3;
      color: #111;
    }
    .line-row {
      display: flex;
      align-items: baseline;
      gap: 6px;
      margin-bottom: 4px;
    }
    .fill-line {
      flex: 1;
      border-bottom: 1.2px solid #333;
      font-weight: bold;
      padding: 0 4px;
      letter-spacing: 0.5px;
    }
    .fill-box {
      border-bottom: 1.2px solid #333;
      font-weight: bold;
      padding: 0 6px;
      font-family: monospace;
    }
    .tables-grid {
      display: grid;
      grid-template-columns: 1.55fr 0.85fr;
      gap: 14px;
      margin-top: 22px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11.5px;
    }
    table th, table td {
      border: 1.2px solid #333;
      padding: 5px 8px;
    }
    table th {
      background: #f2f2f2;
      font-weight: bold;
      text-align: left;
    }
    .sig-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 36px;
      font-size: 11.5px;
      font-weight: bold;
      padding: 0 4px;
    }
    .comp-gen-note {
      font-size: 10.5px;
      font-weight: bold;
      margin-top: 14px;
      color: #222;
    }
    .terms-box {
      margin-top: 14px;
      padding-top: 10px;
      border-top: 1px solid #aaa;
      font-size: 9.5px;
      line-height: 1.45;
      color: #222;
    }
    .terms-title {
      font-weight: bold;
      font-size: 10.5px;
      margin-bottom: 4px;
    }
    .terms-box p {
      margin: 2px 0;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header-row">
      <div class="logo-container" style="border:none;padding:4px 0;text-align:left;width:210px;">
        <img src="${suryadhiLogo}" alt="Suryadhi Learning Private Limited" style="height:58px;width:auto;object-fit:contain;" />
      </div>

      <div class="receipt-title">${
        (r.category || '').toLowerCase() === 'admission' ||
        (r.notes || (r as any).particular || '').toLowerCase() === 'admission' ||
        (r as any).source === 'enquiry'
          ? 'RECEIPT'
          : r.isOther || r.category?.toLowerCase().includes('other')
          ? 'OTHER RECEIPT'
          : r.category?.toLowerCase().includes('form') || (r.notes || '').toLowerCase().includes('form')
          ? 'RECEIPT – FORM'
          : 'RECEIPT – FEE FOR ACADEMIC YEAR APRIL 2026 TO MARCH 2027'
      }</div>

      <div class="franchise-box">
        <div class="franchise-name">Suryadhi Learning Private Limited</div>
        <div>51, Keshar Nagar, Nakane Road,<br/>Deopur, Dhule, Maharashtra – 424002</div>
        <div style="margin-top:4px;"><strong>Email:</strong> Info@suryadhi-learning.com</div>
        <div style="margin-top:2px;"><strong>Mobile:</strong> 7507791135, 02562 275135</div>
      </div>
    </div>

    <div class="meta-row">
      <div>
        <strong>Receipt No.:</strong>
        <span class="receipt-num-box">${r.receiptNumber}</span>
      </div>
      <div>
        <strong>Date:</strong> &nbsp; ${dateFormatted}
      </div>
    </div>

    <div class="statement-block">
      <div class="line-row">
        <span>Received with thanks from</span>
        <span class="fill-line">${parentName}</span>
      </div>
      <div class="line-row">
        <span>on behalf of</span>
        <span>${genderPrefix}</span>
        <span class="fill-line">${data.studentName.toUpperCase()}</span>
      </div>
      <div class="line-row">
        <span>the sum of Rs.</span>
        <span class="fill-box">${r.amount}</span>
        <span>Rupees (</span>
        <span class="fill-line">${words}</span>
        <span>)</span>
      </div>
      <div class="line-row">
        <span>vide Cash / Cheque / DD / No.</span>
        <span class="fill-box" style="min-width:90px;">${r.chequeNumber || r.paymentMode}</span>
        <span>dated</span>
        <span class="fill-box" style="min-width:80px;">${chequeDateFormatted}</span>
        <span>towards full/part payment of the total course fee as mentioned below</span>
      </div>
    </div>

    <div class="tables-grid">
      <!-- Fee Breakdown Table (Dynamic 4-column with Installment 1 and Installment 2, or 2-column for special) -->
      ${feeTableHtml}

      <!-- Invoice Details Table -->
      <table>
        <tbody>
          <tr>
            <td style="font-weight:bold;width:105px;background:#f9f9f9;">Invoice No.</td>
            <td style="text-align:right;font-family:monospace;">${formatInvoiceNumber(data.invoiceNumber)}</td>
          </tr>
          <tr>
            <td style="font-weight:bold;background:#f9f9f9;">Invoice Date</td>
            <td style="text-align:right;">${dateFormatted}</td>
          </tr>
          <tr>
            <td style="font-weight:bold;background:#f9f9f9;">Programme</td>
            <td style="text-align:right;">${data.program}</td>
          </tr>
          <tr>
            <td style="font-weight:bold;background:#f9f9f9;">Batch</td>
            <td style="text-align:right;">${data.batch || 'Morning Shift'}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="sig-row">
      <div>Cheque / DD subject to realisation</div>
      <div>Accountant</div>
    </div>

    <div class="comp-gen-note">
      *This is a computer generated receipt does not require signature.
    </div>

    <div class="terms-box">
      <div class="terms-title">TERMS & CONDITIONS</div>
      <p>All payments shall be made strictly by a/c payee local cheque or demand draft only. NO CASH PAYMENTS SHALL BE ACCEPTED.</p>
      <p>All fee once paid shall not be refunded under any circumstances.</p>
      <p>Fees and other amount shall be paid in accordance with the fee structure issued and authorized by Suryadhi</p>
      <p>(The copy of which is available at the Suryadhi Preschool).</p>
      <p>Please ensure that you keep the fee receipts safely so that the same can be produced as and when required.</p>
      <p>In case of cheque dishonour,penalty of Rs.500/- shall be charged.</p>
    </div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 300);
    };
  </script>
</body>
</html>`;
}

interface ReceiptDetailsViewerProps {
  receipt: ReceiptItem;
  data: AdmissionReceiptData;
  onClose?: () => void;
  onRefresh?: () => void;
  onEmail?: () => void;
  isModal?: boolean;
}

export default function ReceiptDetailsViewer({
  receipt,
  data,
  onClose,
  onRefresh,
  onEmail,
  isModal = false,
}: ReceiptDetailsViewerProps) {
  const [currentPage] = useState(1);
  const [totalPages] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showPrintedReceipt, setShowPrintedReceipt] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);

  const genderPrefix = (data.gender || 'MALE').toUpperCase() === 'FEMALE' ? 'Miss' : 'Master';
  const parentName = (data.motherName || data.fatherName || 'Parent').toUpperCase();
  const dateFormatted = formatReceiptDate(receipt.receiptDate);
  const chequeDateFormatted = receipt.chequeDate ? formatReceiptDate(receipt.chequeDate) : dateFormatted;
  const words = numberToWords(receipt.amount);
  const breakdownRows = getFeeBreakdown(receipt, data.program);

  const catLower = (receipt.category || '').toLowerCase();
  const notesLower = (receipt.notes || (receipt as any).particular || '').toLowerCase();
  const isEnquiry = catLower === 'admission' || notesLower === 'admission' || (receipt as any).source === 'enquiry';
  const isForm = catLower.includes('form') || notesLower.includes('form');
  const isOther = Boolean(receipt.isOther || catLower.includes('other'));
  const isSpecialReceipt = isEnquiry || isForm || isOther;
  const receiptTitle = isEnquiry
    ? 'RECEIPT'
    : isForm
    ? 'RECEIPT – FORM'
    : isOther
    ? 'OTHER RECEIPT'
    : 'RECEIPT – FEE FOR ACADEMIC YEAR APRIL 2026 TO MARCH 2027';

  const handlePrint = () => {
    const printWindow = window.open('', '_blank', 'width=900,height=800');
    if (!printWindow) {
      window.print();
      return;
    }
    printWindow.document.open();
    printWindow.document.write(buildReceiptPrintHtml(receipt, data));
    printWindow.document.close();
  };

  const handleExportPDF = () => {
    setShowExportMenu(false);
    handlePrint();
  };

  const handleExportCSV = () => {
    setShowExportMenu(false);
    const rows: (string | number)[][] = [
      ['Receipt No', receipt.receiptNumber],
      ['Date', dateFormatted],
      ['Student Name', data.studentName],
      ['Parent Name', parentName],
      ['Invoice No', data.invoiceNumber],
      ['Programme', data.program],
      ['Batch', data.batch || 'Morning Shift'],
      ['Academic Year', data.academicYear || 'Apr 26 - May 27'],
      ['Payment Mode', receipt.paymentMode],
      ['Total Amount', Number(receipt.amount).toFixed(2)],
      [],
      isSpecialReceipt
        ? ['Particular', 'Amount Rs.']
        : ['Fee Head', 'Installment 1', 'Installment 2', 'Total Amount'],
      ...breakdownRows.map((r) =>
        isSpecialReceipt
          ? [r.label, r.total.toFixed(2)]
          : [r.label, r.installment1.toFixed(2), r.installment2.toFixed(2), r.total.toFixed(2)]
      ),
    ];

    const csvString = rows
      .map((row) => row.map((cell) => `"${sanitizeCsvCell(cell)}"`).join(','))
      .join('\n');

    const blob = new Blob(['\uFEFF' + csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Receipt-${receipt.receiptNumber}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Receipt exported as CSV', 'success');
  };

  const handleExportExcel = () => {
    setShowExportMenu(false);
    const esc = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const breakdownHeaderHtml = isSpecialReceipt
      ? '<th>Particular</th><th>Amount (Rs.)</th>'
      : '<th>Fee Head</th><th>Installment 1</th><th>Installment 2</th><th>Total Amount</th>';

    const breakdownRowsHtml = breakdownRows
      .map((r) =>
        isSpecialReceipt
          ? `<tr><td>${esc(r.label)}</td><td style="text-align:right">${r.total.toFixed(2)}</td></tr>`
          : `<tr><td>${esc(r.label)}</td><td style="text-align:right">${r.installment1.toFixed(2)}</td><td style="text-align:right">${r.installment2.toFixed(2)}</td><td style="text-align:right">${r.total.toFixed(2)}</td></tr>`
      )
      .join('');

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8" /></head>
      <body>
        <table border="1" cellspacing="0" cellpadding="6">
          <tr><th colspan="2" style="background:#1e3a8a;color:#fff;font-size:14px;">Receipt Details - ${esc(receipt.receiptNumber)}</th></tr>
          <tr><td><b>Receipt No</b></td><td>${esc(receipt.receiptNumber)}</td></tr>
          <tr><td><b>Receipt Date</b></td><td>${esc(dateFormatted)}</td></tr>
          <tr><td><b>Student Name</b></td><td>${esc(data.studentName)}</td></tr>
          <tr><td><b>Parent Name</b></td><td>${esc(parentName)}</td></tr>
          <tr><td><b>Programme</b></td><td>${esc(data.program)}</td></tr>
          <tr><td><b>Batch</b></td><td>${esc(data.batch || 'Morning Shift')}</td></tr>
          <tr><td><b>Invoice No</b></td><td>${esc(data.invoiceNumber)}</td></tr>
          <tr><td><b>Academic Year</b></td><td>${esc(data.academicYear || 'Apr 26 - May 27')}</td></tr>
          <tr><td><b>Payment Mode</b></td><td>${esc(receipt.paymentMode)}</td></tr>
          <tr><td><b>Amount Paid</b></td><td>${Number(receipt.amount).toFixed(2)}</td></tr>
        </table>
        <br/>
        <table border="1" cellspacing="0" cellpadding="6">
          <tr style="background:#f1f5f9;">${breakdownHeaderHtml}</tr>
          ${breakdownRowsHtml}
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Receipt-${receipt.receiptNumber}.xls`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Receipt exported as Excel', 'success');
  };

  const handleFind = () => {
    if (!searchText.trim()) {
      showToast('Enter text to find in receipt', 'info');
      return;
    }
    if ((window as any).find) {
      const found = (window as any).find(searchText);
      if (!found) {
        showToast(`"${searchText}" not found in receipt`, 'info');
      }
    }
  };

  // ── 1. Default View: Receipt Information / Details first ───────────────────
  if (!showPrintedReceipt) {
    const totalInst1 = breakdownRows.reduce((s, r) => s + r.installment1, 0);
    const totalInst2 = breakdownRows.reduce((s, r) => s + r.installment2, 0);
    const grandTotal = breakdownRows.reduce((s, r) => s + r.total, 0);

    return (
      <div
        className={
          isModal
            ? 'fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 overflow-y-auto'
            : 'w-full max-w-[960px] mx-auto py-2'
        }
      >
        <div
          className={`bg-white rounded border border-slate-300 shadow-2xl flex flex-col w-full ${
            isModal ? 'max-w-[860px] max-h-[92vh]' : ''
          }`}
        >
          {/* Header Bar */}
          <div className="bg-[#f7f7f7] px-5 py-3 border-b border-slate-300 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[16px] font-semibold text-slate-800">Receipt Details</h2>
              <span className="font-mono text-xs font-semibold px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded">
                {receipt.receiptNumber}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                type="button"
                size="sm"
                onClick={() => setShowPrintedReceipt(true)}
                className="h-8 text-xs px-3 bg-[#007bff] hover:bg-[#0069d9] text-white font-medium flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>View Receipt</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleExportPDF}
                className="h-8 text-xs px-2.5 bg-white border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5 text-red-600" />
                <span>Export PDF</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleExportExcel}
                className="h-8 text-xs px-2.5 bg-white border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Export Excel</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleExportCSV}
                className="h-8 text-xs px-2.5 bg-white border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                <span>Export CSV</span>
              </Button>
              {isModal && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="h-7 w-7 rounded flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition ml-1"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Receipt Information Body */}
          <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-800">
            {/* Payment & Student Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded p-4 bg-slate-50/60 space-y-2.5">
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 pb-1.5">
                  Payment Information
                </h3>
                <div className="grid grid-cols-2 gap-y-2">
                  <span className="text-slate-500">Receipt Number</span>
                  <span className="font-mono font-semibold text-slate-900">{receipt.receiptNumber}</span>

                  <span className="text-slate-500">Receipt Date</span>
                  <span className="font-medium">{dateFormatted}</span>

                  <span className="text-slate-500">Payment Mode</span>
                  <span className="font-medium uppercase">{receipt.paymentMode}</span>

                  <span className="text-slate-500">Amount Paid</span>
                  <span className="font-mono font-bold text-emerald-700 text-[13px]">
                    ₹{Number(receipt.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>

                  {receipt.bankName && (
                    <>
                      <span className="text-slate-500">Bank Name</span>
                      <span className="font-medium">{receipt.bankName}</span>
                    </>
                  )}
                  {receipt.chequeNumber && (
                    <>
                      <span className="text-slate-500">Cheque / Ref No.</span>
                      <span className="font-mono font-medium">{receipt.chequeNumber}</span>
                    </>
                  )}
                  {receipt.chequeDate && (
                    <>
                      <span className="text-slate-500">Cheque Date</span>
                      <span className="font-medium">{chequeDateFormatted}</span>
                    </>
                  )}
                </div>
                <div className="pt-1.5 border-t border-slate-200 text-[11px] text-slate-600">
                  <span className="font-semibold">Amount in Words:</span> {words}
                </div>
              </div>

              <div className="border border-slate-200 rounded p-4 bg-slate-50/60 space-y-2.5">
                <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 pb-1.5">
                  Student & Invoice Details
                </h3>
                <div className="grid grid-cols-2 gap-y-2">
                  <span className="text-slate-500">Student Name</span>
                  <span className="font-semibold text-slate-900 uppercase">
                    {genderPrefix} {data.studentName}
                  </span>

                  <span className="text-slate-500">Parent Name</span>
                  <span className="font-medium uppercase">{parentName}</span>

                  <span className="text-slate-500">Programme</span>
                  <span className="font-medium">{data.program}</span>

                  <span className="text-slate-500">Batch</span>
                  <span className="font-medium">{data.batch || 'Morning Shift'}</span>

                  <span className="text-slate-500">Invoice Number</span>
                  <span className="font-mono font-medium text-blue-700">{data.invoiceNumber}</span>

                  <span className="text-slate-500">Academic Year</span>
                  <span className="font-medium">{data.academicYear || 'Apr 26 - May 27'}</span>
                </div>
              </div>
            </div>

            {/* Fee Breakdown Table */}
            <div className="border border-slate-300 rounded overflow-hidden">
              <div className="bg-[#f7f7f7] px-4 py-2 border-b border-slate-300 font-semibold text-slate-700">
                Fee Breakdown ({receiptTitle})
              </div>
              <table className="w-full border-collapse text-xs">
                <thead>
                  {isSpecialReceipt ? (
                    <tr className="bg-slate-50 border-b border-slate-300">
                      <th className="p-2.5 text-left font-semibold text-slate-700 border-r border-slate-200">
                        Particular
                      </th>
                      <th className="p-2.5 text-right font-semibold text-slate-700 w-36">Amount (Rs.)</th>
                    </tr>
                  ) : (
                    <tr className="bg-slate-50 border-b border-slate-300">
                      <th className="p-2.5 text-left font-semibold text-slate-700 border-r border-slate-200">
                        Fee Head
                      </th>
                      <th className="p-2.5 text-right font-semibold text-slate-700 border-r border-slate-200 w-32">
                        Installment 1
                      </th>
                      <th className="p-2.5 text-right font-semibold text-slate-700 border-r border-slate-200 w-32">
                        Installment 2
                      </th>
                      <th className="p-2.5 text-right font-semibold text-slate-700 w-32">Total Amount</th>
                    </tr>
                  )}
                </thead>
                <tbody>
                  {breakdownRows.map((row, idx) =>
                    isSpecialReceipt ? (
                      <tr key={idx} className="border-b border-slate-200 hover:bg-slate-50">
                        <td className="p-2.5 border-r border-slate-200">{row.label}</td>
                        <td className="p-2.5 text-right font-mono">{row.total.toFixed(2)}</td>
                      </tr>
                    ) : (
                      <tr key={idx} className="border-b border-slate-200 hover:bg-slate-50">
                        <td className="p-2.5 border-r border-slate-200 font-medium">{row.label}</td>
                        <td className="p-2.5 text-right font-mono border-r border-slate-200">
                          {row.installment1 > 0 ? row.installment1.toFixed(2) : '—'}
                        </td>
                        <td className="p-2.5 text-right font-mono border-r border-slate-200">
                          {row.installment2 > 0 ? row.installment2.toFixed(2) : '—'}
                        </td>
                        <td className="p-2.5 text-right font-mono font-semibold">{row.total.toFixed(2)}</td>
                      </tr>
                    )
                  )}
                  {isSpecialReceipt ? (
                    <tr className="bg-slate-50 font-bold">
                      <td className="p-2.5 text-right border-r border-slate-200">Total Paid</td>
                      <td className="p-2.5 text-right font-mono text-emerald-700">
                        {Number(receipt.amount).toFixed(2)}
                      </td>
                    </tr>
                  ) : (
                    <tr className="bg-slate-50 font-bold">
                      <td className="p-2.5 text-right border-r border-slate-200">Total</td>
                      <td className="p-2.5 text-right font-mono border-r border-slate-200">
                        {totalInst1.toFixed(2)}
                      </td>
                      <td className="p-2.5 text-right font-mono border-r border-slate-200">
                        {totalInst2.toFixed(2)}
                      </td>
                      <td className="p-2.5 text-right font-mono text-blue-700">{grandTotal.toFixed(2)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="bg-[#f7f7f7] px-5 py-3 border-t border-slate-300 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              {onEmail && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onEmail}
                  className="h-8 text-xs px-3 bg-white border-slate-300 text-slate-700 flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Send Email</span>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handlePrint}
                className="h-8 text-xs px-3 bg-white border-slate-300 text-slate-700 flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5 text-slate-700" />
                <span>Print</span>
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => setShowPrintedReceipt(true)}
                className="h-8 text-xs px-4 bg-[#007bff] hover:bg-[#0069d9] text-white font-medium flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>View Receipt</span>
              </Button>
              {isModal && onClose && (
                <Button
                  type="button"
                  size="sm"
                  onClick={onClose}
                  className="h-8 text-xs px-4 bg-[#333] hover:bg-[#222] text-white"
                >
                  Close
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── 2. Printed Receipt Format (Existing SSRS Viewer unchanged) ─────────────
  return (
    <div
      className={
        isModal
          ? 'fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 overflow-y-auto'
          : 'w-full max-w-[960px] mx-auto py-2'
      }
    >
      <div
        className={`bg-[#e8e6df] rounded border border-[#b8b5ab] shadow-2xl flex flex-col w-full ${isModal ? 'max-w-[890px] max-h-[95vh]' : ''
          }`}
      >
        {/* Top Window Title (SSRS style) */}
        <div className="bg-[#f0eee6] px-4 py-2 border-b border-[#cfccc3] flex items-center justify-between select-none">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowPrintedReceipt(false)}
              className="px-2 py-1 rounded text-xs font-medium text-slate-700 bg-white border border-[#c8c5bc] hover:bg-[#dedcd3] flex items-center gap-1 transition"
              title="Back to Receipt Details"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Details</span>
            </button>
            <h2 className="text-[17px] font-semibold text-slate-800 tracking-tight">Receipt Details</h2>
          </div>
          {isModal && onClose && (
            <button
              onClick={onClose}
              className="h-6 w-6 rounded flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-[#dedcd3] transition"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* SSRS / Crystal Reports Classic Toolbar */}
        <div className="bg-[#edebe3] px-3 py-1.5 border-b border-[#c8c5bc] flex items-center flex-wrap gap-2 text-xs text-slate-700 select-none shadow-xs">
          {/* Navigation Controls: |< < [1] of 1 > >| */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled
              className="p-1 text-slate-400 cursor-not-allowed hover:bg-transparent rounded"
              title="First Page"
            >
              <ChevronFirst className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled
              className="p-1 text-slate-400 cursor-not-allowed hover:bg-transparent rounded"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 px-1">
              <input
                type="text"
                readOnly
                value={currentPage}
                className="w-7 h-5 text-center text-xs border border-[#a09e96] bg-white rounded-xs shadow-inner"
              />
              <span className="text-slate-600">of {totalPages}</span>
            </div>
            <button
              type="button"
              disabled
              className="p-1 text-slate-400 cursor-not-allowed hover:bg-transparent rounded"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled
              className="p-1 text-slate-400 cursor-not-allowed hover:bg-transparent rounded"
              title="Last Page"
            >
              <ChevronLast className="w-4 h-4" />
            </button>
          </div>

          <div className="h-4 w-px bg-[#c0bdb4] mx-1" />

          {/* Refresh button */}
          <button
            type="button"
            onClick={onRefresh}
            className="p-1 text-emerald-700 hover:bg-[#dedbd2] rounded transition"
            title="Refresh"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-[#c0bdb4] mx-1" />

          {/* Search: [ ] Find | Next */}
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              placeholder=""
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleFind()}
              className="w-28 h-5 px-1.5 text-xs border border-[#a09e96] bg-white rounded-xs shadow-inner focus:outline-blue-500"
            />
            <button
              type="button"
              onClick={handleFind}
              className="text-[#0055aa] hover:underline text-xs font-medium"
            >
              Find
            </button>
            <span className="text-slate-400">|</span>
            <button
              type="button"
              onClick={handleFind}
              className="text-[#0055aa] hover:underline text-xs font-medium"
            >
              Next
            </button>
          </div>

          <div className="h-4 w-px bg-[#c0bdb4] mx-1" />

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="p-1 text-blue-700 hover:bg-[#dedbd2] rounded flex items-center gap-0.5 transition"
              title="Export Formats (PDF, Excel, Word)"
            >
              <Download className="w-4 h-4" />
              <span className="text-[10px]">▼</span>
            </button>

            {showExportMenu && (
              <div className="absolute left-0 mt-1 w-36 bg-white border border-slate-300 rounded shadow-lg py-1 z-50 text-xs">
                <button
                  type="button"
                  onClick={handleExportPDF}
                  className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center gap-2 text-slate-800"
                >
                  <FileText className="w-3.5 h-3.5 text-red-600" />
                  <span>Export PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center gap-2 text-slate-800"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Export Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="w-full text-left px-3 py-1.5 hover:bg-slate-100 flex items-center gap-2 text-slate-800"
                >
                  <Download className="w-3.5 h-3.5 text-blue-600" />
                  <span>Export CSV</span>
                </button>
              </div>
            )}
          </div>

          {/* Print button */}
          <button
            type="button"
            onClick={handlePrint}
            className="p-1 text-slate-800 hover:bg-[#dedbd2] rounded transition"
            title="Print Receipt"
          >
            <Printer className="w-4 h-4" />
          </button>

          {/* Email button */}
          {onEmail && (
            <button
              type="button"
              onClick={onEmail}
              className="p-1 text-emerald-700 hover:bg-[#dedbd2] rounded transition ml-auto"
              title="Email Receipt to Parent"
            >
              <Mail className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Gray Viewer Canvas */}
        <div className="p-4 sm:p-6 overflow-y-auto bg-[#ece9d8] flex justify-center">
          {/* Printable White Sheet matching uploaded screenshot */}
          <div
            ref={sheetRef}
            className="receipt-paper bg-white border border-[#777] p-6 sm:p-8 w-full max-w-[780px] shadow-md text-slate-900 font-sans text-xs leading-normal"
          >
            {/* Header: Suryadhi Learning Logo + RECEIPT + Company Details Box */}
            <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
              {/* Suryadhi Learning Logo Box */}
              <div className="w-[210px] bg-white shrink-0 py-1">
                <img
                  src={suryadhiLogo}
                  alt="Suryadhi Learning Private Limited"
                  className="h-14 w-auto object-contain"
                />
              </div>

              {/* Bold RECEIPT Title */}
              <div className="self-center sm:self-auto text-center sm:pt-3">
                <h1 className="text-xl sm:text-2xl font-black tracking-widest text-slate-900 text-center max-w-[340px]">
                  {receiptTitle}
                </h1>
              </div>

              {/* Company Details Box */}
              <div className="border border-slate-900 p-2.5 text-[11px] leading-snug w-full sm:w-[280px] text-slate-800">
                <div className="font-bold text-[11.5px] text-slate-900">
                  Suryadhi Learning Private Limited
                </div>
                <div className="mt-1 text-[10.5px] text-slate-700">
                  51, Keshar Nagar, Nakane Road,<br />
                  Deopur, Dhule, Maharashtra – 424002
                </div>
                <div className="mt-1 text-[10.5px]">
                  <strong>Email:</strong> Info@suryadhi-learning.com
                </div>
                <div className="mt-0.5 text-[10.5px]">
                  <strong>Mobile:</strong> 7507791135, 02562 275135
                </div>
              </div>
            </div>

            {/* Receipt No & Date Row */}
            <div className="flex justify-between items-center mt-6 text-xs text-slate-900">
              <div className="flex items-center gap-2">
                <span className="font-bold">Receipt No.:</span>
                <span className="border border-slate-800 px-3 py-0.5 font-mono font-bold text-[12.5px] bg-[#f8f8f8]">
                  {receipt.receiptNumber}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">Date:</span>
                <span className="font-medium text-[12.5px]">{dateFormatted}</span>
              </div>
            </div>

            {/* Statement block matching screenshot lines */}
            <div className="mt-6 space-y-3.5 text-xs text-slate-800 leading-loose">
              <div className="flex items-baseline flex-wrap gap-x-2">
                <span className="text-slate-800">Received with thanks from</span>
                <span className="font-bold border-b border-slate-800 flex-1 pb-0.5 uppercase tracking-wide min-w-[200px]">
                  {parentName}
                </span>
              </div>

              <div className="flex items-baseline flex-wrap gap-x-2">
                <span className="text-slate-800">on behalf of</span>
                <span className="font-semibold">{genderPrefix}</span>
                <span className="font-bold border-b border-slate-800 flex-1 pb-0.5 uppercase tracking-wide min-w-[200px]">
                  {data.studentName}
                </span>
              </div>

              <div className="flex items-baseline flex-wrap gap-x-2">
                <span className="text-slate-800">the sum of Rs.</span>
                <span className="font-bold px-2 py-0.5 border-b border-slate-800 font-mono text-[12.5px] min-w-[70px] text-center">
                  {receipt.amount}
                </span>
                <span className="text-slate-800">Rupees (</span>
                <span className="font-bold border-b border-slate-800 flex-1 pb-0.5 min-w-[180px]">
                  {words}
                </span>
                <span>)</span>
              </div>

              <div className="flex items-baseline flex-wrap gap-x-2">
                <span className="text-slate-800">vide Cash / Cheque / DD / No.</span>
                <span className="font-bold border-b border-slate-800 pb-0.5 px-3 min-w-[90px] text-center">
                  {receipt.chequeNumber ? `Cheque No. ${receipt.chequeNumber}` : receipt.paymentMode}
                </span>
                <span className="text-slate-800">dated</span>
                <span className="font-bold border-b border-slate-800 pb-0.5 px-3 min-w-[90px] text-center">
                  {chequeDateFormatted}
                </span>
                <span className="text-slate-800">
                  towards full/part payment of the total course fee as mentioned below
                </span>
              </div>
            </div>

            {/* Two Side-by-Side Tables */}
            <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1.55fr_0.85fr] gap-4 text-xs">
              {/* Left Table: Fee Breakdown */}
              {isSpecialReceipt ? (
                <table className="w-full border-collapse border border-slate-700 text-xs">
                  <thead>
                    <tr className="bg-[#f2f2f2] font-bold text-slate-900">
                      <th className="border border-slate-700 p-2 text-left">
                        Fees for Academic year {data.academicYear || 'April 2026 to March 2027'}
                      </th>
                      <th className="border border-slate-700 p-2 text-right w-24">Amount Rs.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {breakdownRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="border border-slate-700 p-2 text-slate-800">
                          {row.label}
                        </td>
                        <td className="border border-slate-700 p-2 text-right font-mono font-medium">
                          {row.total.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                    <tr className="font-bold bg-[#fafafa] text-slate-900">
                      <td className="border border-slate-700 p-2 text-right">Total</td>
                      <td className="border border-slate-700 p-2 text-right font-mono">{Number(receipt.amount).toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <table className="w-full border-collapse border border-slate-700 text-xs">
                  <thead>
                    <tr className="bg-[#f2f2f2] font-bold text-slate-900">
                      <th className="border border-slate-700 p-2 text-left">
                        Fees for Academic year {data.academicYear || 'April 2026 to March 2027'}
                      </th>
                      <th className="border border-slate-700 p-2 text-right w-24">Installment 1</th>
                      <th className="border border-slate-700 p-2 text-right w-24">Installment 2</th>
                      <th className="border border-slate-700 p-2 text-right w-24">Total Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {breakdownRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="border border-slate-700 p-2 text-slate-800 font-medium">
                          {row.label}
                        </td>
                        <td className="border border-slate-700 p-2 text-right font-mono">
                          {row.installment1 > 0 ? row.installment1.toFixed(2) : '—'}
                        </td>
                        <td className="border border-slate-700 p-2 text-right font-mono">
                          {row.installment2 > 0 ? row.installment2.toFixed(2) : '—'}
                        </td>
                        <td className="border border-slate-700 p-2 text-right font-mono font-semibold">
                          {row.total.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                    <tr className="font-bold bg-[#fafafa] text-slate-900">
                      <td className="border border-slate-700 p-2 text-right">Total</td>
                      <td className="border border-slate-700 p-2 text-right font-mono">
                        {breakdownRows.reduce((s, r) => s + r.installment1, 0).toFixed(2)}
                      </td>
                      <td className="border border-slate-700 p-2 text-right font-mono">
                        {breakdownRows.reduce((s, r) => s + r.installment2, 0).toFixed(2)}
                      </td>
                      <td className="border border-slate-700 p-2 text-right font-mono text-blue-700">
                        {breakdownRows.reduce((s, r) => s + r.total, 0).toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}

              {/* Right Table: Invoice Meta */}
              <table className="w-full border-collapse border border-slate-700 text-xs">
                <tbody>
                  <tr>
                    <td className="border border-slate-700 p-2 font-bold text-slate-800 w-28 bg-[#f9f9f9]">
                      Invoice No.
                    </td>
                    <td className="border border-slate-700 p-2 text-right font-mono font-medium">
                      {formatInvoiceNumber(data.invoiceNumber)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-700 p-2 font-bold text-slate-800 bg-[#f9f9f9]">
                      Invoice Date
                    </td>
                    <td className="border border-slate-700 p-2 text-right font-medium">{dateFormatted}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-700 p-2 font-bold text-slate-800 bg-[#f9f9f9]">
                      Programme
                    </td>
                    <td className="border border-slate-700 p-2 text-right font-medium">{data.program}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-700 p-2 font-bold text-slate-800 bg-[#f9f9f9]">
                      Batch
                    </td>
                    <td className="border border-slate-700 p-2 text-right font-medium">
                      {data.batch || 'Morning Shift'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Signatures Row */}
            <div className="mt-8 flex justify-between items-center text-xs text-slate-900 font-bold px-2">
              <div>Cheque / DD subject to realisation</div>
              <div>Accountant</div>
            </div>

            {/* Computer Generated Disclaimer */}
            <div className="mt-4 text-[11px] font-bold text-slate-800">
              *This is a computer generated receipt does not require signature.
            </div>

            {/* Terms & Conditions */}
            <div className="mt-3 pt-3 border-t border-slate-400 text-[10px] leading-relaxed text-slate-800">
              <div className="font-bold text-slate-900 text-[10.5px] mb-1 uppercase tracking-wide">
                TERMS & CONDITIONS
              </div>
              <div className="space-y-0.5">
                <p>
                  All payments shall be made strictly by a/c payee local cheque or demand draft only NO CASH
                  PAYMENTS SHALL BE ACCEPTED.
                </p>
                <p>All fee once paid shall not be refunded under any circumstances.</p>
                <p>
                  Fees and other amount shall be paid in accordance with the fee structure issued and
                  authorized by Suryadhi
                </p>
                <p>(The copy of which is available at the Suryadhi Preschool).</p>
                <p>
                  Please ensure that you keep the fee receipts safely so that the same can be produced as and
                  when required.
                </p>
                <p>In case of cheque dishonour,penalty of Rs.500/- shall be charged.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

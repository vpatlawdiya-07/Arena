import { Platform, Share } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { AttendanceRecord, GymSettings, Member, Payment } from '../types';
import { formatCurrency, formatShortDate, formatTime } from './format';

function escapeHtml(raw: string | number | null | undefined): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function csvCell(raw: string | number | null | undefined): string {
  const s = String(raw ?? '');
  const safe = /^[=@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function buildCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const lines = [headers.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvCell).join(','));
  }
  return lines.join('\r\n');
}

async function saveAndShareCsv(fileName: string, csv: string): Promise<{ ok: boolean; error?: string }> {
  try {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return { ok: true };
    }

    const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
    if (!baseDir) {
      return { ok: false, error: 'Local storage directory unavailable.' };
    }
    const fileUri = `${baseDir}${fileName}`;
    await FileSystem.writeAsStringAsync(fileUri, csv, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/csv',
        UTI: 'public.comma-separated-values-text',
        dialogTitle: `Export ${fileName}`,
      });
    } else {
      await Share.share({ message: csv, title: fileName });
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to export CSV file.';
    return { ok: false, error: message };
  }
}

export async function exportReceiptPdf(args: {
  payment: Payment;
  member: Member | null;
  settings: GymSettings;
}): Promise<{ ok: boolean; error?: string }> {
  const { payment, member, settings } = args;
  const currency = settings.currencySymbol || '₹';
  const hasDue = Boolean(member && member.balanceDue > 0);
  const statusLabel = hasDue ? 'PARTIAL PAYMENT' : 'PAID IN FULL';
  const statusColor = hasDue ? '#D97706' : '#16A34A';
  const statusBg = hasDue ? '#FEF3C7' : '#DCFCE7';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(payment.receiptNo)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0F172A; margin: 0; padding: 32px; background: #FFFFFF; }
    .card { max-width: 640px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 16px; overflow: hidden; }
    .header { background: #090D12; color: #F8FAFC; padding: 28px 32px; display: flex; justify-content: space-between; align-items: flex-start; }
    .org { font-size: 24px; font-weight: 800; color: #B8F21D; margin: 0 0 4px; }
    .tagline { font-size: 12px; color: #94A3B8; margin: 0; }
    .contact { font-size: 11px; color: #CBD5E1; margin-top: 10px; line-height: 1.5; }
    .receipt-meta { text-align: right; }
    .receipt-tag { font-size: 11px; text-transform: uppercase; letter-spacing: 1.2px; color: #94A3B8; }
    .receipt-no { font-size: 15px; font-weight: 700; color: #FFFFFF; margin-top: 4px; }
    .badge { display: inline-block; margin-top: 10px; padding: 4px 10px; border-radius: 999px; font-size: 10px; font-weight: 800; letter-spacing: 0.6px; color: ${statusColor}; background: ${statusBg}; }
    .body { padding: 28px 32px; }
    .amount-box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px 20px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
    .amount-label { font-size: 12px; color: #64748B; font-weight: 600; text-transform: uppercase; }
    .amount-value { font-size: 30px; font-weight: 900; color: #090D12; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 10px 0; border-bottom: 1px solid #F1F5F9; font-size: 13px; }
    td.label { color: #64748B; width: 42%; }
    td.val { color: #0F172A; font-weight: 600; text-align: right; }
    .due-val { color: #D97706; font-weight: 800; }
    .footer { padding: 18px 32px; background: #F8FAFC; border-top: 1px solid #E2E8F0; font-size: 11px; color: #64748B; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="org">${escapeHtml(settings.gymName)}</div>
        ${settings.tagline ? `<div class="tagline">${escapeHtml(settings.tagline)}</div>` : ''}
        <div class="contact">
          ${settings.address ? `${escapeHtml(settings.address)}<br/>` : ''}
          ${settings.phone ? `${escapeHtml(settings.phone)}` : ''}${settings.phone && settings.email ? ' • ' : ''}${settings.email ? `${escapeHtml(settings.email)}` : ''}
          ${settings.gstNumber ? `<br/>GST / Tax ID: ${escapeHtml(settings.gstNumber)}` : ''}
        </div>
      </div>
      <div class="receipt-meta">
        <div class="receipt-tag">Payment Receipt</div>
        <div class="receipt-no">${escapeHtml(payment.receiptNo)}</div>
        <div class="badge">${statusLabel}</div>
      </div>
    </div>
    <div class="body">
      <div class="amount-box">
        <div>
          <div class="amount-label">Amount Received</div>
          <div style="font-size:12px;color:#475569;margin-top:4px;">${escapeHtml(formatShortDate(payment.paidAt))}, ${escapeHtml(formatTime(payment.paidAt))}</div>
        </div>
        <div class="amount-value">${escapeHtml(formatCurrency(payment.amount, currency))}</div>
      </div>
      <table>
        <tr><td class="label">Member Name</td><td class="val">${escapeHtml(member?.fullName || 'Member')}</td></tr>
        <tr><td class="label">Member ID</td><td class="val">${escapeHtml(member?.memberCode || '—')}</td></tr>
        ${member?.phone ? `<tr><td class="label">Phone</td><td class="val">${escapeHtml(member.phone)}</td></tr>` : ''}
        ${member?.planName ? `<tr><td class="label">Membership Plan</td><td class="val">${escapeHtml(member.planName)}</td></tr>` : ''}
        <tr><td class="label">Payment Type</td><td class="val">${escapeHtml(payment.paymentType.replace('_', ' ').toUpperCase())}</td></tr>
        <tr><td class="label">Payment Method</td><td class="val">${escapeHtml(payment.paymentMethod)}</td></tr>
        ${payment.discount > 0 ? `<tr><td class="label">Discount Applied</td><td class="val">${escapeHtml(formatCurrency(payment.discount, currency))}</td></tr>` : ''}
        <tr><td class="label">Balance Remaining</td><td class="val ${hasDue ? 'due-val' : ''}">${hasDue && member ? escapeHtml(formatCurrency(member.balanceDue, currency)) : 'Nil'}</td></tr>
        ${payment.notes ? `<tr><td class="label">Notes</td><td class="val">${escapeHtml(payment.notes)}</td></tr>` : ''}
      </table>
    </div>
    <div class="footer">
      <span>Thank you for training with ${escapeHtml(settings.gymName)}!</span>
      <span>Powered by Arena</span>
    </div>
  </div>
</body>
</html>`;

  try {
    if (Platform.OS === 'web') {
      await Print.printAsync({ html });
      return { ok: true };
    }
    const { uri } = await Print.printToFileAsync({ html });
    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      return { ok: false, error: 'PDF sharing is not available on this device.' };
    }
    await Sharing.shareAsync(uri, {
      UTI: '.pdf',
      mimeType: 'application/pdf',
      dialogTitle: `Receipt ${payment.receiptNo}`,
    });
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate PDF receipt.';
    return { ok: false, error: message };
  }
}

export async function exportMembersCsv(members: Member[]): Promise<{ ok: boolean; error?: string }> {
  const headers = [
    'Member Code',
    'Full Name',
    'Phone',
    'Email',
    'Gender',
    'Status',
    'Plan',
    'Joined Date',
    'Plan Start',
    'Plan End',
    'Total Fee',
    'Amount Paid',
    'Balance Due',
    'Due Date',
    'Goal',
  ];
  const rows = members.map((m) => [
    m.memberCode,
    m.fullName,
    m.phone,
    m.email,
    m.gender,
    m.status,
    m.planName,
    m.joinedDate,
    m.planStartDate,
    m.planEndDate,
    m.totalFee,
    m.amountPaid,
    m.balanceDue,
    m.dueDate || '',
    m.goal,
  ]);
  const stamp = new Date().toISOString().slice(0, 10);
  return saveAndShareCsv(`arena-members-${stamp}.csv`, buildCsv(headers, rows));
}

export async function exportPaymentsCsv(
  payments: Payment[],
  members: Member[]
): Promise<{ ok: boolean; error?: string }> {
  const byId = new Map(members.map((m) => [m.id, m]));
  const headers = [
    'Receipt No',
    'Date',
    'Member Code',
    'Member Name',
    'Type',
    'Method',
    'Amount',
    'Discount',
    'Notes',
  ];
  const rows = payments.map((p) => {
    const m = byId.get(p.memberId);
    return [
      p.receiptNo,
      p.paidAt,
      m?.memberCode || '',
      m?.fullName || 'Member',
      p.paymentType,
      p.paymentMethod,
      p.amount,
      p.discount,
      p.notes,
    ];
  });
  const stamp = new Date().toISOString().slice(0, 10);
  return saveAndShareCsv(`arena-payments-${stamp}.csv`, buildCsv(headers, rows));
}

export async function exportAttendanceCsv(
  attendance: AttendanceRecord[],
  members: Member[]
): Promise<{ ok: boolean; error?: string }> {
  const byId = new Map(members.map((m) => [m.id, m]));
  const headers = [
    'Date',
    'Member Code',
    'Member Name',
    'Method',
    'Check In',
    'Check Out',
    'Notes',
  ];
  const rows = attendance.map((a) => {
    const m = byId.get(a.memberId);
    return [
      a.attendanceDate,
      m?.memberCode || '',
      m?.fullName || 'Member',
      a.method,
      a.checkInAt,
      a.checkOutAt || '',
      a.notes,
    ];
  });
  const stamp = new Date().toISOString().slice(0, 10);
  return saveAndShareCsv(`arena-attendance-${stamp}.csv`, buildCsv(headers, rows));
}

import { DerivedMemberStatus, Member } from '../types';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function daysBetweenToday(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  const rounded = Math.round(amount || 0);
  return `${symbol}${rounded.toLocaleString('en-IN')}`;
}

export function formatShortDate(dateISO?: string | null): string {
  if (!dateISO) return '—';
  const clean = dateISO.includes('T') ? dateISO.slice(0, 10) : dateISO;
  const [y, m, d] = clean.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[m - 1]} ${y}`;
}

export function formatTime(isoString?: string | null): string {
  if (!isoString) return '—';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'GM';
}

export function deriveMemberStatus(member: Member, reminderDays = 7): DerivedMemberStatus {
  if (member.status === 'frozen') return 'frozen';
  if (member.status === 'inactive') return 'inactive';
  const daysLeft = daysBetweenToday(member.planEndDate);
  if (daysLeft < 0 || member.status === 'expired') return 'expired';
  if (daysLeft <= reminderDays) return 'expiring';
  return 'active';
}

export function formatDaysLeftLabel(planEndDate: string): string {
  const d = daysBetweenToday(planEndDate);
  if (d < 0) return `${Math.abs(d)}d expired`;
  if (d === 0) return 'Expires today';
  if (d === 1) return '1 day left';
  return `${d} days left`;
}

export function sanitizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildReminderMessage(
  member: Member,
  gymName: string,
  currencySymbol: string,
  reason: 'expiry' | 'expired' | 'due'
): string {
  if (reason === 'due' && member.balanceDue > 0) {
    return `Hi ${member.fullName}, this is a gentle reminder from ${gymName}. Your pending membership fee balance of ${formatCurrency(
      member.balanceDue,
      currencySymbol
    )} is due${member.dueDate ? ` on ${formatShortDate(member.dueDate)}` : ''}. Please clear it at the front desk during your next visit. Thank you!`;
  }
  if (reason === 'expired') {
    return `Hi ${member.fullName}, your ${member.planName} membership at ${gymName} expired on ${formatShortDate(
      member.planEndDate
    )}. Renew today to keep your fitness streak going!`;
  }
  return `Hi ${member.fullName}, your ${member.planName} membership at ${gymName} expires on ${formatShortDate(
    member.planEndDate
  )} (${formatDaysLeftLabel(member.planEndDate)}). Renew early at the desk to avoid any break in access!`;
}

export function generateMemberCode(existingCodesOrCount: string[] | number): string {
  if (typeof existingCodesOrCount === 'number') {
    return `AR-${String(existingCodesOrCount + 101).padStart(4, '0')}`;
  }
  let maxNum = 100;
  for (const code of existingCodesOrCount) {
    const match = code.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `AR-${String(maxNum + 1).padStart(4, '0')}`;
}

export function generateReceiptNo(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RCP-${y}${m}${d}-${rand}`;
}

export function makeId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

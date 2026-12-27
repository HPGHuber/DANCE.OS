import type { BridgeBooking, EventDoc, FinanceEntryDoc } from '../types';

export interface UnifiedLedgerRow {
  id: string;
  date: string;
  source: 'NECO Bridge' | 'Manuell (DANCE OS)';
  kind: 'income' | 'expense';
  currency: 'EUR' | 'NECO';
  amount: number;
  category: string;
  label: string;
  eventName: string;
  receiptRef: string;
  paymentRail: string;
}

export interface UnifiedFinanceTotals {
  eurIncomeBridge: number;
  eurIncomeManual: number;
  eurIncomeTotal: number;
  eurExpenseTotal: number;
  eurNet: number;
  necoIncomeBridge: number;
  necoIncomeManual: number;
  necoIncomeTotal: number;
  necoExpenseTotal: number;
  necoNet: number;
  paidBookingsCount: number;
  rows: UnifiedLedgerRow[];
}

export function formatEur(amount: number): string {
  return (
    Number(amount || 0).toLocaleString('de-DE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + ' €'
  );
}

export function formatNeco(amount: number): string {
  return (
    Number(amount || 0).toLocaleString('de-DE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + ' NECO'
  );
}

/**
 * Combines paid Bridge bookings and manual DANCE OS entries into one unified ledger,
 * strictly separating EUR and NECO balances and accounting columns.
 */
export function buildUnifiedFinanceSummary(
  bookings: BridgeBooking[],
  manualEntries: FinanceEntryDoc[],
  events: EventDoc[],
): UnifiedFinanceTotals {
  const eventMap = new Map(events.map((e) => [e.id, e.name]));
  const rows: UnifiedLedgerRow[] = [];

  let eurIncomeBridge = 0;
  let necoIncomeBridge = 0;
  const paidBookings = bookings.filter((b) => b.status === 'paid');

  for (const b of paidBookings) {
    const eurAmt = Number(b.eurToOrganizer ?? b.totalEur ?? 0);
    const necoAmt = Number(b.necoAmount ?? 0);
    const bookingDate = (b.createdAt || '').slice(0, 10) || new Date().toISOString().slice(0, 10);

    if (eurAmt > 0) {
      eurIncomeBridge += eurAmt;
      rows.push({
        id: `bridge-eur-${b.bookingId}`,
        date: bookingDate,
        source: 'NECO Bridge',
        kind: 'income',
        currency: 'EUR',
        amount: eurAmt,
        category: 'Ticketverkauf (EUR)',
        label: `Ticket ${b.ticketCode} · ${b.guestName}`,
        eventName: b.eventTitle || '–',
        receiptRef: b.ticketCode || b.bookingId,
        paymentRail: b.paymentMode || 'sepa_wero_direct',
      });
    }

    if (necoAmt > 0) {
      necoIncomeBridge += necoAmt;
      rows.push({
        id: `bridge-neco-${b.bookingId}`,
        date: bookingDate,
        source: 'NECO Bridge',
        kind: 'income',
        currency: 'NECO',
        amount: necoAmt,
        category: 'Ticketverkauf (NECO 1:1)',
        label: `Ticket ${b.ticketCode} · ${b.guestName}`,
        eventName: b.eventTitle || '–',
        receiptRef: b.ticketCode || b.bookingId,
        paymentRail: b.paymentMode || 'neco_community',
      });
    }
  }

  let eurIncomeManual = 0;
  let eurExpenseTotal = 0;
  let necoIncomeManual = 0;
  let necoExpenseTotal = 0;

  for (const entry of manualEntries) {
    const amt = Math.abs(Number(entry.amount || 0));
    if (entry.currency === 'EUR') {
      if (entry.kind === 'income') eurIncomeManual += amt;
      else eurExpenseTotal += amt;
    } else {
      if (entry.kind === 'income') necoIncomeManual += amt;
      else necoExpenseTotal += amt;
    }

    rows.push({
      id: `manual-${entry.id}`,
      date: entry.date,
      source: 'Manuell (DANCE OS)',
      kind: entry.kind,
      currency: entry.currency,
      amount: amt,
      category: entry.category || 'Sonstiges',
      label: entry.label,
      eventName: entry.eventId ? eventMap.get(entry.eventId) ?? '–' : 'Allgemein',
      receiptRef: entry.receiptRef || '–',
      paymentRail: entry.currency === 'NECO' ? 'NECO 1:1' : 'EUR Konto/Kasse',
    });
  }

  rows.sort((a, b) => b.date.localeCompare(a.date));

  const eurIncomeTotal = eurIncomeBridge + eurIncomeManual;
  const necoIncomeTotal = necoIncomeBridge + necoIncomeManual;

  return {
    eurIncomeBridge,
    eurIncomeManual,
    eurIncomeTotal,
    eurExpenseTotal,
    eurNet: eurIncomeTotal - eurExpenseTotal,
    necoIncomeBridge,
    necoIncomeManual,
    necoIncomeTotal,
    necoExpenseTotal,
    necoNet: necoIncomeTotal - necoExpenseTotal,
    paidBookingsCount: paidBookings.length,
    rows,
  };
}

function csvCell(value: string | number): string {
  const s = String(value ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

function formatDecimalDE(n: number): string {
  return Number(n || 0).toFixed(2).replace('.', ',');
}

/**
 * Generates a DATEV/Excel-compatible UTF-8 BOM semicolon CSV combining Bridge + manual entries,
 * with explicit separate columns for EUR and NECO so currencies are never mixed.
 */
export function generateUnifiedDatevCsv(
  orgName: string,
  orgHandle: string,
  summary: UnifiedFinanceTotals,
): string {
  const headers = [
    'Datum',
    'Organisation',
    'Handle',
    'Quelle',
    'Buchungsart',
    'Kategorie',
    'Beschreibung',
    'Event',
    'Belegnummer',
    'Zahlungsweg',
    'Währung',
    'Soll/Haben',
    'Betrag_EUR',
    'Betrag_NECO',
  ];

  const lines = [headers.map(csvCell).join(';')];

  for (const r of summary.rows) {
    const signed = r.kind === 'income' ? r.amount : -r.amount;
    const betragEur = r.currency === 'EUR' ? formatDecimalDE(signed) : '0,00';
    const betragNeco = r.currency === 'NECO' ? formatDecimalDE(signed) : '0,00';
    lines.push(
      [
        r.date,
        orgName,
        `@${orgHandle}`,
        r.source,
        r.kind === 'income' ? 'Einnahme' : 'Ausgabe',
        r.category,
        r.label,
        r.eventName,
        r.receiptRef,
        r.paymentRail,
        r.currency,
        r.kind === 'income' ? 'H' : 'S',
        betragEur,
        betragNeco,
      ]
        .map(csvCell)
        .join(';'),
    );
  }

  // Summary footer rows separated cleanly by currency
  lines.push('');
  lines.push(
    [
      '',
      orgName,
      `@${orgHandle}`,
      'SUMME',
      'Netto-Saldo EUR',
      'Gesamtbilanz EUR',
      'Alle EUR-Einnahmen minus EUR-Ausgaben',
      '',
      '',
      'EUR',
      'EUR',
      summary.eurNet >= 0 ? 'H' : 'S',
      formatDecimalDE(summary.eurNet),
      '0,00',
    ]
      .map(csvCell)
      .join(';'),
  );
  lines.push(
    [
      '',
      orgName,
      `@${orgHandle}`,
      'SUMME',
      'Netto-Saldo NECO',
      'Gesamtbilanz NECO',
      'Alle NECO-Einnahmen minus NECO-Ausgaben (getrennt von EUR)',
      '',
      '',
      'NECO',
      'NECO',
      summary.necoNet >= 0 ? 'H' : 'S',
      '0,00',
      formatDecimalDE(summary.necoNet),
    ]
      .map(csvCell)
      .join(';'),
  );

  return '\uFEFF' + lines.join('\r\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

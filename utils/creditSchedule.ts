export type CreditPaymentFrequency = 'mensual' | 'trimestral' | 'semestral';

export interface CreditScheduleRow {
  numCuota: number;
  fechaVencimiento: string;
  saldoInicial: number;
  cuota: number;
  interes: number;
  amortizacion: number;
}

export interface CreditScheduleResult {
  rows: CreditScheduleRow[];
  periodicPayment: number;
  totalPayment: number;
  totalInterest: number;
  totalAmortization: number;
}

const roundMoney = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

function monthsPerPayment(frequency: CreditPaymentFrequency): number {
  switch (frequency) {
    case 'trimestral':
      return 3;
    case 'semestral':
      return 6;
    default:
      return 1;
  }
}

function addMonthsClamped(date: Date, months: number): Date {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  const target = new Date(y, m + months, 1, 12, 0, 0);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d, lastDay));
  return target;
}

function subtractMonthsClamped(date: Date, months: number): Date {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  const target = new Date(y, m - months, 1, 12, 0, 0);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d, lastDay));
  return target;
}

function formatDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear()).slice(-2);
  return `${day}/${month}/${year}`;
}

export function generateCreditSchedule(
  price: number,
  initialPayment: number,
  annualRate: number,
  termMonths: number,
  frequency: CreditPaymentFrequency,
  firstPaymentDate: Date,
  initialPaymentDate?: Date,
): CreditScheduleResult | null {
  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isFinite(initialPayment) ||
    initialPayment < 0 ||
    initialPayment > price ||
    !Number.isFinite(annualRate) ||
    annualRate < 0 ||
    !Number.isInteger(termMonths) ||
    termMonths <= 0 ||
    termMonths > 1200 ||
    Number.isNaN(firstPaymentDate.getTime())
  ) {
    return null;
  }

  const stepMonths = monthsPerPayment(frequency);
  const paymentCount = Math.ceil(termMonths / stepMonths);
  const roundedPrice = roundMoney(price);
  const roundedInitial = roundMoney(initialPayment);
  const financedBalance = roundMoney(Math.max(0, roundedPrice - roundedInitial));
  const periodRates: number[] = [];
  let accumulation = 1;
  let annuityFactor = 0;

  for (let period = 1; period <= paymentCount; period++) {
    const elapsedMonths = Math.min(period * stepMonths, termMonths);
    const previousElapsedMonths = Math.min((period - 1) * stepMonths, termMonths);
    const periodMonths = elapsedMonths - previousElapsedMonths;
    const periodRate = Math.pow(1 + annualRate / 100, periodMonths / 12) - 1;
    if (!Number.isFinite(periodRate)) return null;

    periodRates.push(periodRate);
    accumulation *= 1 + periodRate;
    if (!Number.isFinite(accumulation) || accumulation <= 0) return null;
    annuityFactor += 1 / accumulation;
  }

  if (!Number.isFinite(annuityFactor) || annuityFactor <= 0) return null;
  const periodicPayment = roundMoney(financedBalance / annuityFactor);

  // Cuota 0 representa la fecha de compra o inicio del crédito.
  // Si no se especifica fecha de compra, se calcula retrocediendo exactamente un período desde la fecha del primer pago.
  const fechaCompra = initialPaymentDate && !Number.isNaN(initialPaymentDate.getTime())
    ? initialPaymentDate
    : subtractMonthsClamped(firstPaymentDate, stepMonths);

  const rows: CreditScheduleRow[] = [{
    numCuota: 0,
    fechaVencimiento: formatDate(fechaCompra),
    saldoInicial: roundedPrice,
    cuota: roundedInitial,
    interes: 0,
    amortizacion: roundedInitial,
  }];

  let balance = financedBalance;
  let totalPayment = roundedInitial;
  let totalInterest = 0;
  let totalAmortization = roundedInitial;

  for (let period = 1; period <= paymentCount; period++) {
    const elapsedMonths = Math.min((period - 1) * stepMonths, termMonths);
    const balanceAtStart = balance;
    const interest = roundMoney(balanceAtStart * periodRates[period - 1]);
    let amortization = roundMoney(Math.max(0, periodicPayment - interest));
    let payment = periodicPayment;

    if (period === paymentCount || amortization > balanceAtStart) {
      amortization = balanceAtStart;
      payment = roundMoney(amortization + interest);
    }

    balance = roundMoney(Math.max(0, balanceAtStart - amortization));
    rows.push({
      numCuota: period,
      fechaVencimiento: formatDate(addMonthsClamped(firstPaymentDate, elapsedMonths)),
      saldoInicial: balanceAtStart,
      cuota: payment,
      interes: interest,
      amortizacion: amortization,
    });

    totalPayment = roundMoney(totalPayment + payment);
    totalInterest = roundMoney(totalInterest + interest);
    totalAmortization = roundMoney(totalAmortization + amortization);
  }

  return {
    rows,
    periodicPayment,
    totalPayment,
    totalInterest,
    totalAmortization,
  };
}

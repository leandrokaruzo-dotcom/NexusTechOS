import { Receipt, PartialPayment } from '../types';

export interface InstallmentCalculationResult {
  totalAmount: number;
  downPayment: number;
  financedBalance: number;
  installmentsCount: number;
  installmentAmount: number;
  totalSum: number;
  isExact: boolean;
}

/**
 * Calculates installment plan considering down payment (entrada).
 * Rule:
 * valorTotal = valor da venda
 * entrada = valor recebido como entrada
 * saldoParcelado = Math.max(0, valorTotal - entrada)
 * valorParcela = saldoParcelado / quantidadeParcelas
 * 
 * Exemplo:
 * Venda = R$ 1.300
 * Entrada = R$ 300
 * Parcelas = 2
 * => Saldo a receber = R$ 1.000, 2 parcelas de R$ 500
 */
export function calculateInstallmentPlan(
  totalAmount: number,
  downPayment: number = 0,
  installmentsCount: number = 1
): InstallmentCalculationResult {
  const safeTotal = Math.max(0, Number(totalAmount) || 0);
  const safeDown = Math.max(0, Math.min(safeTotal, Number(downPayment) || 0));
  const financedBalance = Math.max(0, Math.round((safeTotal - safeDown) * 100) / 100);
  const count = Math.max(1, Math.floor(installmentsCount || 1));

  if (financedBalance <= 0 || count <= 1) {
    return {
      totalAmount: safeTotal,
      downPayment: safeDown,
      financedBalance,
      installmentsCount: 1,
      installmentAmount: financedBalance > 0 ? financedBalance : 0,
      totalSum: safeTotal,
      isExact: true
    };
  }

  const rawInstallment = financedBalance / count;
  const roundedInstallment = Math.round(rawInstallment * 100) / 100;
  const totalSum = Math.round((safeDown + (roundedInstallment * count)) * 100) / 100;

  return {
    totalAmount: safeTotal,
    downPayment: safeDown,
    financedBalance,
    installmentsCount: count,
    installmentAmount: roundedInstallment,
    totalSum,
    isExact: Math.abs(totalSum - safeTotal) < 0.01
  };
}

export type DerivedFinancialStatus = 'A_RECEBER' | 'PARCIALMENTE_PAGA' | 'QUITADA' | 'EM_ATRASO';

export interface FinancialStatusInfo {
  status: DerivedFinancialStatus;
  label: string;
  isPaid: boolean;
  totalReceived: number;
  balanceDue: number;
  isOverdue: boolean;
}

/**
 * Calculates derived financial status based on total received vs total amount.
 * - recebidoTotal <= 0 => A RECEBER
 * - recebidoTotal > 0 && recebidoTotal < valorTotal => PARCIALMENTE PAGA
 * - recebidoTotal >= valorTotal => QUITADA
 * - vencimento expirado && saldo > 0 => EM ATRASO
 */
export function getDerivedFinancialStatus(
  totalAmount: number,
  totalReceived: number,
  dueDate?: string
): FinancialStatusInfo {
  const safeTotal = Math.max(0, Number(totalAmount) || 0);
  const safeReceived = Math.max(0, Number(totalReceived) || 0);
  const balanceDue = Math.max(0, Math.round((safeTotal - safeReceived) * 100) / 100);

  if (balanceDue <= 0.009) {
    return {
      status: 'QUITADA',
      label: 'Quitada',
      isPaid: true,
      totalReceived: safeTotal,
      balanceDue: 0,
      isOverdue: false
    };
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const isOverdue = Boolean(dueDate && dueDate < todayStr);

  if (isOverdue) {
    return {
      status: 'EM_ATRASO',
      label: 'Em Atraso',
      isPaid: false,
      totalReceived: safeReceived,
      balanceDue,
      isOverdue: true
    };
  }

  if (safeReceived > 0.009) {
    return {
      status: 'PARCIALMENTE_PAGA',
      label: 'Parcialmente Paga',
      isPaid: false,
      totalReceived: safeReceived,
      balanceDue,
      isOverdue: false
    };
  }

  return {
    status: 'A_RECEBER',
    label: 'A Receber',
    isPaid: false,
    totalReceived: 0,
    balanceDue: safeTotal,
    isOverdue: false
  };
}

/**
 * Validates whether a new payment value exceeds the remaining balance.
 */
export function validatePaymentAgainstBalance(
  paymentValue: number,
  totalAmount: number,
  totalAlreadyReceived: number
): {
  isValid: boolean;
  remainingBalance: number;
  errorMessage?: string;
} {
  const safePayment = Number(paymentValue) || 0;
  const safeTotal = Math.max(0, Number(totalAmount) || 0);
  const safeReceived = Math.max(0, Number(totalAlreadyReceived) || 0);
  const remainingBalance = Math.max(0, Math.round((safeTotal - safeReceived) * 100) / 100);

  if (safePayment <= 0) {
    return {
      isValid: false,
      remainingBalance,
      errorMessage: 'Por favor, insira um valor válido maior que zero.'
    };
  }

  if (remainingBalance <= 0.009) {
    return {
      isValid: false,
      remainingBalance: 0,
      errorMessage: 'Esta venda já está totalmente quitada. Não há saldo pendente para receber.'
    };
  }

  if (safePayment > remainingBalance + 0.009) {
    const formattedBalance = remainingBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return {
      isValid: false,
      remainingBalance,
      errorMessage: `O valor informado é maior que o saldo restante de R$ ${formattedBalance}.`
    };
  }

  return {
    isValid: true,
    remainingBalance
  };
}

/**
 * Checks if a partial payment or receipt is closed in a weekly cash closure.
 */
export function isPaymentClosed(item?: { closed?: boolean; closureId?: string }): boolean {
  if (!item) return false;
  return Boolean(item.closed === true || (item.closureId && item.closureId.trim().length > 0));
}

import { jsPDF } from 'jspdf';
import { Company, Client, Receipt } from '../types';
import { formatCurrency, formatDateBR, getPaymentMethodName } from './formatters';
import { normalizeReceipt } from './serviceOrderNormalizer';

function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '');
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16) || 0;
    const g = parseInt(cleaned[1] + cleaned[1], 16) || 0;
    const b = parseInt(cleaned[2] + cleaned[2], 16) || 0;
    return [r, g, b];
  }
  const r = parseInt(cleaned.slice(0, 2), 16) || 0;
  const g = parseInt(cleaned.slice(2, 4), 16) || 0;
  const b = parseInt(cleaned.slice(4, 6), 16) || 0;
  return [r, g, b];
}

export function generateReceiptPDF(rawReceipt: Receipt, company: Company, client: Client): jsPDF {
  const receipt = normalizeReceipt(rawReceipt, company?.id);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const isBudget = receipt.type === 'budget';
  const isUsedSale = receipt.type === 'used_sale';

  const pageHeight = doc.internal.pageSize.height;
  const pageWidth = doc.internal.pageSize.width;
  const margin = 15;
  const startY = 15;

  const primaryColor = company.primaryColor ? hexToRgb(company.primaryColor) : [16, 185, 129];
  const secondaryColor = company.secondaryColor ? hexToRgb(company.secondaryColor) : [55, 65, 81];
  const darkTextColor = [17, 24, 39];
  const lightGrayBg = [249, 250, 251];
  const borderGray = [229, 231, 235];

  doc.setFillColor(lightGrayBg[0], lightGrayBg[1], lightGrayBg[2]);
  doc.rect(margin, startY, pageWidth - (margin * 2), 40, 'F');
  
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(margin, startY, 4, 40, 'F');

  let logoSuccess = false;
  try {
    if (company.logoUrl) {
      doc.addImage(company.logoUrl, 'PNG', margin + 6, startY + 2.5, 70, 35);
      logoSuccess = true;
    }
  } catch (e) {
    console.warn('Falha ao renderizar logo no PDF:', e);
  }

  const infoX = logoSuccess ? margin + 78 : margin + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
  doc.text(company.name, infoX, startY + 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`CNPJ: ${company.document}`, infoX, startY + 17);
  
  const addressLines = doc.splitTextToSize(company.address, pageWidth - infoX - margin - 5);
  doc.text(addressLines, infoX, startY + 22);
  
  // Calculate contact line position dynamically to prevent overlap on wrapped addresses
  const phoneY = Math.max(startY + 34, startY + 22 + (addressLines.length * 4.5) + 1);
  const companyPhoneText = company.phone2 ? `${company.phone} / ${company.phone2}` : company.phone;
  doc.text(`Contato: ${companyPhoneText} | ${company.email}`, infoX, phoneY);

  const titleY = startY + 50;
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(margin, titleY, pageWidth - (margin * 2), 10, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(isBudget ? 'ORDEM DE SERVIÇO (OS)' : (isUsedSale ? 'COMPROVANTE DE VENDA & CERTIFICADO DE GARANTIA' : 'RECIBO DE PAGAMENTO'), margin + 5, titleY + 7);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Nº ${receipt.receiptNumber}`, pageWidth - margin - 45, titleY + 7);

  let contentY = titleY + 18;

  let extraLines = 0;
  if (receipt.dueDate && !isUsedSale) extraLines++;
  if (isUsedSale) extraLines += 2;
  if (!isBudget && !isUsedSale && receipt.fromBudgetNumber) extraLines++;
  const boxHeight = 18 + (extraLines * 6);

  doc.setFillColor(lightGrayBg[0], lightGrayBg[1], lightGrayBg[2]);
  doc.rect(margin, contentY, pageWidth - (margin * 2), boxHeight, 'F');
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.rect(margin, contentY, pageWidth - (margin * 2), boxHeight, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text(isBudget ? 'VALOR TOTAL:' : (isUsedSale ? 'VALOR DE VENDA:' : 'VALOR:'), margin + 6, contentY + (boxHeight / 2 + 2));

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.text(formatCurrency(receipt.amount), margin + (isBudget ? 36 : (isUsedSale ? 42 : 25)), contentY + (boxHeight / 2 + 3));

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  
  let metadataY = contentY + 6;
  doc.text(`Data de Emissão: ${formatDateBR(receipt.date)}`, pageWidth - margin - 60, metadataY);
  metadataY += 5.5;
  
  if (isUsedSale) {
    const isInstallment = receipt.installments && receipt.installments > 1;
    const paymentLabel = isInstallment
      ? `${getPaymentMethodName(receipt.paymentMethod)} (${receipt.installments}x de ${formatCurrency(receipt.installmentAmount || (receipt.amount / receipt.installments))})`
      : getPaymentMethodName(receipt.paymentMethod);
    doc.text(`Forma de Pagamento: ${paymentLabel}`, pageWidth - margin - 60, metadataY);
    metadataY += 5.5;
    doc.text(`Garantia: 90 dias (CDC Art. 26)`, pageWidth - margin - 60, metadataY);
    metadataY += 5.5;
    if (receipt.warrantyEndDate) {
      doc.text(`Fim da Garantia: ${formatDateBR(receipt.warrantyEndDate)}`, pageWidth - margin - 60, metadataY);
      metadataY += 5.5;
    }
  } else if (!isBudget) {
    doc.text(`Forma de Pagamento: ${getPaymentMethodName(receipt.paymentMethod)}`, pageWidth - margin - 60, metadataY);
    metadataY += 5.5;
  } else {
    const budgetStatusText = receipt.budgetStatus === 'approved' ? 'Aprovado' : receipt.budgetStatus === 'rejected' ? 'Reprovado' : 'Aguardando Aprovação';
    doc.text(`Situação: ${budgetStatusText}`, pageWidth - margin - 60, metadataY);
    metadataY += 5.5;
  }
  
  if (receipt.dueDate && !isUsedSale) {
    doc.text(isBudget ? `Previsão de Entrega: ${formatDateBR(receipt.dueDate)}` : `Data de Vencimento: ${formatDateBR(receipt.dueDate)}`, pageWidth - margin - 60, metadataY);
    metadataY += 5.5;
  }

  if (!isBudget && !isUsedSale && receipt.fromBudgetNumber) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text(`Ref. OS: ${receipt.fromBudgetNumber}`, pageWidth - margin - 60, metadataY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
  }

  contentY += boxHeight + 8;

  const ensureHeight = (needed: number) => {
    if (contentY + needed > pageHeight - 95) {
      doc.addPage();
      contentY = margin + 10;
    }
  };

  ensureHeight(25);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
  doc.text('CLIENTE / PAGADOR', margin, contentY);
  
  contentY += 4;
  doc.setLineWidth(0.3);
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.line(margin, contentY, pageWidth - margin, contentY);
  
  contentY += 5;
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text(client.name, margin + 2, contentY);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`CPF/CNPJ: ${client.document}`, pageWidth - margin - 2, contentY, { align: 'right' });
  
  contentY += 5;
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(55, 65, 81);
  const clientAddressLines = doc.splitTextToSize(`Endereço: ${client.address}`, pageWidth - (margin * 2) - 4);
  clientAddressLines.forEach((line: string) => {
    ensureHeight(5);
    doc.text(line, margin + 2, contentY);
    contentY += 4;
  });
  
  contentY += 6;

  if (isBudget) {
    ensureHeight(35);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text('DADOS DO EQUIPAMENTO & SERVIÇO DE ASSISTÊNCIA TÉCNICA', margin, contentY);

    contentY += 4;
    doc.setLineWidth(0.3);
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.line(margin, contentY, pageWidth - margin, contentY);

    contentY += 5;

    const colWidth = (pageWidth - (margin * 2) - 8) / 2;
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(55, 65, 81);
    doc.text('Equipamento:', margin + 2, contentY);
    
    doc.setFont('helvetica', 'normal');
    const equipLines = doc.splitTextToSize(receipt.equipment || 'Não informado', colWidth - 25);
    doc.text(equipLines, margin + 26, contentY);
    
    doc.setFont('helvetica', 'bold');
    doc.text('Entrega / Realização:', margin + colWidth + 6, contentY);
    
    doc.setFont('helvetica', 'normal');
    const deliveryStr = (receipt.deliveryDate ? formatDateBR(receipt.deliveryDate) : '') + (receipt.deliveryTime ? ` às ${receipt.deliveryTime}` : '');
    const deliveryLines = doc.splitTextToSize(deliveryStr || 'Não informado', colWidth - 36);
    doc.text(deliveryLines, margin + colWidth + 40, contentY);

    const row1Height = Math.max(equipLines.length * 4, deliveryLines.length * 4);
    contentY += row1Height + 3.5;

    ensureHeight(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Defeito Relatado:', margin + 2, contentY);
    doc.setFont('helvetica', 'normal');
    const defectLines = doc.splitTextToSize(receipt.defect || 'Não informado', pageWidth - (margin * 2) - 32);
    doc.text(defectLines, margin + 30, contentY);
    
    contentY += (defectLines.length * 4) + 3.5;

    ensureHeight(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Diagnóstico / Solução:', margin + 2, contentY);
    doc.setFont('helvetica', 'normal');
    const diagLines = doc.splitTextToSize(receipt.diagnosis || 'Não informado', pageWidth - (margin * 2) - 38);
    doc.text(diagLines, margin + 36, contentY);

    contentY += (diagLines.length * 4) + 3.5;

    ensureHeight(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Garantia do Serviço:', margin + 2, contentY);
    doc.setFont('helvetica', 'normal');
    const warrantyLines = doc.splitTextToSize(receipt.warranty || 'Não informado', pageWidth - (margin * 2) - 36);
    doc.text(warrantyLines, margin + 34, contentY);

    contentY += (warrantyLines.length * 4) + 6;
  }

  if (isUsedSale) {
    ensureHeight(35);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text('DADOS DO EQUIPAMENTO & CONDIÇÕES DE VENDA', margin, contentY);

    contentY += 4;
    doc.setLineWidth(0.3);
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.line(margin, contentY, pageWidth - margin, contentY);

    contentY += 5;

    const colWidth = (pageWidth - (margin * 2) - 8) / 2;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(55, 65, 81);
    doc.text('Equipamento:', margin + 2, contentY);
    doc.setFont('helvetica', 'normal');
    const equipLines = doc.splitTextToSize(receipt.equipment || 'Não informado', colWidth - 25);
    doc.text(equipLines, margin + 26, contentY);

    doc.setFont('helvetica', 'bold');
    doc.text('Nº de Série / ID:', margin + colWidth + 6, contentY);
    doc.setFont('helvetica', 'normal');
    const serialLines = doc.splitTextToSize(receipt.serialNumber || 'Não informado', colWidth - 30);
    doc.text(serialLines, margin + colWidth + 34, contentY);

    const row1Height = Math.max(equipLines.length * 4, serialLines.length * 4);
    contentY += row1Height + 3.5;

    ensureHeight(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Condição do Aparelho:', margin + 2, contentY);
    doc.setFont('helvetica', 'normal');
    const condLines = doc.splitTextToSize(receipt.equipmentCondition || 'Usado - Excelente Estado', pageWidth - (margin * 2) - 38);
    doc.text(condLines, margin + 36, contentY);

    contentY += (condLines.length * 4) + 3.5;

    ensureHeight(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Período de Garantia:', margin + 2, contentY);
    doc.setFont('helvetica', 'normal');
    const warrantyText = '90 dias corridos conforme Artigo 26 do CDC (Código de Defesa do Consumidor).';
    const warrantyLines = doc.splitTextToSize(warrantyText, pageWidth - (margin * 2) - 36);
    doc.text(warrantyLines, margin + 34, contentY);

    contentY += (warrantyLines.length * 4) + 6;
  }

  ensureHeight(15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
  doc.text(isBudget ? 'DETALHAMENTO DE PEÇAS & SERVIÇOS' : (isUsedSale ? 'DETALHES DA VENDA / OBSERVAÇÕES' : 'REFERENTE AO SEGUINTE SERVIÇO / PRODUTO'), margin, contentY);

  contentY += 4;
  doc.setLineWidth(0.2);
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.line(margin, contentY, pageWidth - margin, contentY);

  contentY += 6;

  if (isBudget && receipt.budgetItems && receipt.budgetItems.length > 0) {
    ensureHeight(10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(55, 65, 81);
    doc.text('Descrição da Peça / Serviço', margin + 2, contentY);
    doc.text('Qtd', margin + 110, contentY);
    doc.text('V. Unitário', margin + 130, contentY);
    doc.text('Subtotal', pageWidth - margin - 2, contentY, { align: 'right' });

    contentY += 3;
    doc.setLineWidth(0.1);
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.line(margin, contentY, pageWidth - margin, contentY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    
    receipt.budgetItems.forEach((item) => {
      const descLines = doc.splitTextToSize(item.description, 100);
      const neededRowsHeight = Math.max(descLines.length * 4.5, 6.5);
      
      ensureHeight(neededRowsHeight + 4);

      contentY += 4.5;
      doc.text(descLines, margin + 2, contentY);
      doc.text(item.quantity.toString(), margin + 110, contentY);
      doc.text(formatCurrency(item.unitPrice), margin + 130, contentY);
      doc.text(formatCurrency(item.total), pageWidth - margin - 2, contentY, { align: 'right' });

      contentY += neededRowsHeight - 4.5;

      doc.setDrawColor(245, 245, 245);
      doc.line(margin, contentY + 2.5, pageWidth - margin, contentY + 2.5);
      contentY += 3;
    });

    contentY += 6;
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(55, 65, 81);
    
    const descLines = doc.splitTextToSize(receipt.description, pageWidth - (margin * 2) - 4);
    descLines.forEach((line: string) => {
      ensureHeight(5);
      doc.text(line, margin + 2, contentY);
      contentY += 4.5;
    });
    contentY += 4;
  }

  if (receipt.observations) {
    ensureHeight(15);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
    doc.text('OBSERVAÇÕES', margin, contentY);
    
    contentY += 4;
    doc.setLineWidth(0.2);
    doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
    doc.line(margin, contentY, pageWidth - margin, contentY);
    
    contentY += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    
    const obsLines = doc.splitTextToSize(receipt.observations, pageWidth - (margin * 2) - 4);
    obsLines.forEach((line: string) => {
      ensureHeight(5);
      doc.text(line, margin + 2, contentY);
      contentY += 4.5;
    });
  }

  if (contentY > pageHeight - 95) {
    doc.addPage();
    contentY = margin + 10;
  }

  const totalDocPages = doc.getNumberOfPages();
  doc.setPage(totalDocPages);

  const stampY = pageHeight - 85;
  if (!isBudget) {
    if (receipt.status === 'paid') {
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(1);
      doc.setFillColor(236, 253, 245);
      doc.rect(margin + 5, stampY, 42, 14, 'DF');
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(16, 185, 129);
      doc.text('RECEBIDO / PAGO', margin + 11, stampY + 9);
    } else {
      doc.setDrawColor(245, 158, 11);
      doc.setLineWidth(1);
      doc.setFillColor(254, 243, 199);
      doc.rect(margin + 5, stampY, 42, 14, 'DF');
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(245, 158, 11);
      doc.text('COBRANÇA PENDENTE', margin + 8, stampY + 9);
    }
  } else {
    const bStatus = receipt.budgetStatus || 'pending_approval';
    if (bStatus === 'approved') {
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(1);
      doc.setFillColor(236, 253, 245);
      doc.rect(margin + 5, stampY, 46, 14, 'DF');
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(16, 185, 129);
      doc.text('OS APROVADA', margin + 11, stampY + 9);
    } else if (bStatus === 'rejected') {
      doc.setDrawColor(239, 68, 68);
      doc.setLineWidth(1);
      doc.setFillColor(254, 242, 242);
      doc.rect(margin + 5, stampY, 46, 14, 'DF');
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(239, 68, 68);
      doc.text('OS REPROVADA', margin + 10, stampY + 9);
    } else {
      doc.setDrawColor(245, 158, 11);
      doc.setLineWidth(1);
      doc.setFillColor(254, 243, 199);
      doc.rect(margin + 5, stampY, 52, 14, 'DF');
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(245, 158, 11);
      doc.text('AGUARDANDO APROVAÇÃO', margin + 6, stampY + 9);
    }
  }

  const signY = pageHeight - 48;
  doc.setLineWidth(0.5);
  doc.setDrawColor(148, 163, 184);

  if (isBudget || isUsedSale) {
    const leftX = margin + 10;
    doc.line(leftX, signY, leftX + 70, signY);

    if (receipt.employeeSignatureUrl) {
      try {
        doc.addImage(receipt.employeeSignatureUrl, 'PNG', leftX + 15, signY - 14, 40, 12);
      } catch (e) {
        console.warn('Erro ao carregar assinatura do emitente no PDF:', e);
      }
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(isUsedSale ? 'Vendedor / Responsável' : 'Responsável Técnico / Emitente', leftX + 35, signY + 4, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(receipt.employeeName || company.name, leftX + 35, signY + 8.5, { align: 'center', maxWidth: 68 });
    if (receipt.employeeRole) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(receipt.employeeRole, leftX + 35, signY + 12.5, { align: 'center', maxWidth: 68 });
    }

    const rightX = pageWidth - margin - 80;
    doc.line(rightX, signY, rightX + 70, signY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(isUsedSale ? 'Comprador (Assinatura)' : 'Aprovação do Cliente (Assinatura)', rightX + 35, signY + 4, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(client.name, rightX + 35, signY + 8.5, { align: 'center', maxWidth: 68 });
  } else {
    const centerX = pageWidth - margin - 75;
    doc.line(centerX, signY, centerX + 70, signY);

    if (receipt.employeeSignatureUrl) {
      try {
        doc.addImage(receipt.employeeSignatureUrl, 'PNG', centerX + 15, signY - 14, 40, 12);
      } catch (e) {
        console.warn('Erro ao carregar assinatura do emitente no PDF:', e);
      }
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Assinatura do Emitente', centerX + 35, signY + 4, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(receipt.employeeName || company.name, centerX + 35, signY + 8.5, { align: 'center', maxWidth: 68 });
    if (receipt.employeeRole) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(receipt.employeeRole, centerX + 35, signY + 12.5, { align: 'center', maxWidth: 68 });
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text('Representante da Empresa', centerX + 35, signY + 12.5, { align: 'center', maxWidth: 68 });
    }
  }

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    isBudget 
      ? 'Esta ordem de serviço é válida por 10 dias a contar da data de emissão. Sujeito a alterações mediante novos diagnósticos.'
      : (isUsedSale
          ? 'Declaro que recebi o equipamento acima descrito em perfeitas condições de uso e funcionamento, ciente do termo de garantia de 90 dias.'
          : 'Declaramos para os devidos fins que recebemos do pagador acima identificado o valor descrito neste documento.'),
    margin,
    pageHeight - 20
  );

  const finalPages = doc.getNumberOfPages();
  for (let i = 1; i <= finalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      isBudget 
        ? 'Ordem de Serviço (OS) emitida eletronicamente por MultiRecibo' 
        : (isUsedSale ? 'Comprovante de venda e termo de garantia emitido eletronicamente por MultiRecibo' : 'Gerado eletronicamente por Gerenciador de Recibos Multi-Empresa'), 
      margin, 
      pageHeight - 12
    );
    doc.text(`Página ${i} de ${finalPages}`, pageWidth - margin - 20, pageHeight - 12);
  }

  return doc;
}

export function generateReportPDF(
  company: Company,
  client: Client | null,
  monthStr: string,
  receipts: (Receipt & { clientName?: string })[]
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageHeight = doc.internal.pageSize.height;
  const pageWidth = doc.internal.pageSize.width;
  const margin = 15;
  let currentY = 15;

  const primaryColor = [16, 185, 129];
  const secondaryColor = [55, 65, 81];
  const borderGray = [229, 231, 235];

  doc.setFillColor(249, 250, 251);
  doc.rect(margin, currentY, pageWidth - (margin * 2), 25, 'F');
  
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(margin, currentY, 4, 25, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
  doc.text('RELATÓRIO MENSAL DE FATURAMENTO', margin + 8, currentY + 10);

  const [year, month] = monthStr.split('-');
  const monthsBR = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];
  const monthName = monthsBR[parseInt(month, 10) - 1] || month;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Competência: ${monthName} de ${year} | Emitente: ${company.name}`, margin + 8, currentY + 18);

  currentY += 32;

  if (client) {
    doc.setFillColor(243, 244, 246);
    doc.rect(margin, currentY, pageWidth - (margin * 2), 12, 'F');
    doc.rect(margin, currentY, pageWidth - (margin * 2), 12, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(55, 65, 81);
    doc.text(`Cliente Selecionado: ${client.name} (${client.document})`, margin + 5, currentY + 7.5);
    currentY += 18;
  }

  const totalBilled = receipts.reduce((sum, r) => sum + r.amount, 0);
  const totalPaid = receipts.filter(r => r.status === 'paid').reduce((sum, r) => sum + r.amount, 0);
  const totalPending = receipts.filter(r => r.status === 'pending').reduce((sum, r) => sum + r.amount, 0);

  const boxW = (pageWidth - (margin * 2) - 10) / 3;

  doc.setFillColor(249, 250, 251);
  doc.rect(margin, currentY, boxW, 20, 'F');
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.rect(margin, currentY, boxW, 20, 'S');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL FATURADO', margin + 4, currentY + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(55, 65, 81);
  doc.text(formatCurrency(totalBilled), margin + 4, currentY + 14);

  doc.setFillColor(240, 253, 244);
  doc.rect(margin + boxW + 5, currentY, boxW, 20, 'F');
  doc.setDrawColor(187, 247, 208);
  doc.rect(margin + boxW + 5, currentY, boxW, 20, 'S');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(22, 101, 52);
  doc.text('TOTAL RECEBIDO', margin + boxW + 9, currentY + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(21, 128, 61);
  doc.text(formatCurrency(totalPaid), margin + boxW + 9, currentY + 14);

  doc.setFillColor(254, 243, 199);
  doc.rect(margin + (boxW * 2) + 10, currentY, boxW, 20, 'F');
  doc.setDrawColor(253, 230, 138);
  doc.rect(margin + (boxW * 2) + 10, currentY, boxW, 20, 'S');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(146, 64, 14);
  doc.text('TOTAL PENDENTE', margin + (boxW * 2) + 14, currentY + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(180, 83, 9);
  doc.text(formatCurrency(totalPending), margin + (boxW * 2) + 14, currentY + 14);

  currentY += 28;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
  doc.text(`LISTA DE RECIBOS (${receipts.length} itens)`, margin, currentY);

  currentY += 4;
  doc.setLineWidth(0.5);
  doc.setDrawColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
  doc.line(margin, currentY, pageWidth - margin, currentY);

  currentY += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(55, 65, 81);
  doc.text('Nº RECIBO', margin, currentY);
  doc.text('DATA', margin + 22, currentY);
  doc.text('CLIENTE', margin + 44, currentY);
  doc.text('FORMA PAGTO', margin + 115, currentY);
  doc.text('STATUS', margin + 148, currentY);
  doc.text('VALOR', pageWidth - margin, currentY, { align: 'right' });

  currentY += 3;
  doc.setLineWidth(0.2);
  doc.setDrawColor(borderGray[0], borderGray[1], borderGray[2]);
  doc.line(margin, currentY, pageWidth - margin, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(55, 65, 81);

  receipts.forEach((r) => {
    currentY += 7;
    
    if (currentY > pageHeight - 20) {
      doc.addPage();
      currentY = 15;
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(55, 65, 81);
      doc.text('Nº RECIBO', margin, currentY);
      doc.text('DATA', margin + 22, currentY);
      doc.text('CLIENTE', margin + 44, currentY);
      doc.text('FORMA PAGTO', margin + 115, currentY);
      doc.text('STATUS', margin + 148, currentY);
      doc.text('VALOR', pageWidth - margin, currentY, { align: 'right' });

      currentY += 3;
      doc.line(margin, currentY, pageWidth - margin, currentY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      currentY += 7;
    }

    const clientName = r.clientName || 'Cliente desconhecido';
    const cleanClientName = clientName.length > 36 ? clientName.substring(0, 34) + '...' : clientName;

    doc.setFont('helvetica', 'bold');
    doc.text(r.receiptNumber, margin, currentY);
    doc.setFont('helvetica', 'normal');
    doc.text(formatDateBR(r.date), margin + 22, currentY);
    doc.text(cleanClientName, margin + 44, currentY);
    doc.text(getPaymentMethodName(r.paymentMethod), margin + 115, currentY);
    
    if (r.status === 'paid') {
      doc.setTextColor(16, 185, 129);
      doc.text('Pago', margin + 148, currentY);
    } else {
      doc.setTextColor(245, 158, 11);
      doc.text('Pendente', margin + 148, currentY);
    }
    doc.setTextColor(55, 65, 81);

    doc.setFont('helvetica', 'bold');
    doc.text(formatCurrency(r.amount), pageWidth - margin, currentY, { align: 'right' });
    doc.setFont('helvetica', 'normal');

    doc.setLineWidth(0.1);
    doc.setDrawColor(243, 244, 246);
    doc.line(margin, currentY + 2, pageWidth - margin, currentY + 2);
  });

  const finalReportPages = doc.getNumberOfPages();
  for (let i = 1; i <= finalReportPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Gerado eletronicamente em ${new Date().toLocaleDateString('pt-BR')} por Gerenciador de Recibos Multi-Empresa`, margin, pageHeight - 12);
    doc.text(`Página ${i} de ${finalReportPages}`, pageWidth - margin - 20, pageHeight - 12);
  }

  return doc;
}

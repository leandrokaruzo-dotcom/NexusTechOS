import { Company, Client, Receipt, MessageAPIConfig, APIResponse, Employee, TechnicalVisit } from '../types';
import { formatCurrency, formatDateBR, getPaymentMethodName, normalizePhoneForWhatsApp } from './formatters';
import { DEFAULT_USED_SALE_TEMPLATE, DEFAULT_BUDGET_TEMPLATE } from './constants';
import { addSendingLog } from './storage';
import { generateReceiptPDF } from './pdf';

export function parseTemplate(template: string, client: Client, company: Company, receipt: Receipt): string {
  const isBudget = receipt.type === 'budget';
  const statusLabel = isBudget
    ? (receipt.budgetStatus === 'approved' ? '✅ APROVADO' : receipt.budgetStatus === 'rejected' ? '❌ REPROVADO' : '⏳ AGUARDANDO APROVAÇÃO')
    : (receipt.status === 'paid' ? '✅ PAGO' : '⏳ PENDENTE');

  let parsed = template
    .replace(/\{\{cliente_nome\}\}/g, client.name)
    .replace(/\{\{cliente_telefone\}\}/g, client.phone)
    .replace(/\{\{cliente_documento\}\}/g, client.document || 'Não informado')
    .replace(/\{\{empresa_nome\}\}/g, company.name)
    .replace(/\{\{empresa_telefone\}\}/g, company.phone)
    .replace(/\{\{empresa_telefone2\}\}/g, company.phone2 || '')
    .replace(/\{\{recibo_numero\}\}/g, receipt.receiptNumber)
    .replace(/\{\{recibo_valor\}\}/g, formatCurrency(receipt.amount))
    .replace(/\{\{recibo_data\}\}/g, formatDateBR(receipt.date))
    .replace(/\{\{recibo_descricao\}\}/g, receipt.description)
    .replace(/\{\{forma_pagamento\}\}/g, getPaymentMethodName(receipt.paymentMethod))
    .replace(/\{\{recibo_situacao\}\}/g, statusLabel)
    .replace(/\{\{recibo_vencimento\}\}/g, receipt.dueDate ? formatDateBR(receipt.dueDate) : '')
    .replace(/\{\{recibo_observacoes\}\}/g, receipt.observations || '');

  if (isBudget) {
    const deliveryDateStr = receipt.deliveryDate ? formatDateBR(receipt.deliveryDate) : 'Não informado';
    const deliveryTimeStr = receipt.deliveryTime || 'Não informado';
    const deliveryRealizationStr = receipt.deliveryDate 
      ? `${formatDateBR(receipt.deliveryDate)}${receipt.deliveryTime ? ` às ${receipt.deliveryTime}` : ''}`
      : 'Não informado';

    parsed = parsed
      .replace(/\{\{equipamento\}\}/g, receipt.equipment || 'Não informado')
      .replace(/\{\{defeito\}\}/g, receipt.defect || 'Não informado')
      .replace(/\{\{diagnostico\}\}/g, receipt.diagnosis || 'Não informado')
      .replace(/\{\{garantia\}\}/g, receipt.warranty || 'Não informado')
      .replace(/\{\{data_entrega\}\}/g, deliveryDateStr)
      .replace(/\{\{hora_entrega\}\}/g, deliveryTimeStr)
      .replace(/\{\{entrega_realizacao\}\}/g, deliveryRealizationStr);
  }

  const isUsedSale = receipt.type === 'used_sale';
  if (isUsedSale) {
    const instText = receipt.installments && receipt.installments > 1
      ? `\n• *Parcelamento:* ${receipt.installments}x de ${formatCurrency(receipt.installmentAmount || (receipt.amount / receipt.installments))}`
      : '';
    parsed = parsed
      .replace(/\{\{equipamento\}\}/g, receipt.equipment || 'Não informado')
      .replace(/\{\{numero_serie\}\}/g, receipt.serialNumber || 'Não informado')
      .replace(/\{\{condicao\}\}/g, receipt.equipmentCondition || 'Usado')
      .replace(/\{\{garantia_fim\}\}/g, receipt.warrantyEndDate ? formatDateBR(receipt.warrantyEndDate) : 'Não informado')
      .replace(/\{\{parcelamento_detalhe\}\}/g, instText);
  }

  return parsed;
}

export function getParsedMessage(config: MessageAPIConfig, client: Client, company: Company, receipt: Receipt): string {
  const isBudget = receipt.type === 'budget';
  const isUsedSale = receipt.type === 'used_sale';
  const template = isUsedSale
    ? DEFAULT_USED_SALE_TEMPLATE
    : (isBudget ? (config.customTemplateBudget || DEFAULT_BUDGET_TEMPLATE) : config.customTemplate);
  return parseTemplate(template, client, company, receipt);
}

export async function sendMessageAPI(
  config: MessageAPIConfig,
  client: Client,
  company: Company,
  receipt: Receipt
): Promise<APIResponse> {
  const formattedMsg = getParsedMessage(config, client, company, receipt);
  const cleanPhone = normalizePhoneForWhatsApp(client.phone);
  
  let successCount = 0;
  let totalSends = 1;
  const copyPhonesList: string[] = [];

  if (company.sendCopyActive && company.copyPhones) {
    const parsed = company.copyPhones.split(',')
      .map(p => p.trim())
      .filter(p => p.length > 0);
    copyPhonesList.push(...parsed);
    totalSends += parsed.length;
  }

  const sendToNumber = async (targetPhoneClean: string, targetName: string, isCopy: boolean): Promise<{ success: boolean; message: string; error?: string }> => {
    const displayMsg = isCopy ? `[CÓPIA PARA EMPRESA] ${formattedMsg}` : formattedMsg;
    
    if (config.provider === 'whatsapp_web') {
      addSendingLog({
        receiptId: receipt.id,
        receiptNumber: receipt.receiptNumber,
        clientName: targetName,
        recipientPhone: targetPhoneClean,
        status: 'simulated',
        message: displayMsg
      });
      return { success: true, message: 'Link simulado gravado.' };
    }

    try {
      if (config.provider === 'evolution_api') {
        const docObj = generateReceiptPDF(receipt, company, client);
        const pdfBase64 = docObj.output('datauristring').split(',')[1];
        const fileName = `${receipt.type === 'budget' ? 'orcamento' : 'recibo'}_${receipt.receiptNumber.replace('#', '')}.pdf`;

        let mediaUrl = config.apiUrl;
        if (mediaUrl.endsWith('/sendText')) {
          mediaUrl = mediaUrl.replace('/sendText', '/sendMedia');
        } else if (mediaUrl.endsWith('/messages') || mediaUrl.endsWith('/messages/')) {
          const slash = mediaUrl.endsWith('/') ? '' : '/';
          mediaUrl = mediaUrl + slash + 'sendMedia';
        }

        const response = await fetch(mediaUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': config.apiToken
          },
          body: JSON.stringify({
            number: targetPhoneClean,
            options: {
              delay: 1200,
              presence: 'composing'
            },
            mediaMessage: {
              mediatype: "document",
              fileName: fileName,
              caption: displayMsg,
              media: pdfBase64
            }
          })
        });

        if (!response.ok) {
          throw new Error(`Erro na Evolution API: HTTP ${response.status}`);
        }
        
        addSendingLog({
          receiptId: receipt.id,
          receiptNumber: receipt.receiptNumber,
          clientName: targetName,
          recipientPhone: targetPhoneClean,
          status: 'success',
          message: `[PDF Enviado] ${displayMsg}`
        });

        return { success: true, message: 'Sucesso' };
      }

      if (config.provider === 'wppconnect') {
        const docObj = generateReceiptPDF(receipt, company, client);
        const pdfBase64 = docObj.output('datauristring').split(',')[1];
        const fileName = `${receipt.type === 'budget' ? 'orcamento' : 'recibo'}_${receipt.receiptNumber.replace('#', '')}.pdf`;

        let mediaUrl = config.apiUrl;
        if (mediaUrl.endsWith('/send-message')) {
          mediaUrl = mediaUrl.replace('/send-message', '/send-file');
        } else if (mediaUrl.endsWith('/send-text')) {
          mediaUrl = mediaUrl.replace('/send-text', '/send-file');
        } else if (mediaUrl.endsWith('/messages') || mediaUrl.endsWith('/messages/')) {
          const slash = mediaUrl.endsWith('/') ? '' : '/';
          mediaUrl = mediaUrl + slash + 'send-file';
        }

        const response = await fetch(mediaUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${config.apiToken}`
          },
          body: JSON.stringify({
            phone: targetPhoneClean,
            base64: `data:application/pdf;base64,${pdfBase64}`,
            filename: fileName,
            message: displayMsg
          })
        });

        if (!response.ok) {
          throw new Error(`Erro na WPPConnect: HTTP ${response.status}`);
        }

        addSendingLog({
          receiptId: receipt.id,
          receiptNumber: receipt.receiptNumber,
          clientName: targetName,
          recipientPhone: targetPhoneClean,
          status: 'success',
          message: `[PDF Enviado] ${displayMsg}`
        });

        return { success: true, message: 'Sucesso' };
      }

      if (config.provider === 'twilio') {
        if (!config.twilioAccountSid || !config.twilioAuthToken || !config.twilioFromNumber) {
          throw new Error('Configuração da Twilio incompleta (Sid, Token ou Número de origem ausentes)');
        }

        const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${config.twilioAccountSid}/Messages.json`;
        const basicAuth = btoa(`${config.twilioAccountSid}:${config.twilioAuthToken}`);
        
        const formData = new URLSearchParams();
        formData.append('To', `whatsapp:${targetPhoneClean.startsWith('+') ? targetPhoneClean : '+' + targetPhoneClean}`);
        formData.append('From', `whatsapp:${config.twilioFromNumber}`);
        formData.append('Body', displayMsg);

        const response = await fetch(twilioUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${basicAuth}`,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: formData.toString()
        });

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Erro na Twilio: ${errText || response.statusText}`);
        }

        addSendingLog({
          receiptId: receipt.id,
          receiptNumber: receipt.receiptNumber,
          clientName: targetName,
          recipientPhone: targetPhoneClean,
          status: 'success',
          message: displayMsg
        });

        return { success: true, message: 'Sucesso' };
      }

      return { success: false, message: 'Provedor desconhecido' };
    } catch (err: any) {
      console.error(`Erro ao enviar para ${targetPhoneClean}:`, err);
      addSendingLog({
        receiptId: receipt.id,
        receiptNumber: receipt.receiptNumber,
        clientName: targetName,
        recipientPhone: targetPhoneClean,
        status: 'failed',
        message: displayMsg,
        error: err.message || String(err)
      });
      return { success: false, message: err.message || 'Erro desconhecido' };
    }
  };

  const clientResult = await sendToNumber(cleanPhone, client.name, false);
  
  if (clientResult.success) {
    successCount++;
  }

  if (copyPhonesList.length > 0) {
    const copyPromises = copyPhonesList.map(async (rawPhone) => {
      const cleanCopyPhone = normalizePhoneForWhatsApp(rawPhone);
      if (!cleanCopyPhone) return;
      const res = await sendToNumber(cleanCopyPhone, `Empresa (${company.name} - Cópia)`, true);
      if (res.success) successCount++;
    });
    await Promise.all(copyPromises);
  }

  if (config.provider === 'whatsapp_web') {
    return {
      success: true,
      message: 'Link do WhatsApp Web gerado com sucesso! Abrindo canais de envio...',
    };
  }

  if (successCount === totalSends) {
    return {
      success: true,
      message: `Sucesso! Mensagem enviada para o cliente e ${copyPhonesList.length} cópia(s) para a empresa.`
    };
  } else if (successCount > 0) {
    return {
      success: true,
      message: `Envio parcial: ${successCount} de ${totalSends} mensagens enviadas. Verifique os Logs.`
    };
  } else {
    return {
      success: false,
      message: `Falha no envio da API: ${clientResult.message}. Verifique os Logs.`
    };
  }
}

export async function sendTechnicianAlertAPI(
  config: MessageAPIConfig,
  employee: Employee,
  company: Company,
  receipt: Receipt,
  client: Client
): Promise<APIResponse> {
  const cleanPhone = normalizePhoneForWhatsApp(employee.phone);
  if (!cleanPhone) {
    return { success: false, message: 'Telefone do técnico inválido ou não informado.' };
  }

  const messageText = `📢 *Nova Ordem de Serviço (OS) Ativa!* 📢\n\nOlá, *${employee.name}*!\nFoi gerada uma nova OS ativa que requer sua atenção.\n\n📝 *Detalhes da Ordem de Serviço:*\n• *OS Nº:* ${receipt.receiptNumber}\n• *Cliente:* ${client.name}\n• *Equipamento:* ${receipt.equipment || 'Não informado'}\n• *Defeito Relatado:* ${receipt.defect || 'Não informado'}\n• *Data:* ${formatDateBR(receipt.date)}\n\nPor favor, verifique o sistema para dar andamento ao serviço!`;

  if (config.provider === 'whatsapp_web') {
    addSendingLog({
      receiptId: receipt.id,
      receiptNumber: receipt.receiptNumber,
      clientName: employee.name,
      recipientPhone: cleanPhone,
      status: 'simulated',
      message: `[ALERTA TÉCNICO] ${messageText}`
    });
    
    if (typeof window !== 'undefined') {
      try {
        const encoded = encodeURIComponent(messageText);
        window.open(`https://wa.me/${cleanPhone}?text=${encoded}`, '_blank');
      } catch (e) {
        console.error("Popup block or window.open error:", e);
      }
    }
    
    return { success: true, message: 'Link simulado gravado para o técnico.' };
  }

  try {
    if (config.provider === 'evolution_api') {
      const response = await fetch(config.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': config.apiToken
        },
        body: JSON.stringify({
          number: cleanPhone,
          options: {
            delay: 1200,
            presence: 'composing'
          },
          textMessage: {
            text: messageText
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Erro na Evolution API ao alertar técnico: HTTP ${response.status}`);
      }

      addSendingLog({
        receiptId: receipt.id,
        receiptNumber: receipt.receiptNumber,
        clientName: employee.name,
        recipientPhone: cleanPhone,
        status: 'success',
        message: `[ALERTA TÉCNICO] ${messageText}`
      });

      return { success: true, message: 'Sucesso' };
    }

    if (config.provider === 'wppconnect') {
      const response = await fetch(config.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.apiToken}`
        },
        body: JSON.stringify({
          phone: cleanPhone,
          message: messageText
        })
      });

      if (!response.ok) {
        throw new Error(`Erro na WPPConnect ao alertar técnico: HTTP ${response.status}`);
      }

      addSendingLog({
        receiptId: receipt.id,
        receiptNumber: receipt.receiptNumber,
        clientName: employee.name,
        recipientPhone: cleanPhone,
        status: 'success',
        message: `[ALERTA TÉCNICO] ${messageText}`
      });

      return { success: true, message: 'Sucesso' };
    }

    if (config.provider === 'twilio') {
      if (!config.twilioAccountSid || !config.twilioAuthToken || !config.twilioFromNumber) {
        throw new Error('Configuração da Twilio incompleta');
      }

      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${config.twilioAccountSid}/Messages.json`;
      const basicAuth = btoa(`${config.twilioAccountSid}:${config.twilioAuthToken}`);
      
      const formData = new URLSearchParams();
      formData.append('To', `whatsapp:${cleanPhone.startsWith('+') ? cleanPhone : '+' + cleanPhone}`);
      formData.append('From', `whatsapp:${config.twilioFromNumber}`);
      formData.append('Body', messageText);

      const response = await fetch(twilioUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: formData.toString()
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Erro na Twilio ao alertar técnico: ${errText || response.statusText}`);
      }

      addSendingLog({
        receiptId: receipt.id,
        receiptNumber: receipt.receiptNumber,
        clientName: employee.name,
        recipientPhone: cleanPhone,
        status: 'success',
        message: `[ALERTA TÉCNICO] ${messageText}`
      });

      return { success: true, message: 'Sucesso' };
    }

    return { success: false, message: 'Provedor desconhecido' };
  } catch (err: any) {
    console.error(`Erro ao enviar alerta para técnico ${cleanPhone}:`, err);
    addSendingLog({
      receiptId: receipt.id,
      receiptNumber: receipt.receiptNumber,
      clientName: employee.name,
      recipientPhone: cleanPhone,
      status: 'failed',
      message: `[ALERTA TÉCNICO] ${messageText}`,
      error: err.message || String(err)
    });
    return { success: false, message: err.message || 'Erro desconhecido' };
  }
}

export async function sendTechnicianVisitAlertAPI(
  config: MessageAPIConfig,
  employee: Employee,
  company: Company,
  visit: TechnicalVisit,
  client: Client
): Promise<APIResponse> {
  const cleanPhone = normalizePhoneForWhatsApp(employee.phone);
  if (!cleanPhone) {
    return { success: false, message: 'Telefone do técnico inválido ou não informado.' };
  }

  const timePeriodText = 
    visit.timePeriod === 'morning' ? 'Manhã' :
    visit.timePeriod === 'afternoon' ? 'Tarde' :
    visit.timePeriod === 'full_day' ? 'Dia Todo' :
    visit.timePeriod === 'scheduled_time' ? (visit.scheduledTime || 'Hora agendada') : 'Não definido';

  const messageText = `🚨 *NOVO AGENDAMENTO DE VISITA TÉCNICA* 🚨\n\n` +
    `Olá, *${employee.name}*!\nUma nova visita técnica foi agendada para você:\n\n` +
    `👤 *Cliente:* ${client.name}\n` +
    `📞 *Telefone:* ${client.phone || 'Não informado'}\n` +
    `📍 *Endereço:* ${client.address || 'Não informado'}\n` +
    `📅 *Data:* ${formatDateBR(visit.date)}\n` +
    `⏰ *Período/Hora:* ${timePeriodText}\n` +
    `🛠️ *Equipamento:* ${visit.equipment || 'Não informado'}\n` +
    `🔍 *Sintoma:* ${visit.defect || 'Não descrito'}\n` +
    (visit.observations ? `📝 *Observações:* ${visit.observations}\n` : '') +
    `\n🗺️ *Traçar Rota (GPS):*\n` +
    `Google Maps: https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(client.address || '')}\n` +
    `Waze: https://waze.com/ul?q=${encodeURIComponent(client.address || '')}&navigate=yes\n\n` +
    `Por favor, verifique o sistema ou confirme a visita!`;

  if (config.provider === 'whatsapp_web') {
    addSendingLog({
      receiptId: visit.id,
      receiptNumber: `VISIT-${visit.id.substring(visit.id.length - 4).toUpperCase()}`,
      clientName: employee.name,
      recipientPhone: cleanPhone,
      status: 'simulated',
      message: `[ALERTA VISITA TÉCNICA] ${messageText}`
    });
    
    if (typeof window !== 'undefined') {
      try {
        const encoded = encodeURIComponent(messageText);
        window.open(`https://wa.me/${cleanPhone}?text=${encoded}`, '_blank');
      } catch (e) {
        console.error("Popup block or window.open error:", e);
      }
    }
    
    return { success: true, message: 'Link simulado gravado para o técnico.' };
  }

  try {
    if (config.provider === 'evolution_api') {
      const response = await fetch(config.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': config.apiToken
        },
        body: JSON.stringify({
          number: cleanPhone,
          options: {
            delay: 1200,
            presence: 'composing'
          },
          textMessage: {
            text: messageText
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Erro na Evolution API ao alertar técnico: HTTP ${response.status}`);
      }

      addSendingLog({
        receiptId: visit.id,
        receiptNumber: `VISIT-${visit.id.substring(visit.id.length - 4).toUpperCase()}`,
        clientName: employee.name,
        recipientPhone: cleanPhone,
        status: 'success',
        message: `[ALERTA VISITA TÉCNICA] ${messageText}`
      });

      return { success: true, message: 'Sucesso' };
    }

    if (config.provider === 'wppconnect') {
      const response = await fetch(config.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.apiToken}`
        },
        body: JSON.stringify({
          phone: cleanPhone,
          message: messageText
        })
      });

      if (!response.ok) {
        throw new Error(`Erro na WPPConnect ao alertar técnico: HTTP ${response.status}`);
      }

      addSendingLog({
        receiptId: visit.id,
        recipientPhone: cleanPhone,
        receiptNumber: `VISIT-${visit.id.substring(visit.id.length - 4).toUpperCase()}`,
        clientName: employee.name,
        status: 'success',
        message: `[ALERTA VISITA TÉCNICA] ${messageText}`
      });

      return { success: true, message: 'Sucesso' };
    }

    if (config.provider === 'twilio') {
      if (!config.twilioAccountSid || !config.twilioAuthToken || !config.twilioFromNumber) {
        throw new Error('Configuração da Twilio incompleta');
      }

      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${config.twilioAccountSid}/Messages.json`;
      const basicAuth = btoa(`${config.twilioAccountSid}:${config.twilioAuthToken}`);
      
      const formData = new URLSearchParams();
      formData.append('To', `whatsapp:${cleanPhone.startsWith('+') ? cleanPhone : '+' + cleanPhone}`);
      formData.append('From', `whatsapp:${config.twilioFromNumber}`);
      formData.append('Body', messageText);

      const response = await fetch(twilioUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: formData.toString()
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Erro na Twilio ao alertar técnico: ${errText || response.statusText}`);
      }

      addSendingLog({
        receiptId: visit.id,
        receiptNumber: `VISIT-${visit.id.substring(visit.id.length - 4).toUpperCase()}`,
        clientName: employee.name,
        recipientPhone: cleanPhone,
        status: 'success',
        message: `[ALERTA VISITA TÉCNICA] ${messageText}`
      });

      return { success: true, message: 'Sucesso' };
    }

    return { success: false, message: 'Provedor desconhecido' };
  } catch (err: any) {
    console.error(`Erro ao enviar alerta para técnico ${cleanPhone}:`, err);
    addSendingLog({
      receiptId: visit.id,
      receiptNumber: `VISIT-${visit.id.substring(visit.id.length - 4).toUpperCase()}`,
      clientName: employee.name,
      recipientPhone: cleanPhone,
      status: 'failed',
      message: `[ALERTA VISITA TÉCNICA] ${messageText}`,
      error: err.message || String(err)
    });
    return { success: false, message: err.message || 'Erro desconhecido' };
  }
}

import { fonnteClient } from '../utils/fonnteClient.js';
import { whatsappLogRepository } from '../repositories/whatsappLogRepository.js';
import { AppError } from '../utils/AppError.js';

export const whatsappService = {
  async dispatchQueuedMessage({ messageCode, recipientPhone, msgContent }) {
    const result = await fonnteClient.sendMessage({
      target: recipientPhone,
      message: msgContent,
    });

    await whatsappLogRepository.updateDeliveryStatus(messageCode, {
      deliveryStatus: result.deliveryStatus,
      providerMessageId: result.providerMessageId,
      errorMessage: result.errorMessage,
    });

    return result;
  },

  async retryMessage(messageCode) {
    const existing = await whatsappLogRepository.findByCode(messageCode);
    if (!existing) {
      throw new AppError('Log pesan WhatsApp tidak ditemukan.', 404, 'MESSAGE_NOT_FOUND');
    }

    const result = await fonnteClient.sendMessage({
      target: existing.recipient_phone,
      message: existing.msg_content,
    });

    const updated = await whatsappLogRepository.updateDeliveryStatus(messageCode, {
      deliveryStatus: result.deliveryStatus,
      providerMessageId: result.providerMessageId,
      errorMessage: result.errorMessage,
    });

    return { updated, fonnteResult: result };
  },
};

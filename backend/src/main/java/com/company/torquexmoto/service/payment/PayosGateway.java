package com.company.torquexmoto.service.payment;

import vn.payos.model.webhooks.Webhook;

public interface PayosGateway {
    boolean isConfigured();

    PayosCreateLinkResult createPaymentLink(PayosCreateLinkCommand command);

    PayosLinkInfo getPaymentLink(long orderCode);

    PayosLinkInfo cancelPaymentLink(long orderCode, String reason);

    PayosVerifiedWebhook verifyWebhook(Webhook body);
}

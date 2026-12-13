package com.company.torquexmoto.service.payment.impl;

import com.company.torquexmoto.exception.PayosConfigurationException;
import com.company.torquexmoto.exception.PayosUnavailableException;
import com.company.torquexmoto.service.payment.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import vn.payos.PayOS;
import vn.payos.exception.PayOSException;
import vn.payos.model.v2.paymentRequests.CreatePaymentLinkRequest;
import vn.payos.model.v2.paymentRequests.CreatePaymentLinkResponse;
import vn.payos.model.v2.paymentRequests.PaymentLink;
import vn.payos.model.v2.paymentRequests.Transaction;
import vn.payos.model.webhooks.Webhook;
import vn.payos.model.webhooks.WebhookData;

import java.util.List;

@Service
public class SdkPayosGateway implements PayosGateway {

    private final @Nullable PayOS payOS;

    @Autowired
    public SdkPayosGateway(@Autowired(required = false) @Nullable PayOS payOS) {
        this.payOS = payOS;
    }

    @Override
    public boolean isConfigured() {
        return payOS != null;
    }

    private PayOS requireClient() {
        if (payOS == null) {
            throw new PayosConfigurationException(
                    "PayOS credentials are not configured. Set PAYOS_CLIENT_ID, PAYOS_API_KEY, and PAYOS_CHECKSUM_KEY."
            );
        }
        return payOS;
    }

    @Override
    public PayosCreateLinkResult createPaymentLink(PayosCreateLinkCommand command) {
        PayOS client = requireClient();
        try {
            CreatePaymentLinkRequest request = CreatePaymentLinkRequest.builder()
                    .orderCode(command.getOrderCode())
                    .amount(command.getAmountVnd())
                    .description(command.getDescription())
                    .returnUrl(command.getReturnUrl())
                    .cancelUrl(command.getCancelUrl())
                    .buyerName(command.getBuyerName())
                    .buyerEmail(command.getBuyerEmail())
                    .expiredAt(command.getExpiredAtEpochSeconds())
                    .build();

            CreatePaymentLinkResponse res = client.paymentRequests().create(request);
            return PayosCreateLinkResult.builder()
                    .orderCode(res.getOrderCode() != null ? res.getOrderCode() : command.getOrderCode())
                    .paymentLinkId(res.getPaymentLinkId())
                    .amountVnd(res.getAmount() != null ? res.getAmount() : command.getAmountVnd())
                    .description(res.getDescription() != null ? res.getDescription() : command.getDescription())
                    .checkoutUrl(res.getCheckoutUrl())
                    .qrCode(res.getQrCode())
                    .accountNumber(res.getAccountNumber())
                    .accountName(res.getAccountName())
                    .bin(res.getBin())
                    .status(res.getStatus() != null ? res.getStatus().getValue() : "PENDING")
                    .build();
        } catch (PayOSException ex) {
            throw new PayosUnavailableException("Failed to create PayOS payment link: " + ex.getMessage(), ex);
        }
    }

    @Override
    public PayosLinkInfo getPaymentLink(long orderCode) {
        PayOS client = requireClient();
        try {
            PaymentLink link = client.paymentRequests().get(orderCode);
            return mapLinkInfo(orderCode, link);
        } catch (PayOSException ex) {
            throw new PayosUnavailableException("Failed to query PayOS payment link: " + ex.getMessage(), ex);
        }
    }

    @Override
    public PayosLinkInfo cancelPaymentLink(long orderCode, String reason) {
        PayOS client = requireClient();
        try {
            PaymentLink link = client.paymentRequests().cancel(orderCode, reason);
            return mapLinkInfo(orderCode, link);
        } catch (PayOSException ex) {
            throw new PayosUnavailableException("Failed to cancel PayOS payment link: " + ex.getMessage(), ex);
        }
    }

    @Override
    public PayosVerifiedWebhook verifyWebhook(Webhook body) {
        PayOS client = requireClient();
        try {
            WebhookData data = client.webhooks().verify(body);
            return PayosVerifiedWebhook.builder()
                    .orderCode(data.getOrderCode() != null ? data.getOrderCode() : 0L)
                    .amount(data.getAmount() != null ? data.getAmount() : 0L)
                    .code(data.getCode())
                    .desc(data.getDesc())
                    .reference(data.getReference())
                    .paymentLinkId(data.getPaymentLinkId())
                    .build();
        } catch (PayOSException ex) {
            throw new IllegalArgumentException("Invalid PayOS webhook payload/signature: " + ex.getMessage(), ex);
        }
    }

    private PayosLinkInfo mapLinkInfo(long fallbackOrderCode, PaymentLink link) {
        String reference = null;
        List<Transaction> txns = link.getTransactions();
        if (txns != null && !txns.isEmpty()) {
            reference = txns.get(txns.size() - 1).getReference();
        }
        return PayosLinkInfo.builder()
                .orderCode(link.getOrderCode() != null ? link.getOrderCode() : fallbackOrderCode)
                .paymentLinkId(link.getId())
                .amount(link.getAmount() != null ? link.getAmount() : 0L)
                .amountPaid(link.getAmountPaid() != null ? link.getAmountPaid() : 0L)
                .status(link.getStatus() != null ? link.getStatus().getValue() : "PENDING")
                .reference(reference)
                .build();
    }
}

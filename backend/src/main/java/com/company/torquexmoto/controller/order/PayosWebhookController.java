package com.company.torquexmoto.controller.order;

import com.company.torquexmoto.service.payment.PayosPaymentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.payos.model.webhooks.Webhook;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/payments/payos")
@RequiredArgsConstructor
public class PayosWebhookController {

    private final PayosPaymentService payosPaymentService;

    @PostMapping("/webhook")
    public ResponseEntity<Map<String, Object>> handleWebhook(@RequestBody Webhook webhookBody) {
        payosPaymentService.handleWebhook(webhookBody);
        return ResponseEntity.ok(Map.of("success", true));
    }
}

package com.company.torquexmoto.service.order;

public interface OrderExpirationService {
    void expireOrderIfUnpaid(Integer orderId);
}

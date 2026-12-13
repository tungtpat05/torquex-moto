-- =============================================
-- V6: PayOS Checkout, Payment Transactions, Showroom Delivery & Drop Coupon
-- =============================================

-- 1. Drop coupon_id FK & discount_amount default constraint on [order], then drop coupon table
DECLARE @fkName NVARCHAR(256);
SELECT @fkName = fk.name
FROM sys.foreign_keys fk
WHERE fk.parent_object_id = OBJECT_ID('[order]')
  AND fk.referenced_object_id = OBJECT_ID('coupon');

IF @fkName IS NOT NULL
    EXEC('ALTER TABLE [order] DROP CONSTRAINT [' + @fkName + ']');

DECLARE @dfDiscount NVARCHAR(256);
SELECT @dfDiscount = dc.name
FROM sys.default_constraints dc
INNER JOIN sys.columns c
    ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
WHERE dc.parent_object_id = OBJECT_ID('[order]')
  AND c.name = 'discount_amount';

IF @dfDiscount IS NOT NULL
    EXEC('ALTER TABLE [order] DROP CONSTRAINT [' + @dfDiscount + ']');

ALTER TABLE [order] DROP COLUMN coupon_id, discount_amount;

DROP TABLE coupon;

-- 2. Extend [order] status constraint and add PayOS / hold / cancellation columns
IF EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE name = 'chk_order_status' AND parent_object_id = OBJECT_ID('[order]')
)
    ALTER TABLE [order] DROP CONSTRAINT chk_order_status;

ALTER TABLE [order]
    ADD CONSTRAINT chk_order_status
        CHECK (order_status IN ('PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'DELIVERY_FAILED', 'CANCELLED'));

ALTER TABLE [order]
    ADD amount_vnd          BIGINT        NOT NULL CONSTRAINT df_order_amount_vnd DEFAULT 0,
        expires_at          DATETIME2     NULL,
        cancelled_at        DATETIME2     NULL,
        cancel_reason       NVARCHAR(500) NULL,
        needs_manual_refund BIT           NOT NULL CONSTRAINT df_order_needs_manual_refund DEFAULT 0,
        updated_at          DATETIME2     NOT NULL CONSTRAINT df_order_updated_at DEFAULT SYSUTCDATETIME();

-- 3. Extend shipment for showroom delivery notes & timestamps
ALTER TABLE shipment
    ADD delivery_note  NVARCHAR(500) NULL,
        delivered_date DATETIME2     NULL,
        updated_at     DATETIME2     NOT NULL CONSTRAINT df_shipment_updated_at DEFAULT SYSUTCDATETIME();

-- 4. Create payment_transaction table for PayOS VietQR checkout
CREATE TABLE payment_transaction
(
    id                  BIGINT IDENTITY PRIMARY KEY,
    order_id            INT           NOT NULL REFERENCES [order] (id) ON DELETE CASCADE,
    payos_order_code    BIGINT        NOT NULL UNIQUE,
    payment_link_id     NVARCHAR(100) NULL,
    amount_vnd          BIGINT        NOT NULL,
    description         NVARCHAR(50)  NOT NULL,
    checkout_url        NVARCHAR(1000) NULL,
    qr_code             NVARCHAR(MAX) NULL,
    account_number      NVARCHAR(100) NULL,
    account_name        NVARCHAR(150) NULL,
    bin                 NVARCHAR(20)  NULL,
    status              NVARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                        CHECK (status IN ('PENDING', 'PAID', 'CANCELLED', 'EXPIRED', 'FAILED')),
    provider_reference  NVARCHAR(100) NULL,
    raw_webhook_payload NVARCHAR(MAX) NULL,
    expired_at          DATETIME2     NOT NULL,
    paid_at             DATETIME2     NULL,
    created_at          DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at          DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE INDEX idx_payment_txn_order_id ON payment_transaction (order_id, created_at DESC);
CREATE INDEX idx_payment_txn_status_exp ON payment_transaction (status, expired_at);
CREATE INDEX idx_order_status_expires_at ON [order] (order_status, payment_status, expires_at);

-- =============================================
-- V5: 1-1 Customer Support Chat Tables
-- =============================================

CREATE TABLE chat_conversation
(
    id                    BIGINT IDENTITY PRIMARY KEY,
    customer_id           INT NOT NULL REFERENCES [user] (id),
    assigned_staff_id     INT NULL REFERENCES [user] (id),
    context_type          NVARCHAR(30) NOT NULL DEFAULT 'GENERAL'
                          CHECK (context_type IN ('GENERAL', 'PRODUCT', 'ORDER')),
    context_id            INT NULL,
    status                NVARCHAR(20) NOT NULL DEFAULT 'WAITING'
                          CHECK (status IN ('WAITING', 'ACTIVE', 'CLOSED')),
    last_message_at       DATETIME2 NULL,
    last_message_preview  NVARCHAR(255) NULL,
    customer_unread_count INT NOT NULL DEFAULT 0,
    staff_unread_count    INT NOT NULL DEFAULT 0,
    version               INT NOT NULL DEFAULT 0,
    created_at            DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at            DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE chat_message
(
    id                   BIGINT IDENTITY PRIMARY KEY,
    conversation_id      BIGINT NOT NULL REFERENCES chat_conversation (id) ON DELETE CASCADE,
    sender_id            INT NULL REFERENCES [user] (id),
    sender_role          NVARCHAR(20) NOT NULL
                         CHECK (sender_role IN ('CUSTOMER', 'STAFF', 'ADMIN', 'SYSTEM')),
    message_type         NVARCHAR(20) NOT NULL DEFAULT 'TEXT'
                         CHECK (message_type IN ('TEXT', 'IMAGE', 'PRODUCT_CARD', 'SYSTEM')),
    content              NVARCHAR(MAX) NULL,
    attachment_url       NVARCHAR(500) NULL,
    attachment_public_id NVARCHAR(255) NULL,
    metadata_json        NVARCHAR(MAX) NULL,
    is_read              BIT NOT NULL DEFAULT 0,
    created_at           DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE UNIQUE INDEX uq_chat_conv_customer_open
    ON chat_conversation (customer_id)
    WHERE status IN ('WAITING', 'ACTIVE');

CREATE INDEX idx_chat_conv_status_last_msg ON chat_conversation (status, last_message_at DESC);
CREATE INDEX idx_chat_conv_customer ON chat_conversation (customer_id, status);
CREATE INDEX idx_chat_conv_staff ON chat_conversation (assigned_staff_id, status);
CREATE INDEX idx_chat_msg_conv_created ON chat_message (conversation_id, created_at DESC, id DESC);

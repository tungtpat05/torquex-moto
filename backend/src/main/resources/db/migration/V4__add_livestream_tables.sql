-- =============================================
-- V4: Racing Livestream Relay & Live Chat Tables
-- =============================================

CREATE TABLE livestream_session
(
    id                  BIGINT IDENTITY PRIMARY KEY,
    created_by          INT NOT NULL REFERENCES [user] (id),
    title               NVARCHAR(200) NOT NULL,
    race_category       NVARCHAR(100) NULL,
    description         NVARCHAR(1000) NULL,
    thumbnail_url       NVARCHAR(500) NULL,
    thumbnail_public_id NVARCHAR(255) NULL,
    source_type         NVARCHAR(20) NOT NULL DEFAULT 'DIRECT_HLS'
                        CHECK (source_type IN ('DIRECT_HLS', 'RELAY_HLS')),
    source_ingest_url   NVARCHAR(1000) NULL,
    source_headers_json NVARCHAR(1000) NULL,
    stream_path         NVARCHAR(100) NOT NULL UNIQUE,
    playback_url        NVARCHAR(500) NULL,
    backup_urls_json    NVARCHAR(MAX) NULL,
    status              NVARCHAR(20) NOT NULL DEFAULT 'SCHEDULED'
                        CHECK (status IN ('SCHEDULED', 'LIVE', 'ENDED')),
    pinned_message_id   BIGINT NULL,
    peak_viewers        INT NOT NULL DEFAULT 0,
    scheduled_at        DATETIME2 NULL,
    started_at          DATETIME2 NULL,
    ended_at            DATETIME2 NULL,
    created_at          DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at          DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE livestream_chat_message
(
    id         BIGINT PRIMARY KEY,
    session_id BIGINT NOT NULL REFERENCES livestream_session (id) ON DELETE CASCADE,
    user_id    INT NOT NULL REFERENCES [user] (id),
    content    NVARCHAR(500) NOT NULL,
    is_deleted BIT NOT NULL DEFAULT 0,
    deleted_by INT NULL REFERENCES [user] (id),
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

CREATE TABLE livestream_ban
(
    id         BIGINT IDENTITY PRIMARY KEY,
    session_id BIGINT NOT NULL REFERENCES livestream_session (id) ON DELETE CASCADE,
    user_id    INT NOT NULL REFERENCES [user] (id),
    banned_by  INT NOT NULL REFERENCES [user] (id),
    reason     NVARCHAR(255) NULL,
    expires_at DATETIME2 NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT uq_live_ban UNIQUE (session_id, user_id)
);

CREATE INDEX idx_live_status_scheduled ON livestream_session (status, scheduled_at DESC);
CREATE INDEX idx_live_msg_session_created ON livestream_chat_message (session_id, created_at DESC, id DESC);

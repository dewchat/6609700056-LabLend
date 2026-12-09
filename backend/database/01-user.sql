CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'member',

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT users_role_check
        CHECK (role IN ('member', 'admin')),

    CONSTRAINT users_email_not_empty
        CHECK (
            LENGTH(TRIM(email)) > 0
            AND email = LOWER(TRIM(email))
        ),

    CONSTRAINT users_name_not_empty
        CHECK (LENGTH(TRIM(name)) > 0)
);
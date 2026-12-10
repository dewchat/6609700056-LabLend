CREATE TABLE IF NOT EXISTS users (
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

CREATE TABLE IF NOT EXISTS equipment (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    name VARCHAR(150) NOT NULL,
    category VARCHAR(100) NOT NULL,

    total_qty INTEGER NOT NULL DEFAULT 0,
    available_qty INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT equipment_name_not_empty
        CHECK (LENGTH(TRIM(name)) > 0),

    CONSTRAINT equipment_category_not_empty
        CHECK (LENGTH(TRIM(category)) > 0),

    CONSTRAINT equipment_total_qty_non_negative
        CHECK (total_qty >= 0),

    CONSTRAINT equipment_available_qty_valid
        CHECK (
            available_qty >= 0
            AND available_qty <= total_qty
        )
);

CREATE TABLE IF NOT EXISTS borrow_records (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id BIGINT NOT NULL,
    equipment_id BIGINT NOT NULL,

    borrowed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    due_date DATE NOT NULL,
    returned_at TIMESTAMPTZ,

    status VARCHAR(20) NOT NULL DEFAULT 'borrowed',

    CONSTRAINT borrow_records_user_fk
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT borrow_records_equipment_fk
        FOREIGN KEY (equipment_id)
        REFERENCES equipment(id)
        ON DELETE RESTRICT,

    CONSTRAINT borrow_records_status_check
        CHECK (status IN ('borrowed', 'returned')),

    CONSTRAINT borrow_records_returned_at_check
        CHECK (
            (status = 'borrowed' AND returned_at IS NULL)
            OR
            (status = 'returned' AND returned_at IS NOT NULL)
        ),

    CONSTRAINT borrow_records_return_time_check
        CHECK (
            returned_at IS NULL
            OR returned_at >= borrowed_at
        )
);

CREATE INDEX IF NOT EXISTS idx_borrow_records_user_id
    ON borrow_records(user_id);

CREATE INDEX IF NOT EXISTS idx_borrow_records_equipment_id
    ON borrow_records(equipment_id);
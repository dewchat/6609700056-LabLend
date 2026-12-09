CREATE TABLE equipment (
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
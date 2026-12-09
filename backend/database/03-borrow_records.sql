CREATE TABLE borrow_records (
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
CREATE INDEX idx_borrow_records_user_id
    ON borrow_records(user_id);

CREATE INDEX idx_borrow_records_equipment_id
    ON borrow_records(equipment_id);

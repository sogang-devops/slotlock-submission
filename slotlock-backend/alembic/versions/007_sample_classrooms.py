"""Add the classroom layout field and two fictional classrooms."""
from datetime import time
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql


revision: str = "007"
down_revision: Union[str, None] = "006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


SEAT_LAYOUT_VALUES = ("FIXED", "MOVABLE")
CLASSROOMS = (
    ("FIXED", 12, "샘플교육관", "1층", "예시강의실 A"),
    ("MOVABLE", 8, "샘플교육관", "2층", "예시강의실 B"),
)


def upgrade() -> None:
    bind = op.get_bind()
    seat_layout = postgresql.ENUM(*SEAT_LAYOUT_VALUES, name="seat_layout")
    seat_layout.create(bind, checkfirst=True)
    op.add_column(
        "spaces",
        sa.Column(
            "seat_layout",
            postgresql.ENUM(*SEAT_LAYOUT_VALUES, name="seat_layout", create_type=False),
            nullable=True,
        ),
    )

    upsert_space = sa.text(
        """
        INSERT INTO spaces (
            description, capacity, building_name, location_detail, space_label,
            space_type, status, seat_layout, deleted_at
        ) VALUES (
            NULL, :capacity, :building_name, :location_detail, :space_label,
            CAST('CLASSROOM' AS space_type), CAST('ACTIVE' AS space_status),
            CAST(:seat_layout AS seat_layout), NULL
        )
        ON CONFLICT ON CONSTRAINT uq_spaces_building_location_detail_label
        DO UPDATE SET
            description = NULL,
            capacity = EXCLUDED.capacity,
            space_type = EXCLUDED.space_type,
            status = EXCLUDED.status,
            seat_layout = EXCLUDED.seat_layout,
            deleted_at = NULL
        RETURNING id
        """
    )
    upsert_hours = sa.text(
        """
        INSERT INTO space_operating_hours (space_id, day_of_week, opened_at, closed_at)
        VALUES (:space_id, :day_of_week, :opened_at, :closed_at)
        ON CONFLICT (space_id, day_of_week)
        DO UPDATE SET opened_at = EXCLUDED.opened_at, closed_at = EXCLUDED.closed_at
        """
    )

    for layout, capacity, building_name, location_detail, space_label in CLASSROOMS:
        space_id = bind.execute(
            upsert_space,
            {
                "seat_layout": layout,
                "capacity": capacity,
                "building_name": building_name,
                "location_detail": location_detail,
                "space_label": space_label,
            },
        ).scalar_one()
        for day_of_week in range(7):
            bind.execute(
                upsert_hours,
                {
                    "space_id": space_id,
                    "day_of_week": day_of_week,
                    "opened_at": time(9, 0),
                    "closed_at": time(22, 0),
                },
            )


def downgrade() -> None:
    # Fictional demo data is intentionally retained on downgrade.
    op.drop_column("spaces", "seat_layout")
    postgresql.ENUM(name="seat_layout").drop(op.get_bind(), checkfirst=True)

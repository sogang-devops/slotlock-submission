"""Seed two fictional seminar rooms."""
from datetime import time
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "008"
down_revision: Union[str, None] = "007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


STUDY_ROOMS = (
    (6, "샘플교육관", "1층", "예시세미나실 A"),
    (4, "샘플교육관", "2층", "예시세미나실 B"),
)


def upgrade() -> None:
    bind = op.get_bind()
    upsert_space = sa.text(
        """
        INSERT INTO spaces (
            description, capacity, building_name, location_detail, space_label,
            space_type, status, deleted_at
        ) VALUES (
            NULL, :capacity, :building_name, :location_detail, :space_label,
            CAST('STUDY_ROOM' AS space_type), CAST('ACTIVE' AS space_status), NULL
        )
        ON CONFLICT ON CONSTRAINT uq_spaces_building_location_detail_label
        DO UPDATE SET
            description = NULL,
            capacity = EXCLUDED.capacity,
            space_type = EXCLUDED.space_type,
            status = EXCLUDED.status,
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

    for capacity, building_name, location_detail, space_label in STUDY_ROOMS:
        space_id = bind.execute(
            upsert_space,
            {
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
    pass

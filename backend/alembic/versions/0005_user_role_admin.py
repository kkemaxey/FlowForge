"""Add the 'admin' value to the user_role enum.

Uses batch_alter_table so it runs on both MySQL (emits ALTER) and SQLite (table
copy), since the test DB is SQLite. Existing 'supervisor' rows are untouched; the
downgrade narrows the enum back and is only safe while no row uses 'admin'.

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005"
down_revision: Union[str, None] = "0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.alter_column(
            "role",
            existing_type=sa.Enum("supervisor", name="user_role"),
            type_=sa.Enum("supervisor", "admin", name="user_role"),
            existing_nullable=False,
        )


def downgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.alter_column(
            "role",
            existing_type=sa.Enum("supervisor", "admin", name="user_role"),
            type_=sa.Enum("supervisor", name="user_role"),
            existing_nullable=False,
        )

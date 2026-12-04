from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

revision: str = "0006"
down_revision: Union[str, None] = "0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLES = (
    "exceptions",
    "assignments",
    "tasks",
    "order_lines",
    "orders",
    "inventory",
    "workers",
    "users",
    "skus",
    "sim_runs",
    "locations",
    "events",
)


def upgrade() -> None:
    for table in TABLES:
        op.drop_table(table)

    op.create_table('events',
    sa.Column('id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('event_type', sa.String(length=48), nullable=False),
    sa.Column('occurred_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=False),
    sa.Column('run_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=True),
    sa.Column('order_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=True),
    sa.Column('task_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=True),
    sa.Column('worker_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=True),
    sa.Column('assignment_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=True),
    sa.Column('payload', sa.JSON(), nullable=True),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('events_event_type_occurred_at_index', 'events', ['event_type', 'occurred_at'], unique=False)
    op.create_index('events_occurred_at_index', 'events', ['occurred_at'], unique=False)
    op.create_table('locations',
    sa.Column('id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('x', sa.Integer(), nullable=False),
    sa.Column('y', sa.Integer(), nullable=False),
    sa.Column('kind', sa.Enum('storage', 'pick_station', 'dock', 'charger', name='location_kind'), nullable=False),
    sa.Column('zone', sa.String(length=8), nullable=True),
    sa.Column('aisle', sa.String(length=8), nullable=True),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('x', 'y', name='locations_x_y_unique')
    )
    op.create_table('sim_runs',
    sa.Column('id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('algorithm', sa.String(length=32), nullable=False),
    sa.Column('seed', sa.Integer(), nullable=False),
    sa.Column('order_rate', sa.Float(), nullable=False),
    sa.Column('started_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=False),
    sa.Column('ended_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=True),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_table('skus',
    sa.Column('id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('code', sa.String(length=32), nullable=False),
    sa.Column('name', sa.String(length=128), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('code')
    )
    op.create_table('users',
    sa.Column('id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('firebase_uid', sa.String(length=128), nullable=False),
    sa.Column('email', sa.String(length=255), nullable=True),
    sa.Column('role', sa.Enum('supervisor', 'admin', name='user_role'), nullable=False),
    sa.Column('created_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('firebase_uid')
    )
    op.create_table('workers',
    sa.Column('id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('name', sa.String(length=64), nullable=False),
    sa.Column('kind', sa.Enum('human', 'robot', name='worker_kind'), nullable=False),
    sa.Column('status', sa.Enum('idle', 'busy', 'down', 'offline', name='worker_status'), nullable=False),
    sa.Column('x', sa.Integer(), nullable=False),
    sa.Column('y', sa.Integer(), nullable=False),
    sa.Column('speed', sa.Float(), server_default='1', nullable=False),
    sa.Column('is_active', sa.Boolean(), server_default='1', nullable=False),
    sa.Column('version', sa.Integer(), server_default='0', nullable=False),
    sa.Column('created_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=False),
    sa.Column('updated_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=False),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('workers_is_active_status_index', 'workers', ['is_active', 'status'], unique=False)
    op.create_table('inventory',
    sa.Column('location_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('sku_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('qty_on_hand', sa.Integer().with_variant(mysql.INTEGER(unsigned=True), 'mysql'), server_default='0', nullable=False),
    sa.Column('qty_reserved', sa.Integer().with_variant(mysql.INTEGER(unsigned=True), 'mysql'), server_default='0', nullable=False),
    sa.ForeignKeyConstraint(['location_id'], ['locations.id'], ),
    sa.ForeignKeyConstraint(['sku_id'], ['skus.id'], ),
    sa.PrimaryKeyConstraint('location_id', 'sku_id')
    )
    op.create_index('inventory_sku_id_index', 'inventory', ['sku_id'], unique=False)
    op.create_table('orders',
    sa.Column('id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('run_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=True),
    sa.Column('external_ref', sa.String(length=64), nullable=False),
    sa.Column('status', sa.Enum('open', 'complete', name='order_status'), nullable=False),
    sa.Column('priority', sa.SmallInteger().with_variant(mysql.TINYINT(), 'mysql'), server_default='0', nullable=False),
    sa.Column('expedited', sa.Boolean(), server_default='0', nullable=False),
    sa.Column('due_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=True),
    sa.Column('created_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=False),
    sa.Column('completed_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=True),
    sa.Column('version', sa.Integer(), server_default='0', nullable=False),
    sa.ForeignKeyConstraint(['run_id'], ['sim_runs.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('external_ref')
    )
    op.create_index('orders_status_due_at_index', 'orders', ['status', 'due_at'], unique=False)
    op.create_table('order_lines',
    sa.Column('id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('order_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('line_no', sa.SmallInteger(), nullable=False),
    sa.Column('sku_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('qty_ordered', sa.Integer().with_variant(mysql.INTEGER(unsigned=True), 'mysql'), nullable=False),
    sa.ForeignKeyConstraint(['order_id'], ['orders.id'], ),
    sa.ForeignKeyConstraint(['sku_id'], ['skus.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('order_id', 'line_no', name='order_lines_order_id_line_no_unique')
    )
    op.create_table('tasks',
    sa.Column('id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('order_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('order_line_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('sku_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('location_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('qty', sa.Integer().with_variant(mysql.INTEGER(unsigned=True), 'mysql'), nullable=False),
    sa.Column('status', sa.Enum('open', 'assigned', 'picked', 'exception', name='task_status'), nullable=False),
    sa.Column('priority', sa.SmallInteger().with_variant(mysql.TINYINT(), 'mysql'), server_default='0', nullable=False),
    sa.Column('version', sa.Integer(), server_default='0', nullable=False),
    sa.Column('created_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=False),
    sa.Column('updated_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=False),
    sa.ForeignKeyConstraint(['location_id'], ['locations.id'], ),
    sa.ForeignKeyConstraint(['order_id'], ['orders.id'], ),
    sa.ForeignKeyConstraint(['order_line_id'], ['order_lines.id'], ),
    sa.ForeignKeyConstraint(['sku_id'], ['skus.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('tasks_location_id_status_index', 'tasks', ['location_id', 'status'], unique=False)
    op.create_index('tasks_order_id_status_index', 'tasks', ['order_id', 'status'], unique=False)
    op.create_index('tasks_status_priority_created_at_index', 'tasks', ['status', 'priority', 'created_at'], unique=False)
    op.create_table('assignments',
    sa.Column('id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('task_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('worker_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('source', sa.Enum('scheduler', 'supervisor', name='assignment_source'), nullable=False),
    sa.Column('algorithm', sa.String(length=32), nullable=True),
    sa.Column('score', sa.Float(), nullable=True),
    sa.Column('assigned_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=False),
    sa.Column('started_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=True),
    sa.Column('ended_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=True),
    sa.Column('outcome', sa.Enum('completed', 'reassigned', 'failed', 'cancelled', name='assignment_outcome'), nullable=True),
    sa.Column('active_task_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), sa.Computed('CASE WHEN ended_at IS NULL THEN task_id END', persisted=True), nullable=True),
    sa.Column('active_worker_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), sa.Computed('CASE WHEN ended_at IS NULL THEN worker_id END', persisted=True), nullable=True),
    sa.ForeignKeyConstraint(['task_id'], ['tasks.id'], ),
    sa.ForeignKeyConstraint(['worker_id'], ['workers.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('active_task_id', name='uq_one_open_per_task'),
    sa.UniqueConstraint('active_worker_id', name='uq_one_open_per_worker')
    )
    op.create_index('assignments_task_id_index', 'assignments', ['task_id'], unique=False)
    op.create_index('assignments_worker_id_assigned_at_index', 'assignments', ['worker_id', 'assigned_at'], unique=False)
    op.create_table('exceptions',
    sa.Column('id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('task_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('assignment_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=True),
    sa.Column('run_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=True),
    sa.Column('type', sa.Enum('stockout', 'jam', 'worker_down', name='exception_type'), nullable=False),
    sa.Column('qty_found', sa.Integer(), nullable=True),
    sa.Column('from_location_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=False),
    sa.Column('rerouted_to_location_id', sa.String(length=36).with_variant(mysql.CHAR(length=36), 'mysql'), nullable=True),
    sa.Column('opened_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=False),
    sa.Column('resolved_at', sa.DateTime().with_variant(mysql.DATETIME(fsp=3), 'mysql'), nullable=True),
    sa.ForeignKeyConstraint(['assignment_id'], ['assignments.id'], ),
    sa.ForeignKeyConstraint(['from_location_id'], ['locations.id'], ),
    sa.ForeignKeyConstraint(['rerouted_to_location_id'], ['locations.id'], ),
    sa.ForeignKeyConstraint(['run_id'], ['sim_runs.id'], ),
    sa.ForeignKeyConstraint(['task_id'], ['tasks.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('exceptions_resolved_at_index', 'exceptions', ['resolved_at'], unique=False)

    if op.get_bind().dialect.name == "mysql":
        op.execute(
            "CREATE TRIGGER events_no_update BEFORE UPDATE ON events FOR EACH ROW "
            "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'events is append-only'"
        )
        op.execute(
            "CREATE TRIGGER events_no_delete BEFORE DELETE ON events FOR EACH ROW "
            "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'events is append-only'"
        )


def downgrade() -> None:
    raise NotImplementedError("0006 rebuilt every table with UUID ids; there is no way back to integer ids")

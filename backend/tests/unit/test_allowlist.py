import pytest

from app.core.errors import ApiError
from app.modules.auth.models import User, UserRole
from app.modules.auth.service import current_app_user, is_allowed, provision_user, require_admin, require_supervisor


@pytest.fixture
def allow(monkeypatch):
    def set_list(value):
        monkeypatch.setenv("ADMIN_EMAILS", value)

    return set_list


def test_listed_email_is_allowed(allow):
    allow("a@flowforge.local,b@flowforge.local")

    assert is_allowed("b@flowforge.local")


def test_matching_ignores_case_and_spaces_in_the_list(allow):
    allow(" Admin@FlowForge.local , other@x.com ")

    assert is_allowed("admin@flowforge.local")
    assert is_allowed("ADMIN@flowforge.LOCAL")


def test_unlisted_email_is_refused(allow):
    allow("a@flowforge.local")

    assert not is_allowed("stranger@example.com")


def test_empty_list_lets_nobody_in(allow):
    allow("")

    assert not is_allowed("a@flowforge.local")


def test_missing_email_is_refused(allow):
    allow("a@flowforge.local")

    assert not is_allowed(None)
    assert not is_allowed("")


def test_partial_match_is_not_enough(allow):
    allow("a@flowforge.local")

    assert not is_allowed("xa@flowforge.local")
    assert not is_allowed("a@flowforge.local.evil.com")


def user(role):
    return User(firebase_uid="uid", email="a@flowforge.local", role=role)


def test_supervisor_gate_admits_supervisors_and_admins():
    for role in (UserRole.supervisor, UserRole.admin):
        assert require_supervisor(user(role)).role is role


def test_admin_gate_admits_only_admins():
    assert require_admin(user(UserRole.admin)).role is UserRole.admin
    with pytest.raises(ApiError) as raised:
        require_admin(user(UserRole.supervisor))

    assert raised.value.status_code == 403


def test_provisioning_an_unlisted_email_is_403_and_writes_nothing(allow, db):
    allow("a@flowforge.local")

    with pytest.raises(ApiError) as raised:
        provision_user(db, {"uid": "u-out", "email": "stranger@example.com"})

    assert raised.value.status_code == 403
    db.rollback()
    assert db.query(User).count() == 0


def test_provisioning_a_listed_email_creates_an_admin(allow, db):
    allow("a@flowforge.local")

    created = provision_user(db, {"uid": "u-a", "email": "a@flowforge.local"})

    assert created.role is UserRole.admin


def test_removing_an_email_from_the_list_locks_them_out_at_once(allow, db):
    allow("a@flowforge.local")
    provision_user(db, {"uid": "u-a", "email": "a@flowforge.local"})
    allow("")

    with pytest.raises(ApiError) as raised:
        current_app_user({"uid": "u-a", "email": "a@flowforge.local"}, db)

    assert raised.value.status_code == 403

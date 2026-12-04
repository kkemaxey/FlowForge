import uuid
from concurrent.futures import ThreadPoolExecutor

import pytest
from pydantic import TypeAdapter, ValidationError

from app.core.database import new_id
from app.core.schemas import Id

ID = TypeAdapter(Id)


def test_new_ids_are_version_7_uuids_in_canonical_form():
    value = new_id()

    parsed = uuid.UUID(value)
    assert parsed.version == 7
    assert parsed.variant == uuid.RFC_4122
    assert value == str(parsed)


def test_new_ids_sort_in_creation_order_even_within_one_millisecond():
    ids = [new_id() for _ in range(5000)]

    assert ids == sorted(ids)
    assert len(set(ids)) == len(ids)


def test_new_ids_stay_unique_across_threads():
    with ThreadPoolExecutor(8) as pool:
        ids = [i for batch in pool.map(lambda _: [new_id() for _ in range(500)], range(8)) for i in batch]

    assert len(set(ids)) == len(ids)


def test_id_type_normalises_any_uuid_spelling():
    value = new_id()

    assert ID.validate_python(value.upper()) == value
    assert ID.validate_python(value.replace("-", "")) == value
    assert ID.validate_python(uuid.UUID(value)) == value


@pytest.mark.parametrize("bad", ["12345", "", "not-a-uuid", "0193f0c2-6b1e-7a3c-8d4f"])
def test_id_type_rejects_anything_else(bad):
    with pytest.raises(ValidationError):
        ID.validate_python(bad)

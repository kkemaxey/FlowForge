import pytest
from pydantic import BaseModel

from app.main import app


def models_with_examples() -> list[type[BaseModel]]:
    found = set()
    stack = list(BaseModel.__subclasses__())
    while stack:
        model = stack.pop()
        stack.extend(model.__subclasses__())
        if model.__module__.startswith("app.") and (model.model_config.get("json_schema_extra") or {}).get("examples"):
            found.add(model)
    return sorted(found, key=lambda m: f"{m.__module__}.{m.__name__}")


MODELS = models_with_examples()


def test_the_main_bodies_have_examples():
    names = {model.__name__ for model in MODELS}
    assert {"OrderCreate", "OrderOut", "WorkerUpdate", "WorkerOut", "ReassignRequest", "ReassignResult"} <= names


@pytest.mark.parametrize("model", MODELS, ids=lambda m: m.__name__)
def test_examples_validate(model):
    for example in model.model_config["json_schema_extra"]["examples"]:
        model.model_validate(example)


def test_examples_appear_in_openapi():
    schemas = app.openapi()["components"]["schemas"]
    for model in MODELS:
        assert schemas[model.__name__].get("examples"), model.__name__

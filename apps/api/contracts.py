import json
from pathlib import Path

from app.main import app
from app.schemas import Batch

for path, schema in [
    ("openapi/sentinel", app.openapi()),
    ("json-schema/batch", Batch.model_json_schema()),
]:
    target = Path("../../contracts", path + ".json")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(schema, indent=2, sort_keys=True) + "\n", encoding="utf-8")

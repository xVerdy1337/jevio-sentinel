from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

Name = Annotated[str, Field(min_length=1, max_length=128, pattern=r"^[a-zA-Z0-9_.-]+$")]
Percent = Annotated[float, Field(ge=0, le=100)]
Text = Annotated[str, Field(min_length=1, max_length=512)]
Severity = Literal["critical", "high", "medium", "low"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Credentials(BaseModel):
    username: Name
    password: Text


class Enrollment(Input):
    enrollment_token: Text
    hostname: Name
    platform: Name
    architecture: Name
    agent_version: Name


class Container(Input):
    name: Name
    state: Literal["running", "paused", "restarting", "created", "exited", "dead", "removing"]
    restarts: int = Field(ge=0, le=2147483647)
    image: Text


class Metrics(Input):
    cpu: Percent
    ram: Percent
    disk: Percent
    rx_bytes: int = Field(ge=0, le=2**64 - 1)
    tx_bytes: int = Field(ge=0, le=2**64 - 1)


class Batch(Input):
    observed_at: float = Field(gt=0, allow_inf_nan=False)
    metrics: Metrics
    containers: list[Container] | None = Field(default=None, max_length=200)
    logs: list[Text] = Field(default_factory=list, max_length=30)


class Manual(Input):
    agent_id: Name
    title: Text
    severity: Severity


class Book(Input):
    title: Text
    steps: list[Text] = Field(min_length=1, max_length=20)


class View(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: float


class Point(Metrics):
    at: float


class HostView(View):
    hostname: str
    architecture: str
    agent_version: str
    platform: str
    demo: bool
    last_heartbeat_at: float
    history: list[Point]
    containers: list[Container]
    logs: list[str]


class IncidentView(View):
    agent_id: str
    title: str
    severity: Severity
    kind: str
    status: str
    resolved_at: float | None


class EventView(View):
    message: str


class Evidence(BaseModel):
    id: str
    source_type: str
    observed_at: float
    description: str


class Finding(Input):
    description: Text
    confidence: float = Field(ge=0, le=1)
    evidence_ids: list[Name] = Field(max_length=16)
    limitations: list[Text] = Field(max_length=4)


class StepView(View):
    agent_type: str
    output: Finding
    duration_ms: int
    model: str
    token_usage: dict[str, int]


class StepUpdate(Input):
    done: bool


class Report(BaseModel):
    completed_steps: list[int] = Field(default_factory=list)
    summary: str
    confidence: float
    alternative: str
    steps: list[str]
    risk: str
    rollback: str


class InvestigationView(View):
    incident_id: str
    status: str
    current_stage: str
    completed_at: float | None
    approved_at: float | None
    report: Report | None


class RunbookView(View, Book):
    kind: str


class Dashboard(BaseModel):
    assignees: dict[str, str]
    username: str
    workspace: str
    model: str
    agents: list[HostView]
    incidents: list[IncidentView]
    investigations: list[InvestigationView]
    runbooks: list[RunbookView]

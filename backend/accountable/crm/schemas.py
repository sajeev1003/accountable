"""What goes into the API and comes out of it, with a plain-English message for each thing that can be wrong."""

import re
from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import AfterValidator, AwareDatetime, BaseModel, Field, ValidationError, WrapValidator
from pydantic_core import PydanticCustomError

from accountable.crm.stages import Stage
from accountable.crm.tables import MAX_VALUE

LARGEST_ID = 2**63 - 1
MAX_DESCRIPTION = 2000

EMAIL = re.compile(r"[^\s@]+@[^\s@.]+(\.[^\s@.]+)+")
WEB_ADDRESS = re.compile(r"https?://[^\s/?#@:.]+(\.[^\s/?#@:.]+)+(:\d{1,5})?([/?#]\S*)?", re.IGNORECASE)


def says(message: str) -> WrapValidator:
    """Replaces whatever technical message a field would give with a plain one."""

    def check(value: Any, validate: Any) -> Any:
        try:
            return validate(value)
        except ValidationError:
            raise PydanticCustomError("plain", message) from None

    return WrapValidator(check)


def _trim(value: str) -> str:
    return value.strip()


def _blank_is_none(value: str | None) -> str | None:
    return (value or "").strip() or None


def _email(value: str | None) -> str | None:
    if value is not None and not EMAIL.fullmatch(value):
        raise ValueError
    return value


def _web_address(value: str | None) -> str | None:
    if value is None:
        return None
    if not re.match(r"[a-z][a-z0-9+.-]*://", value, re.IGNORECASE):
        value = f"https://{value}"
    if not WEB_ADDRESS.fullmatch(value):
        raise ValueError
    return value


OptionalText = Annotated[str | None, AfterValidator(_blank_is_none), says("Enter some text, or leave it blank")]
Email = Annotated[
    str | None,
    AfterValidator(_blank_is_none),
    AfterValidator(_email),
    says("Enter an email address, such as dana@harborlogistics.example"),
]
WebAddress = Annotated[
    str | None,
    AfterValidator(_blank_is_none),
    AfterValidator(_web_address),
    says("Enter a web address, such as harborlogistics.example"),
]


def _required(value: str) -> str:
    if not value:
        raise ValueError
    return value


def _short_enough(value: str) -> str:
    if len(value) > MAX_DESCRIPTION:
        raise PydanticCustomError("plain", f"Keep it to {MAX_DESCRIPTION:,} characters or fewer")
    return value


Name = Annotated[str, AfterValidator(_trim), AfterValidator(_required), says("Enter a name")]
Description = Annotated[
    Annotated[str, AfterValidator(_trim), AfterValidator(_required), says("Enter a description")],
    AfterValidator(_short_enough),
]
Link = Annotated[int | None, Field(ge=1, le=LARGEST_ID), says("Choose one from the list")]
Status = Annotated[Literal["lead", "qualified", "customer"], says("Choose a status")]
DealStage = Annotated[Stage, says("Choose a stage")]
Value = Annotated[
    int, Field(strict=True, ge=0, le=MAX_VALUE), says(f"Enter whole dollars, from $0 to ${MAX_VALUE:,}")
]
Probability = Annotated[int, Field(strict=True, ge=0, le=100), says("Enter a whole number from 0 to 100")]
CloseDate = Annotated[date, says("Choose a close date")]
FollowUpDate = Annotated[date | None, says("Choose a follow-up date, or leave it blank")]
LoggedType = Annotated[Literal["note", "call", "email"], says("Choose note, call or email")]
OccurredAt = Annotated[AwareDatetime, says("Enter the date and time it happened")]
Done = Annotated[bool, Field(strict=True), says("Choose done or not done")]

# A field that must be filled in, even if it isn't sent at all.
MUST_HAVE = Field(default=None, validate_default=True)


class OrganizationPatch(BaseModel):
    name: Name = None
    website: WebAddress = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationNew(OrganizationPatch):
    name: Name = MUST_HAVE


class ContactPatch(BaseModel):
    name: Name = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: Link = None
    status: Status = None


class ContactNew(ContactPatch):
    name: Name = MUST_HAVE
    status: Status = "lead"


class DealPatch(BaseModel):
    name: Name = None
    organization_id: Link = None
    contact_id: Link = None
    stage: DealStage = None
    value: Value = None
    probability: Probability = None
    close_date: CloseDate = None


class DealNew(DealPatch):
    name: Name = MUST_HAVE
    stage: DealStage = MUST_HAVE
    value: Value = MUST_HAVE


class DealMove(BaseModel):
    stage: DealStage = MUST_HAVE
    index: Annotated[int, Field(strict=True, ge=0), says("Choose a place in the column")] = MUST_HAVE


class ActivityPatch(BaseModel):
    type: LoggedType = None
    description: Description = None
    occurred_at: OccurredAt = None
    follow_up_date: FollowUpDate = None
    done: Done = None


class ActivityNew(ActivityPatch):
    type: LoggedType = MUST_HAVE
    description: Description = MUST_HAVE
    contact_id: Link = None
    deal_id: Link = None
    done: Done = False


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime


class Contact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    status: str
    created_at: datetime
    updated_at: datetime


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int | None
    contact_id: int | None
    stage: Stage
    value: int
    probability: int
    close_date: date
    position: int
    created_at: datetime
    updated_at: datetime


class NamedContact(BaseModel):
    id: int
    name: str


class SavedDeal(Deal):
    """A deal that was just added, edited or moved, and who became a customer because of it, if anyone."""

    new_customer: NamedContact | None


class Activity(BaseModel):
    id: int
    type: str
    contact_id: int | None
    deal_id: int | None
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    from_stage: Stage | None
    to_stage: Stage | None
    created_at: datetime
    updated_at: datetime

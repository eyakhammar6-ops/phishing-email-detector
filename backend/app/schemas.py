from datetime import datetime

from pydantic import BaseModel, Field


class RegisterIn(BaseModel):
    username: str = Field(pattern=r"^[a-z0-9._-]{3,30}$")
    display_name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=6, max_length=200)


class LoginIn(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    id: int
    username: str
    display_name: str
    email: str
    auto_reply_enabled: bool
    auto_reply_text: str

    model_config = {"from_attributes": True}


class TokenOut(BaseModel):
    token: str
    user: UserOut


class AutoReplyIn(BaseModel):
    enabled: bool
    text: str = Field(default="", max_length=2000)


class MessageSummary(BaseModel):
    id: int
    folder: str
    from_name: str
    from_address: str
    to_address: str
    subject: str
    preview: str
    is_read: bool
    is_external: bool
    risk_score: int
    verdict: str
    categories: list[str]
    created_at: datetime


class MessageOut(BaseModel):
    id: int
    folder: str
    from_name: str
    from_address: str
    to_address: str
    reply_to: str | None
    subject: str
    body_text: str
    body_html: str | None
    headers: dict
    attachments: list
    is_read: bool
    is_external: bool
    risk_score: int
    verdict: str
    analysis: dict
    user_label: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class SendIn(BaseModel):
    to: str = Field(min_length=1, max_length=320)
    subject: str = Field(default="", max_length=500)
    body: str = Field(default="", max_length=50_000)


class ExternalIn(BaseModel):
    """Test route: simulate an email arriving from the outside world."""

    to: str = Field(min_length=1, max_length=320)
    from_name: str = Field(default="", max_length=200)
    from_address: str = Field(min_length=3, max_length=320)
    reply_to: str | None = Field(default=None, max_length=320)
    subject: str = Field(default="", max_length=500)
    body_text: str = Field(default="", max_length=50_000)
    body_html: str | None = Field(default=None, max_length=200_000)
    headers: dict[str, str] = Field(default_factory=dict)
    attachments: list[str] = Field(default_factory=list)


class ReportIn(BaseModel):
    label: str = Field(pattern=r"^(phishing|spam|bec|prompt_injection|safe)$")


class MoveIn(BaseModel):
    folder: str = Field(pattern=r"^(inbox|suspicious|trash)$")


class ChatTurn(BaseModel):
    role: str = Field(pattern=r"^(user|assistant)$")
    content: str = Field(max_length=8000)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    message_id: int | None = None
    history: list[ChatTurn] = Field(default_factory=list, max_length=20)


class DraftIn(BaseModel):
    instructions: str = Field(default="", max_length=1000)


class ReminderIn(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    due_at: datetime | None = None
    message_id: int | None = None


class ReminderOut(BaseModel):
    id: int
    text: str
    due_at: datetime | None
    done: bool
    message_id: int | None
    created_at: datetime

    model_config = {"from_attributes": True}


class ReminderPatch(BaseModel):
    done: bool

from pydantic import BaseModel


class BoxCreate(BaseModel):
    x: float
    y: float
    w: float
    h: float
    block_type: str
    deteriorations: list[str] = ["normal"]


class BoxUpdate(BaseModel):
    x: float | None = None
    y: float | None = None
    w: float | None = None
    h: float | None = None
    block_type: str | None = None


class DeteriorationsUpdate(BaseModel):
    deteriorations: list[str]


class BoxRead(BaseModel):
    id: int
    image_id: int
    x: float
    y: float
    w: float
    h: float
    block_type: str | None
    deteriorations: list[str]
    created_at: str
    updated_at: str

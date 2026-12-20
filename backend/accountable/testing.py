"""An address that replaces all the data, for the end-to-end tests. main.py only adds it when testing is on."""

from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel

from accountable.core.db import writing
from accountable.crm import sample_data

router = APIRouter(prefix="/api/test")


class Reset(BaseModel):
    data: Literal["sample", "large", "empty"] = "sample"


@router.post("/reset")
def reset(body: Reset, request: Request) -> dict[str, int]:
    with writing(request.app.state.engine) as connection:
        sample_data.remove_everything(connection)
        if body.data != "empty":
            sample_data.fill(connection, sample_data.LARGE if body.data == "large" else sample_data.NORMAL)
        return sample_data.count_everything(connection)

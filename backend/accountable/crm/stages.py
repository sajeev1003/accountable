"""The pipeline's stages, in order, with each one's name and usual probability of close."""

from typing import Literal, get_args

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]

STAGES: tuple[Stage, ...] = get_args(Stage)
OPEN_STAGES: tuple[Stage, ...] = ("new", "qualified", "proposal", "negotiation")

STAGE_NAMES: dict[Stage, str] = {stage: stage.capitalize() for stage in STAGES}

USUAL_PROBABILITY: dict[Stage, int] = {
    "new": 5,
    "qualified": 20,
    "proposal": 40,
    "negotiation": 70,
    "won": 100,
    "lost": 0,
}


def is_open(stage: Stage) -> bool:
    return stage in OPEN_STAGES

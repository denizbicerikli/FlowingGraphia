"""Real-time Desktop <-> Mobile state synchronization & zero-loss auto-save (100% Python)."""
import json
import os
import tempfile
import time
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .projects import ROOT

router = APIRouter(prefix="/api/sync")
SYNC_FILE = ROOT / "_sync_state.json"


class SyncPatch(BaseModel):
    theme: str | None = Field(default=None, max_length=32)
    preferences: dict[str, Any] | None = None
    active_project_id: str | None = Field(default=None, max_length=128)
    active_route: str | None = Field(default=None, max_length=64)
    pinned: list[str] | None = Field(default=None, max_length=500)
    tags: dict[str, list[str]] | None = None
    client_id: str | None = Field(default=None, max_length=64)


def _read_state() -> dict[str, Any]:
    if not SYNC_FILE.is_file():
        return {
            "version": 0,
            "updated_at": 0.0,
            "theme": "light",
            "preferences": {},
            "active_project_id": None,
            "active_route": "/",
            "pinned": [],
            "tags": {},
            "last_client": "",
        }
    try:
        return json.loads(SYNC_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {
            "version": 0,
            "updated_at": 0.0,
            "theme": "light",
            "preferences": {},
            "active_project_id": None,
            "active_route": "/",
            "pinned": [],
            "tags": {},
            "last_client": "",
        }


def _write_state(state: dict[str, Any]) -> dict[str, Any]:
    ROOT.mkdir(parents=True, exist_ok=True)
    raw = json.dumps(state, ensure_ascii=False, indent=2).encode("utf-8")
    fd, tmp_name = tempfile.mkstemp(dir=ROOT, prefix=".sync-", suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(raw)
        os.replace(tmp_name, SYNC_FILE)
    except Exception:
        Path(tmp_name).unlink(missing_ok=True)
        raise
    return state


@router.get("/state")
def get_sync_state():
    return _read_state()


@router.post("/state")
def update_sync_state(patch: SyncPatch):
    state = _read_state()
    changed = False
    if patch.theme is not None and patch.theme != state.get("theme"):
        state["theme"] = patch.theme
        changed = True
    if patch.preferences is not None:
        merged = {**(state.get("preferences") or {}), **patch.preferences}
        if merged != state.get("preferences"):
            state["preferences"] = merged
            changed = True
    if patch.active_project_id is not None and patch.active_project_id != state.get("active_project_id"):
        state["active_project_id"] = patch.active_project_id or None
        changed = True
    if patch.active_route is not None and patch.active_route != state.get("active_route"):
        state["active_route"] = patch.active_route
        changed = True
    if patch.pinned is not None and patch.pinned != state.get("pinned"):
        state["pinned"] = patch.pinned
        changed = True
    if patch.tags is not None and patch.tags != state.get("tags"):
        state["tags"] = patch.tags
        changed = True
    if changed:
        state["version"] = int(state.get("version", 0)) + 1
        state["updated_at"] = round(time.time(), 3)
        state["last_client"] = patch.client_id or ""
        try:
            _write_state(state)
        except Exception as err:
            raise HTTPException(500, f"Could not persist sync state: {err}") from err
    return state

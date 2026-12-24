"""Restricted Challenge Host Runner (only component with Docker socket access)."""

from __future__ import annotations

import hashlib
import hmac
import os
import time
import uuid
from dataclasses import dataclass, field
from typing import Any

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

RUNNER_SERVICE_KEY = os.environ.get("RUNNER_SERVICE_KEY", "dev-runner-service-key")
CHALLENGE_HOST_BASE = os.environ.get("CHALLENGE_HOST_BASE_URL", "http://localhost")

app = FastAPI(title="AutoCTF Restricted Challenge Runner", version="1.0.0")


@dataclass
class ManagedContainer:
    instance_id: str
    container_id: str
    team_id: str
    challenge_id: str
    image_digest: str
    network_name: str
    access_url: str
    expires_at: float
    status: str = "running"
    security_profile: dict[str, Any] = field(default_factory=dict)


APPROVED_DIGESTS: set[str] = set()
CONTAINERS: dict[str, ManagedContainer] = {}


def _verify_sig(raw_body: bytes, sig: str | None) -> None:
    if not sig:
        raise HTTPException(status_code=401, detail="Missing runner signature")
    expected = hmac.new(RUNNER_SERVICE_KEY.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        raise HTTPException(status_code=403, detail="Invalid runner signature")


class ApproveDigestReq(BaseModel):
    image_digest: str


class StartContainerReq(BaseModel):
    image_digest: str
    team_id: str
    challenge_id: str
    flag: str
    ttl_minutes: int = 45


class StopContainerReq(BaseModel):
    instance_id: str


class ExtendContainerReq(BaseModel):
    instance_id: str
    minutes: int = 15


def _docker_client_or_none():
    try:
        import docker

        client = docker.from_env()
        client.ping()
        return client
    except Exception:
        return None


def _is_container_gone(exc: Exception) -> bool:
    """True when a Docker error means the container no longer exists."""
    name = type(exc).__name__.lower()
    text = str(exc).lower()
    return "notfound" in name or "404" in text or "no such" in text


@app.get("/healthz")
def healthz():
    return {"status": "ok", "docker_connected": _docker_client_or_none() is not None}


@app.post("/internal/approve-digest")
def approve_digest(body: ApproveDigestReq, x_runner_signature: str | None = Header(default=None)):
    _verify_sig(body.model_dump_json().encode("utf-8"), x_runner_signature)
    APPROVED_DIGESTS.add(body.image_digest)
    return {"approved": True, "image_digest": body.image_digest}


@app.post("/internal/start")
def start_container(body: StartContainerReq, x_runner_signature: str | None = Header(default=None)):
    _verify_sig(body.model_dump_json().encode("utf-8"), x_runner_signature)
    if body.image_digest not in APPROVED_DIGESTS:
        raise HTTPException(status_code=403, detail="Image digest not approved")

    instance_id = f"inst-{uuid.uuid4().hex[:10]}"
    net_name = f"autoctf_net_{body.team_id.replace(':', '_')[:20]}"
    exp = time.time() + body.ttl_minutes * 60
    security_profile = {
        "user": "10001:10001",
        "cap_drop": ["ALL"],
        "security_opt": ["no-new-privileges:true"],
        "cpus": "0.5",
        "mem_limit": "256m",
        "pids_limit": 64,
        "read_only": True,
        "internal_network": True,
        "egress_blocked": True,
    }

    client = _docker_client_or_none()
    if client is not None:
        # Ensure per-team isolated internal network (no outbound internet, no platform DB route)
        nets = [n for n in client.networks.list(names=[net_name])]
        if not nets:
            client.networks.create(net_name, driver="bridge", internal=True)
        ctr = client.containers.run(
            body.image_digest,
            detach=True,
            name=f"autoctf_{instance_id}",
            environment={"FLAG": body.flag, "PORT": "5000"},
            user="10001:10001",
            cap_drop=["ALL"],
            security_opt=["no-new-privileges:true"],
            mem_limit="256m",
            nano_cpus=500_000_000,
            pids_limit=64,
            read_only=True,
            tmpfs={"/tmp": "rw,noexec,nosuid,size=32m"},
            network=net_name,
            ports={"5000/tcp": None},
        )
        ctr.reload()
        host_port = ctr.attrs["NetworkSettings"]["Ports"]["5000/tcp"][0]["HostPort"]
        ctr_id = ctr.id[:12]
        access_url = f"{CHALLENGE_HOST_BASE}:{host_port}"
    else:
        raise HTTPException(status_code=503, detail="Docker daemon unavailable on challenge host")

    rec = ManagedContainer(
        instance_id=instance_id,
        container_id=ctr_id,
        team_id=body.team_id,
        challenge_id=body.challenge_id,
        image_digest=body.image_digest,
        network_name=net_name,
        access_url=access_url,
        expires_at=exp,
        security_profile=security_profile,
    )
    CONTAINERS[instance_id] = rec
    return {
        "instance_id": instance_id,
        "container_id": ctr_id,
        "access_url": access_url,
        "expires_at": exp,
        "security_profile": security_profile,
    }


@app.post("/internal/stop")
def stop_container(body: StopContainerReq, x_runner_signature: str | None = Header(default=None)):
    _verify_sig(body.model_dump_json().encode("utf-8"), x_runner_signature)
    rec = CONTAINERS.get(body.instance_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Instance not found")
    client = _docker_client_or_none()
    if client is not None:
        try:
            ctr = client.containers.get(rec.container_id)
            ctr.stop(timeout=3)
            ctr.remove(force=True)
        except Exception as exc:
            # Only "already gone" counts as success; a real Docker failure must
            # not be reported as a stopped instance (container would linger).
            if not _is_container_gone(exc):
                raise HTTPException(
                    status_code=502,
                    detail=f"Docker failed to stop container: {exc}",
                ) from exc
    rec.status = "stopped"
    return {"instance_id": rec.instance_id, "status": "stopped"}


@app.post("/internal/extend")
def extend_container(body: ExtendContainerReq, x_runner_signature: str | None = Header(default=None)):
    _verify_sig(body.model_dump_json().encode("utf-8"), x_runner_signature)
    rec = CONTAINERS.get(body.instance_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Instance not found")
    rec.expires_at = time.time() + body.minutes * 60
    return {"instance_id": rec.instance_id, "expires_at": rec.expires_at}


@app.post("/internal/reap")
def reap_expired(x_runner_signature: str | None = Header(default=None)):
    _verify_sig(b"{}", x_runner_signature)
    now = time.time()
    reaped: list[str] = []
    failed: list[str] = []
    client = _docker_client_or_none()
    for iid, rec in list(CONTAINERS.items()):
        if rec.status == "running" and rec.expires_at <= now:
            if client is not None:
                try:
                    ctr = client.containers.get(rec.container_id)
                    ctr.stop(timeout=2)
                    ctr.remove(force=True)
                except Exception as exc:
                    # Keep the record running and report the failure instead of
                    # pretending the container was removed.
                    if not _is_container_gone(exc):
                        failed.append(iid)
                        continue
            rec.status = "expired"
            reaped.append(iid)
    return {"reaped": reaped, "failed": failed}

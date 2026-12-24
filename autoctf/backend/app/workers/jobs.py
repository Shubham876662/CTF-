"""Generation worker job runner (used by RQ or synchronous fallback in tests)."""

from __future__ import annotations

import uuid
from pathlib import Path

from autoctf_factory.flags import make_flag
from autoctf_factory.llm import get_llm_provider
from autoctf_factory.pipeline import run_generation_pipeline
from autoctf_factory.selector import SelectionRequest, discover_templates, select_templates
from sqlalchemy.orm import Session

from ..config import settings
from ..models import (
    Challenge,
    ChallengeHint,
    DesignRecord,
    DifficultyPrediction,
    DockerImage,
    GenerationJob,
    LLMCall,
    QualityCheck,
)


def execute_generation_job(db: Session, job_id: str) -> GenerationJob:
    job = db.get(GenerationJob, job_id)
    if not job:
        raise ValueError(f"GenerationJob {job_id} not found")

    job.status = "running"
    db.commit()

    req_data = job.request_payload
    catalog = discover_templates(Path(settings.templates_dir))
    sel = select_templates(
        catalog,
        SelectionRequest(
            category=req_data["category"],
            challenge_type=req_data.get("challenge_type"),
            difficulty=req_data["difficulty"],
            theme=req_data.get("theme", "hospital"),
            count=int(req_data.get("count", 1)),
            seed=int(req_data.get("seed", 1)),
        ),
    )

    llm_name = str(req_data.get("llm_provider") or settings.llm_provider)
    llm = get_llm_provider(llm_name)
    artifacts_root = Path(settings.artifacts_dir)
    created_ids: list[str] = []

    try:
        for idx, tpl in enumerate(sel.templates):
            cid = f"chl-{uuid.uuid4().hex[:10]}"
            seed = int(req_data.get("seed", 1)) + idx
            test_flag = make_flag(settings.flag_hmac_secret.encode("utf-8"), "__validation__", cid, str(seed))
            res = run_generation_pipeline(
                template=tpl,
                seed=seed,
                difficulty=req_data["difficulty"],
                theme=sel.effective_theme,
                test_flag=test_flag,
                artifacts_root=artifacts_root,
                llm=llm,
                challenge_id=cid,
            )

            for call in res.llm_calls:
                db.add(
                    LLMCall(
                        prompt_hash=call.prompt_hash,
                        provider=call.provider,
                        model=call.model,
                        latency_ms=call.latency_ms,
                        prompt_tokens=call.prompt_tokens,
                        completion_tokens=call.completion_tokens,
                        schema_valid=call.schema_valid,
                    )
                )

            design_rec = DesignRecord(
                template_id=tpl.id,
                template_version=tpl.version,
                seed=res.seed,
                source=res.design_source,
                design_hash=res.design_hash,
                design_json=res.design,
            )
            db.add(design_rec)
            db.flush()

            sc = res.design.get("scenario", {})
            title = sc.get("title") or sc.get("site_name") or f"{tpl.id} #{res.seed}"
            ch_status = res.quality_report["validation_status"]
            points = int(req_data.get("points") or {"easy": 100, "medium": 250, "hard": 500}.get(req_data["difficulty"], 150))

            ch = Challenge(
                id=cid,
                event_id=job.event_id,
                design_id=design_rec.id,
                template_id=tpl.id,
                title=title,
                description=sc.get("story", ""),
                category=tpl.category,
                delivery=tpl.delivery,
                difficulty=req_data["difficulty"],
                points=points,
                status=ch_status,
                image_digest=res.compiled.get("image_digest") or (f"sha256:{res.design_hash}" if tpl.delivery == "docker" else None),
                file_path=str(artifacts_root / "challenges" / cid),
            )
            db.add(ch)

            for lvl, hint_text in enumerate(res.design.get("hints", []), start=1):
                db.add(
                    ChallengeHint(
                        challenge_id=cid,
                        level=lvl,
                        content=hint_text,
                        penalty_points=(lvl - 1) * 15,
                    )
                )

            db.add(
                QualityCheck(
                    challenge_id=cid,
                    report_json=res.quality_report,
                    total_score=res.quality_report["total_score"],
                    validation_status=ch_status,
                )
            )
            db.add(
                DifficultyPrediction(
                    challenge_id=cid,
                    features_json=res.difficulty_prediction["features"],
                    rule_version=res.difficulty_prediction["rule_version"],
                    predicted_level=res.difficulty_prediction["predicted_difficulty"],
                )
            )
            if tpl.delivery == "docker":
                db.add(
                    DockerImage(
                        challenge_id=cid,
                        image_tag=f"autoctf/{tpl.id}:{res.design_hash}",
                        image_digest=ch.image_digest or f"sha256:{res.design_hash}",
                        approved=False,
                    )
                )

            created_ids.append(cid)

        job.generated_challenge_ids = created_ids
        job.status = "completed"
        db.commit()
    except Exception as exc:
        job.status = "failed"
        job.error_message = str(exc)
        db.commit()
        raise

    return job


def execute_generation_job_by_id(job_id: str) -> None:
    """RQ entry point: open a fresh session and run a queued generation job."""
    from .. import database as _database

    db = _database.SessionLocal()
    try:
        execute_generation_job(db, job_id)
    except Exception as exc:
        try:
            db.rollback()
            job = db.get(GenerationJob, job_id)
            if job and job.status not in ("completed", "failed"):
                job.status = "failed"
                job.error_message = str(exc)
                db.commit()
        except Exception:
            db.rollback()
    finally:
        db.close()

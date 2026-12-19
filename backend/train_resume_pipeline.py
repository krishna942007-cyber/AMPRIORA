"""Stage 3 & 4 Training Dataset Exporter and SFT Configuration Builder for AMPRIORA.

Usage:
  python train_resume_pipeline.py --out training_data
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any

from ai_guardrails import redact_pii_text
from resume_ai import build_sft_examples


def validate_sft_example(example: dict[str, Any]) -> tuple[bool, str]:
    """Verify chat SFT tuple structure and confirm no unredacted emails remain."""
    msgs = example.get("messages")
    if not isinstance(msgs, list) or len(msgs) != 3:
        return False, "Expected [system, user, assistant] messages"
    roles = [m.get("role") for m in msgs]
    if roles != ["system", "user", "assistant"]:
        return False, f"Unexpected roles: {roles}"
    joined = "\n".join(str(m.get("content") or "") for m in msgs)
    if re.search(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b", joined):
        return False, "Found unredacted email in training sample"
    try:
        parsed_assistant = json.loads(msgs[2]["content"])
        if not isinstance(parsed_assistant, dict) or not parsed_assistant.get("improved"):
            return False, "Assistant output missing 'improved' field"
    except Exception as exc:
        return False, f"Assistant response is not valid JSON: {exc}"
    return True, "ok"


def export_sft_dataset(out_dir: Path, limit: int = 1000, val_ratio: float = 0.15) -> dict[str, Any]:
    """Export validated train/val JSONL files and a QLoRA/Gemini fine-tuning manifest."""
    out_dir.mkdir(parents=True, exist_ok=True)
    raw_examples = build_sft_examples(limit=limit, include_corpus_seed=True)

    valid_rows: list[dict[str, Any]] = []
    skipped = 0
    for ex in raw_examples:
        # Ensure all text has PII scrubbed prior to validation
        for m in ex.get("messages") or []:
            m["content"] = redact_pii_text(str(m.get("content") or ""))
        ok, _reason = validate_sft_example(ex)
        if ok:
            valid_rows.append({"messages": ex["messages"]})
        else:
            skipped += 1

    split_idx = max(1, int(len(valid_rows) * (1.0 - val_ratio))) if len(valid_rows) > 1 else len(valid_rows)
    train_rows = valid_rows[:split_idx]
    val_rows = valid_rows[split_idx:] or valid_rows[:1]

    train_path = out_dir / "ampriora_resume_train.jsonl"
    val_path = out_dir / "ampriora_resume_val.jsonl"
    manifest_path = out_dir / "sft_config.json"

    train_path.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in train_rows) + "\n", encoding="utf-8")
    val_path.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in val_rows) + "\n", encoding="utf-8")

    manifest = {
        "project": "ampriora-resume-architect",
        "train_examples": len(train_rows),
        "val_examples": len(val_rows),
        "skipped_invalid": skipped,
        "recommended_base_models": [
            "gemini-2.5-flash (Google AI Studio / Vertex AI Supervised Tuning)",
            "Qwen/Qwen2.5-7B-Instruct (QLoRA r=16, lora_alpha=32, lr=2e-4)",
            "meta-llama/Llama-3.1-8B-Instruct (QLoRA r=16, epochs=3)",
        ],
        "train_file": str(train_path),
        "val_file": str(val_path),
    }
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export AMPRIORA Resume Builder SFT JSONL dataset.")
    parser.add_argument("--out", default=str(Path(__file__).resolve().parent / "training_data"))
    parser.add_argument("--limit", type=int, default=1000)
    args = parser.parse_args()
    summary = export_sft_dataset(Path(args.out), limit=args.limit)
    print(json.dumps(summary, indent=2))

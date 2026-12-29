#!/usr/bin/env python3
"""
Generate high-resolution PBR .glb assets from concept art using the local
ComfyUI TRELLIS.2-4B (Apple Silicon MPS + Metal) pipeline.

Usage:
  PYTORCH_ENABLE_MPS_FALLBACK=1 /Users/arthurv/Documents/ComfyUI/.venv/bin/python \
    scripts/generate_glb.py \
    --input docs/concepts/eva_suit_concept.jpg \
    --output public/models/eva_suit.glb \
    --pipeline-type 1024_cascade \
    --texture-size 2048 \
    --steps 12 \
    --seed 42
"""

import argparse
import os
import shutil
import sys
from pathlib import Path

os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")
os.environ.setdefault("ATTN_BACKEND", "sdpa")
os.environ.setdefault("SPARSE_ATTN_BACKEND", "sdpa")

COMFY_CUSTOM_NODES = Path("/Users/arthurv/Documents/ComfyUI/custom_nodes")
TRELLIS_NODE_DIR = COMFY_CUSTOM_NODES / "ComfyUI-TRELLIS.2-mac"
sys.path.insert(0, str(COMFY_CUSTOM_NODES))
sys.path.insert(0, str(TRELLIS_NODE_DIR / "TRELLIS.2"))

import numpy as np
import torch
from PIL import Image


def main():
    parser = argparse.ArgumentParser(description="Generate PBR GLB via local ComfyUI TRELLIS.2-4B")
    parser.add_argument("--input", required=True, help="Input concept image path")
    parser.add_argument("--output", required=True, help="Output .glb file path")
    parser.add_argument("--model-path", default="microsoft/TRELLIS.2-4B")
    parser.add_argument("--pipeline-type", default="1024_cascade", choices=["512", "1024", "1024_cascade"])
    parser.add_argument("--texture-size", type=int, default=2048, choices=[512, 1024, 2048])
    parser.add_argument("--steps", type=int, default=12)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--no-rembg", action="store_true")
    args = parser.parse_args()

    # Load custom node package cleanly (directory name contains dots)
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "comfy_trellis2_mac",
        str(TRELLIS_NODE_DIR / "__init__.py"),
        submodule_search_locations=[str(TRELLIS_NODE_DIR)],
    )
    pkg = importlib.util.module_from_spec(spec)
    sys.modules["comfy_trellis2_mac"] = pkg
    spec.loader.exec_module(pkg)
    node = pkg.NODE_CLASS_MAPPINGS["Trellis2Shape"]()

    img = Image.open(args.input).convert("RGB")
    arr = np.asarray(img, dtype=np.float32) / 255.0
    tensor = torch.from_numpy(arr).unsqueeze(0)

    print(f"[generate_glb] Input: {args.input} ({img.size[0]}x{img.size[1]})")
    print(f"[generate_glb] Model: {args.model_path} | pipeline={args.pipeline_type} | tex={args.texture_size} | steps={args.steps} | seed={args.seed}")
    (glb_path_str,) = node.generate_shape(
        image=tensor,
        model_path=args.model_path,
        pipeline_type=args.pipeline_type,
        seed=args.seed,
        steps=args.steps,
        texture_size=args.texture_size,
        no_texture=False,
        rembg=not args.no_rembg,
    )

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(glb_path_str, out_path)
    size_mb = out_path.stat().st_size / (1024 * 1024)
    print(f"[generate_glb] Saved {out_path} ({size_mb:.2f} MB) [source: {glb_path_str}]")


if __name__ == "__main__":
    main()

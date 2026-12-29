#!/usr/bin/env python3
"""
Generate high-resolution PBR .glb assets from concept art using
Hunyuan3D-2.1-MLX (native Apple Silicon MLX, ungated).

Usage:
  /Users/arthurv/Documents/ComfyUI/.venv-hy3d-mlx/bin/python \
    scripts/generate_glb_mlx.py \
    --input docs/concepts/eva_suit_concept.jpg \
    --output public/models/eva_suit.glb
"""

import argparse
import gc
import os
import shutil
import sys
import time
from pathlib import Path

HY3D_ROOT = Path("/Users/arthurv/Documents/ComfyUI/Hunyuan3D-2.1-mlx")
sys.path.insert(0, str(HY3D_ROOT / "hy3dshape"))
sys.path.insert(0, str(HY3D_ROOT / "hy3dpaint"))

from PIL import Image
from rembg import remove as rembg_remove


def main():
    parser = argparse.ArgumentParser(description="Generate PBR GLB via Hunyuan3D-2.1-MLX")
    parser.add_argument("--input", required=True, help="Input concept image path")
    parser.add_argument("--output", required=True, help="Output .glb file path")
    parser.add_argument("--work-dir", default="", help="Intermediate working directory")
    parser.add_argument("--steps", type=int, default=50)
    parser.add_argument("--octree-resolution", type=int, default=320)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    out_path = Path(args.output).resolve()
    work_dir = Path(args.work_dir) if args.work_dir else Path("/Users/arthurv/Documents/ComfyUI/output/hy3d_mlx") / out_path.stem
    work_dir.mkdir(parents=True, exist_ok=True)

    # 1. Background removal -> crisp RGBA PNG
    rgba_path = work_dir / "input_rgba.png"
    if not rgba_path.exists():
        print(f"[hy3d-mlx] Removing background from {args.input} -> {rgba_path}", flush=True)
        src_img = Image.open(args.input).convert("RGBA")
        rgba_img = rembg_remove(src_img)
        rgba_img.save(rgba_path)

    shape_glb = work_dir / "shape.glb"
    textured_obj = work_dir / "textured.obj"

    # 2. Stage 1: Shape generation (MLX)
    if shape_glb.exists():
        print(f"[hy3d-mlx] Stage 1: Reusing cached {shape_glb}", flush=True)
    else:
        print(f"[hy3d-mlx] Stage 1: Shape generation (steps={args.steps}, octree={args.octree_resolution}, seed={args.seed})", flush=True)
        from hy3dshape.pipeline_mlx import ShapePipeline

        t0 = time.time()
        shape_pipe = ShapePipeline.from_pretrained("dgrauet/hunyuan3d-2.1-mlx")
        print(f"[hy3d-mlx] Stage 1 loaded in {time.time() - t0:.1f}s", flush=True)

        t0 = time.time()
        mesh = shape_pipe(
            str(rgba_path),
            num_inference_steps=args.steps,
            guidance_scale=7.5,
            octree_resolution=args.octree_resolution,
            seed=args.seed,
        )
        print(f"[hy3d-mlx] Stage 1 mesh generated in {time.time() - t0:.1f}s ({len(mesh.vertices):,} verts, {len(mesh.faces):,} faces)", flush=True)
        mesh.export(str(shape_glb))

        del shape_pipe, mesh
        gc.collect()

    # 3. Stage 2: PBR Texture Synthesis (MLX, 6 views, 4096->2048 PBR GLB)
    print(f"[hy3d-mlx] Stage 2: PBR texture synthesis (6 views, 2048x2048 PBR)", flush=True)
    from textureGenPipeline_mlx import Hunyuan3DPaintConfigMLX, Hunyuan3DPaintPipelineMLX

    cfg = Hunyuan3DPaintConfigMLX(max_num_view=6, resolution=512)
    t0 = time.time()
    paint_pipe = Hunyuan3DPaintPipelineMLX(cfg)
    print(f"[hy3d-mlx] Stage 2 loaded in {time.time() - t0:.1f}s", flush=True)

    t0 = time.time()
    paint_pipe(
        mesh_path=str(shape_glb),
        image_path=str(rgba_path),
        output_mesh_path=str(textured_obj),
        use_remesh=True,
        save_glb=True,
    )
    print(f"[hy3d-mlx] Stage 2 finished in {time.time() - t0:.1f}s", flush=True)

    textured_glb = work_dir / "textured.glb"
    if not textured_glb.exists():
        raise FileNotFoundError(f"Expected {textured_glb} to be created")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(textured_glb, out_path)
    size_mb = out_path.stat().st_size / (1024 * 1024)
    print(f"[hy3d-mlx] Saved {out_path} ({size_mb:.2f} MB)")


if __name__ == "__main__":
    main()

#!/bin/bash
# paint.sh ID [SEED]    paints scenes/ID.txt in the manner of manner.txt and saves out/ID.png (2 to 3 minutes). Another seed gives another picture. An ID that begins with icon gives a square picture.
[ $# -ge 1 ] || { sed -n '2p' "$0" | cut -c3-; exit 1; }
cd "$(dirname "$0")" && mkdir -p out cache
size="-W 832 -H 1248"; [[ $1 == icon* ]] && size="-W 1024 -H 1024"
start=$(date +%s)
docker compose run --rm -T paint --diffusion-model /models/z_image_turbo-Q8_0.gguf --llm /models/Qwen3-4B-Q4_K_M.gguf --vae /models/ae.safetensors \
  --cfg-scale 1.0 --steps 9 $size --attn-type off,diffusion=flash --params-backend disk --vae-tiling -s "${2:-7}" \
  -p "$(cat manner.txt "scenes/$1.txt" | tr '\n' ' ')" -o "/out/$1.png" > "out/$1.log" 2>&1 || { tail -5 "out/$1.log"; exit 1; }
echo "out/$1.png: $(($(date +%s) - start)) s"

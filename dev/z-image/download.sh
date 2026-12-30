#!/bin/bash
# Downloads the three model files (9.4 GB) into models/ and checks them. Files that are already there are kept.
set -e
cd "$(dirname "$0")" && mkdir -p models && cd models
get() {
  [ -f "$1" ] && return
  curl -SL --retry 5 -C - -o "$1.part" "https://huggingface.co/$2"
  echo "$3  $1.part" | sha256sum -c
  mv "$1.part" "$1"
}
get z_image_turbo-Q8_0.gguf leejet/Z-Image-Turbo-GGUF/resolve/main/z_image_turbo-Q8_0.gguf df1c5baa86d1398c979495a6072dbcee79444fdb884a2445582ba0769c44e9a1
get Qwen3-4B-Q4_K_M.gguf unsloth/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf f6f851777709861056efcdad3af01da38b31223a3ba26e61a4f8bf3a2195813a
get ae.safetensors Comfy-Org/z_image_turbo/resolve/main/split_files/vae/ae.safetensors afc8e28272cd15db3919bacdb6918ce9c1ed22e96cb12c4d5ed0fba823529e38

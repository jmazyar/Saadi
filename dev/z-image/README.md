# Z-Image Turbo in a container

Paints pictures for the stories on this PC, without an account or a limit. It needs Docker, WSL and an Intel graphics chip, and about 30 GB of space.

```sh
./download.sh              # once: the model, 9.4 GB
docker compose build       # once: about 20 minutes
./paint.sh leopard-rider   # scenes/leopard-rider.txt → out/leopard-rider.png, 2 to 3 minutes
./queue.sh                 # paints the IDs in out/queue.txt one after the other
```

`manner.txt` is the manner of all pictures, `scenes/ID.txt` what is seen in one. What gives good pictures:

- Say exactly who is where, what they wear and what each hand does.
- Say only what is to be seen. "No frame" or "no writing" brings just that, and so do words such as "calligraphic" or "manuscript page".
- Look at every picture. If something is wrong, change the description or try another seed: `./paint.sh leopard-rider 8`.

To remove everything: `docker compose down --rmi all`, `docker builder prune`, then delete `models/`, `out/` and `cache/`.

[Z-Image Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) is by Alibaba's Tongyi-MAI (Apache 2.0). It runs with [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) (MIT).

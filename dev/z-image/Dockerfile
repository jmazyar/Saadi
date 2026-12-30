# stable-diffusion.cpp, built for the processor of this computer: the ready-made program needs AVX-512, which many PCs do not have.
FROM ghcr.io/leejet/stable-diffusion.cpp@sha256:0dcd5334143483652c5331f57f5cd982159c1dec3b4e1852dc22b0fb484b5550 AS build
RUN git init -q /src && cd /src \
 && git fetch -q --depth 1 https://github.com/leejet/stable-diffusion.cpp 400a53052b71177602590abfb33f8a39829d7d0a && git checkout -q FETCH_HEAD \
 && git submodule update -q --init --depth 1 ggml
RUN cd /src && cmake -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_C_COMPILER=icx -DCMAKE_CXX_COMPILER=icpx -DSD_SYCL=ON -DGGML_SYCL_F16=ON -DSD_BUILD_SERVER=OFF \
 && cmake --build build --target sd-cli -j 4

FROM ghcr.io/leejet/stable-diffusion.cpp@sha256:0dcd5334143483652c5331f57f5cd982159c1dec3b4e1852dc22b0fb484b5550
COPY --from=build /src/build/bin/sd-cli /sd-cli

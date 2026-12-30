# Federico Brooks portfolio

https://custodia-admin.github.io/Portfolio/ · [GitHub profile](https://github.com/Custodia-Admin)

A static page with no framework, trackers or third-party requests. GitHub Pages serves `main` as it is, so merging publishes.

- `index.html`, `assets/site.css`: content and design
- `assets/site.js`: drawing and input, plus three WebMCP tools for browsers that support them
- `engine/`: the data-use policies, the particle flow and the job scheduler, written in [Blood](https://blood-lang.org)
- `assets/portfolio.wasm`: the compiled engine (about 7 KB)

## Run it

    python3 -m http.server 8123

## Rebuild the engine

Only needed after changing `engine/`. Needs Blood 0.0.26, Clang and `wasm-ld`. Set `BLOOD_WASM_LD` if `wasm-ld` is not on your PATH.

    ./engine/build.sh

The sports app, its people and its policies are invented. The build system example is simplified and sped up.

Fonts: Instrument Sans and JetBrains Mono, both under the SIL Open Font License.

#!/bin/sh
# Check, test and compile the engine. Needs Blood 0.0.26, Clang 16+ and wasm-ld.
set -eu
cd "$(dirname "$0")"
blood check
blood lint
blood test
blood test --seeds 200 -k particle
blood build . --target wasm32-unknown-unknown --emit cdylib --opt s -o ../assets/portfolio.wasm
ls -l ../assets/portfolio.wasm

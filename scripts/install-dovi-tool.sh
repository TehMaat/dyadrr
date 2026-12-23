#!/bin/sh
# Installa dovi_tool alla versione fissata, con l'impronta controllata: serve a
# `dyadrr dovi` (studio del Dolby Vision, §8). Lo usano il Dockerfile e la CI.
#
#   sh scripts/install-dovi-tool.sh <cartella dei programmi> [amd64|arm64] [cartella della licenza]
#
# Il binario è statico: va bene con glibc e con musl.
set -eu

VERSION=2.3.4
SHA_AMD64=1844258e13c26607b32224bf1fa82b595d3b35949f5467405fda560daad32b3f
SHA_ARM64=b4f22a7db56954efe4ed8d02276d0f991799e84602f3584711be6c9df950cb15
SHA_LICENSE=e9d76c149b1176de4aa0202cfb6a4a266a0c4cb71959f429d670c3a857f95e52

dir="${1:?usage: install-dovi-tool.sh <dir> [amd64|arm64] [licence dir]}"
arch="${2:-$(uname -m)}"
licence="${3:-}"
case "$arch" in
  amd64 | x86_64) target=x86_64 sha=$SHA_AMD64 ;;
  arm64 | aarch64) target=aarch64 sha=$SHA_ARM64 ;;
  *) echo "install-dovi-tool: no dovi_tool for $arch" >&2; exit 1 ;;
esac

# curl dove c'è, altrimenti il wget di Alpine.
fetch() {
  if command -v curl >/dev/null 2>&1; then curl -fsSL --retry 3 -o "$2" "$1"; else wget -q -O "$2" "$1"; fi
}

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fetch "https://github.com/quietvoid/dovi_tool/releases/download/$VERSION/dovi_tool-$VERSION-$target-unknown-linux-musl.tar.gz" "$tmp/dovi_tool.tar.gz"
echo "$sha  $tmp/dovi_tool.tar.gz" | sha256sum -c - >/dev/null
tar -xzf "$tmp/dovi_tool.tar.gz" -C "$tmp"
mkdir -p "$dir"
install -m 755 "$tmp/dovi_tool" "$dir/dovi_tool"

if [ -n "$licence" ]; then
  fetch "https://raw.githubusercontent.com/quietvoid/dovi_tool/$VERSION/LICENSE" "$tmp/LICENSE"
  echo "$SHA_LICENSE  $tmp/LICENSE" | sha256sum -c - >/dev/null
  mkdir -p "$licence"
  install -m 644 "$tmp/LICENSE" "$licence/LICENSE"
fi
echo "dovi_tool $VERSION ($target) in $dir"

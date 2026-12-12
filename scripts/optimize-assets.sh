#!/usr/bin/env bash
set -euo pipefail

# Reusable media optimization script for xponent-website.
# Prefers ffmpeg + cwebp when installed; falls back to macOS sips + afconvert.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

FFMPEG_BIN="${FFMPEG_BIN:-$(command -v ffmpeg || true)}"
CWEBP_BIN="${CWEBP_BIN:-$(command -v cwebp || true)}"
HAS_SIPS="$(command -v sips || true)"
HAS_AFCONVERT="$(command -v afconvert || true)"

mkdir -p assets/images/covers assets/images/hero assets/images/thumbnails assets/images/gallery
mkdir -p assets/audio/stream assets/audio/downloads assets/videos/previews

convert_image_webp() {
  local src="$1"
  local dst="$2"
  local max_dim="$3"
  local square="${4:-false}"

  if [[ ! -f "$src" ]]; then
    return 0
  fi

  if [[ -n "$CWEBP_BIN" ]]; then
    if [[ "$square" == "true" ]]; then
      "$CWEBP_BIN" -q 82 -resize "$max_dim" "$max_dim" "$src" -o "$dst" >/dev/null
    else
      "$CWEBP_BIN" -q 82 -resize "$max_dim" 0 "$src" -o "$dst" >/dev/null
    fi
  elif [[ -n "$FFMPEG_BIN" ]]; then
    local vf="scale='min(${max_dim},iw)':-2"
    if [[ "$square" == "true" ]]; then
      vf="scale='if(gt(iw,ih),-1,${max_dim})':'if(gt(iw,ih),${max_dim},-1)',crop='min(iw,ih)':'min(iw,ih)',scale='min(${max_dim},iw)':'min(${max_dim},ih)'"
    fi
    "$FFMPEG_BIN" -y -loglevel error -i "$src" -vf "$vf" -c:v libwebp -quality 82 "$dst"
  elif [[ -n "$HAS_SIPS" ]]; then
    local fallback_jpg="${dst%.webp}.jpg"
    cp "$src" "$fallback_jpg"
    "$HAS_SIPS" -Z "$max_dim" -s formatOptions 82 "$fallback_jpg" --out "$fallback_jpg" >/dev/null
  fi
}

echo "[1/5] Standardizing and optimizing images..."
if [[ -f "assets/images/hero/xponent-hero.jpg" ]]; then
  convert_image_webp "assets/images/hero/xponent-hero.jpg" "assets/images/hero/xponent-hero.webp" 1600 false
  convert_image_webp "assets/images/hero/xponent-hero.jpg" "assets/images/covers/bila-wasi.webp" 1024 true
fi

for name in mind-your-business what-you-need close-your-eyes ravan tariq-glitching; do
  if [[ -f "assets/images/covers/${name}.jpg" ]]; then
    convert_image_webp "assets/images/covers/${name}.jpg" "assets/images/covers/${name}.webp" 1024 true
  fi
done

for name in dock-skyline transit-station; do
  if [[ -f "assets/images/thumbnails/${name}.jpg" ]]; then
    convert_image_webp "assets/images/thumbnails/${name}.jpg" "assets/images/thumbnails/${name}.webp" 1600 false
  fi
done
if [[ -f "assets/images/thumbnails/transit-station.jpg" ]]; then
  convert_image_webp "assets/images/thumbnails/transit-station.jpg" "assets/images/covers/1-plus-1.webp" 1024 true
fi

for name in artistic-work-back monochrome-smile railing-shades staircase-profile wood-canopy-seated; do
  if [[ -f "assets/images/gallery/${name}.jpg" ]]; then
    convert_image_webp "assets/images/gallery/${name}.jpg" "assets/images/gallery/${name}.webp" 1600 false
  fi
done
if [[ -f "assets/images/gallery/fire high res hero photo.JPG" ]]; then
  convert_image_webp "assets/images/gallery/fire high res hero photo.JPG" "assets/images/gallery/fire-hero.webp" 1600 false
fi

echo "[2/5] Standardizing and deduplicating audio..."
if [[ -f "assets/audio/stream/Bila Wasi (Mastered).mp3.mpeg" ]]; then
  mv "assets/audio/stream/Bila Wasi (Mastered).mp3.mpeg" "assets/audio/stream/bila-wasi-mastered.mp3"
fi
if [[ -f "assets/audio/downloads/xponent-ft-maby-what-you-need.mp3" && -f "assets/audio/stream/xponent-ft-maby-what-you-need.mp3" ]]; then
  rm -f "assets/audio/downloads/xponent-ft-maby-what-you-need.mp3"
fi
if [[ -f "assets/audio/stream/1+1.wav" ]]; then
  if [[ -n "$FFMPEG_BIN" ]]; then
    "$FFMPEG_BIN" -y -loglevel error -i "assets/audio/stream/1+1.wav" -codec:a libmp3lame -b:a 224k "assets/audio/stream/1-plus-1.mp3"
    rm -f "assets/audio/stream/1+1.wav"
  elif [[ -n "$HAS_AFCONVERT" ]]; then
    "$HAS_AFCONVERT" -f m4af -d aac -b 256000 "assets/audio/stream/1+1.wav" "assets/audio/stream/1-plus-1.m4a"
    rm -f "assets/audio/stream/1+1.wav"
  fi
fi

echo "[3/5] Remuxing MP4s (+faststart) and generating 4s hover previews..."
remux_video() {
  local src="$1"
  local dst="$2"
  local preview="$3"
  if [[ ! -f "$src" ]]; then
    return 0
  fi
  if [[ -n "$FFMPEG_BIN" ]]; then
    "$FFMPEG_BIN" -y -loglevel error -i "$src" -c copy -movflags +faststart "$dst"
    "$FFMPEG_BIN" -y -loglevel error -i "$dst" -an -t 4 -vf "scale=-2:720" -c:v libx264 -preset veryfast -crf 28 -pix_fmt yuv420p -movflags +faststart "$preview"
    if [[ "$src" != "$dst" ]]; then
      rm -f "$src"
    fi
  else
    if [[ "$src" != "$dst" ]]; then
      mv "$src" "$dst"
    fi
  fi
}

remux_video "assets/videos/Bila wasi.mp4" "assets/videos/bila-wasi.mp4" "assets/videos/previews/bila-wasi-preview.mp4"
remux_video "assets/videos/1+1.mp4" "assets/videos/1-plus-1.mp4" "assets/videos/previews/1-plus-1-preview.mp4"

echo "[4/5] Removing superseded raw image originals..."
for raw_img in \
  assets/images/hero/xponent-hero.jpg \
  assets/images/covers/*.jpg \
  assets/images/thumbnails/*.jpg \
  assets/images/gallery/*.jpg \
  assets/images/gallery/*.JPG; do
  if [[ -f "$raw_img" ]]; then
    base="${raw_img%.*}"
    if [[ -f "${base}.webp" ]] || [[ "$raw_img" == *"fire high res hero photo.JPG" && -f "assets/images/gallery/fire-hero.webp" ]] || [[ "$raw_img" == *"/IMG_"* ]]; then
      rm -f "$raw_img"
    fi
  fi
done

echo "[5/5] Generating assets/audio/waveforms.json..."
python3 - <<'PY'
import array, json, os, subprocess, tempfile

tracks = [
    ("bila-wasi", "assets/audio/stream/bila-wasi-mastered.mp3"),
    ("mind-your-business", "assets/audio/stream/mind-your-business.mp3"),
    ("what-you-need", "assets/audio/stream/xponent-ft-maby-what-you-need.mp3"),
    ("close-your-eyes", "assets/audio/stream/close-your-eyes.mp3"),
    ("ravan", "assets/audio/downloads/ravan.mp3"),
    ("tariq-glitching", "assets/audio/downloads/tariq-glitching.mp3"),
    ("1-plus-1", "assets/audio/stream/1-plus-1.mp3" if os.path.exists("assets/audio/stream/1-plus-1.mp3") else "assets/audio/stream/1-plus-1.m4a"),
]

BINS = 72
waveforms = {}

for slug, path in tracks:
    if not os.path.exists(path):
        continue
    with tempfile.NamedTemporaryFile(suffix=".caf", delete=False) as tmp:
        tmp_path = tmp.name
    try:
        subprocess.run(
            ["afconvert", "-f", "caff", "-d", "LEI16@16000", "-c", "1", path, tmp_path],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        with open(tmp_path, "rb") as f:
            raw = f.read()
        data_idx = raw.find(b"data")
        pcm_bytes = raw[data_idx + 16:] if data_idx != -1 else raw[4096:]
        pcm_bytes = pcm_bytes[: len(pcm_bytes) - (len(pcm_bytes) % 2)]
        samples = array.array("h")
        samples.frombytes(pcm_bytes)
        n = len(samples)
        if n < BINS:
            peaks = [0.5] * BINS
        else:
            step = n / BINS
            raw_peaks = []
            for i in range(BINS):
                start = int(i * step)
                end = max(start + 1, int((i + 1) * step))
                chunk = samples[start:end]
                stride = max(1, len(chunk) // 256)
                peak = max(abs(s) for s in chunk[::stride])
                raw_peaks.append(peak)
            max_peak = max(raw_peaks) or 1
            peaks = [round(max(0.05, min(1.0, p / max_peak)), 3) for p in raw_peaks]
        waveforms[slug] = peaks
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

with open("assets/audio/waveforms.json", "w", encoding="utf-8") as out:
    json.dump(waveforms, out, indent=2)
    out.write("\n")

print(f"Generated waveforms for {len(waveforms)} tracks -> assets/audio/waveforms.json")
PY

echo "Asset optimization complete."

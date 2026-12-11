#!/usr/bin/env bash
# The portfolio trailer: cuts the frames of capture.mjs (<take>) and descent.mjs (<descent>) into one loop, with the
# title (title.mjs: <title>/NNNN.png, transparent, at the source rate) over the spores at the end, and writes
# <out>/journathan-returns-trailer.gif and .mp4.
#
#   client/scripts/trailer/assemble.sh <take> <descent> <title> <out> [source fps, 30]
#
# The frames are 2560 x 1440 (1280 x 720 drawn twice over), filmed at the source rate (capture.mjs --fps); the frame
# numbers below are counted at 15 a second and scaled to it. The cut is made at 1280 x 720 at the source rate. The MP4
# (960 wide, at the source rate) is what the portfolio plays, as a looping muted video; the GIF (640 wide at 10, made
# smaller with gifsicle's lossy compression) is its fallback: the game's own dither changes most pixels every frame,
# which GIF compresses badly, so a smooth GIF would be very large. The conversation shots are crops round the
# conversation panel, so the coloured text can be read at the GIF's size.
set -euo pipefail
TAKE=$1; DESCENT=$2; TITLE=$3; OUT=$4; FPS=${5:-30}; W=1280; GIF_W=640; GIF_FPS=10
K=$((FPS / 15)) # frames of the source per frame counted below
H=$((W * 9 / 16))
WORK=$(mktemp -d "${TMPDIR:-/tmp}/trailer.XXXXXX")
mkdir -p "$OUT"
SCALE="scale=${W}:${H}:flags=lanczos,setsar=1,fps=${FPS},format=yuv420p"
# A crop of the 2560 x 1440 frame (CSS pixels x 2), 16:9.
crop() { echo "crop=$3:$(($3 * 9 / 16)):$1:$2"; }

# seg <name> <dir> <first frame> <frames> <speed> [filter before the scale]
seg() {
  local name=$1 dir=$2 first=$3 count=$4 speed=$5 pre=${6:-null}
  ffmpeg -loglevel error -y -framerate "$FPS" -start_number "$((first * K))" -i "$dir/%04d.jpg" -frames:v "$((count * K))" \
    -vf "${pre},setpts=PTS/${speed},${SCALE}" -c:v libx264 -crf 12 -preset medium "$WORK/$name.mp4"
}
# Several runs of frames, cropped alike, one after the other.
join_runs() {
  local name=$1; shift
  local list="$WORK/$name.txt"; : > "$list"
  local n=0
  while [ $# -gt 0 ]; do
    seg "${name}-$n" "$1" "$2" "$3" 1 "$4"; echo "file '$WORK/${name}-$n.mp4'" >> "$list"; n=$((n + 1)); shift 4
  done
  ffmpeg -loglevel error -y -f concat -safe 0 -i "$list" -c copy "$WORK/$name.mp4"
}

seg landscape "$TAKE/landscape" 0 56 1  "fade=in:st=0:d=0.6"
# The chase from just before the hunters reach the flock (the owner).
seg boids    "$TAKE/boids"    0  75 1
seg angkor   "$TAKE/angkor"   30 72 1.3 # shorter, and 1.3 times as fast (the owner)
# The stitching at about 6.9 times the game's pace (the owner, after trying 1.3: "the stitching animation at 2.3 was
# better after all", the cut of 2.3 times over a filming at 3); it is filmed at 1.3, so 5.3 here.
seg stitch   "$TAKE/stitch"   42 350 5.3
# Its last frame, the mushrooms up, held a moment before the cross-fade (the owner: a second, then a second less).
ffmpeg -loglevel error -y -i "$WORK/stitch.mp4" -vf "tpad=stop_mode=clone:stop_duration=0.5" -c:v libx264 -crf 12 "$WORK/stitch-held.mp4" && mv "$WORK/stitch-held.mp4" "$WORK/stitch.mp4"
seg rise     "$TAKE/follower" 78 62 1.3
# The conversation panel's text, about at its own size in the GIF: 560 x 315 CSS pixels of it.
HUB=$(crop 1440 330 1120)
# The owner (2026-12-01): Hub's line and its translation are written at the same time, word by word, then held.
seg hub "$TAKE/follower-talks" 0 82 1 "$HUB"
# Vessel's line alone (the owner: only it, nothing else): from its arrival, word by word, to 3 s after "Follow me."
VESSEL="$(crop 1742 936 756),fillborders=bottom=6:mode=smear" # the edge of the box under it smeared out
join_runs vessel "$DESCENT/vessel-said" 0 30 "$VESSEL" "$DESCENT/vessel-translated" 0 59 "$VESSEL"
seg descent  "$DESCENT/descent" 0 1000 1.69 # 1.3 times 1.3 (the owner)
# The end (the owner): the spores go on falling past in the shaft, and the name comes up among them: two parallel
# lines are drawn, part, and the name appears between them (title.mjs times it; its last frame is held).
ffmpeg -loglevel error -y -framerate "$FPS" -i "$DESCENT/shaft/%04d.jpg" -framerate "$FPS" -i "$TITLE/%04d.png" \
  -filter_complex "[0:v]setpts=PTS/1.3,scale=${W}:${H}:flags=lanczos,setsar=1[b];[1:v]scale=${W}:${H}:flags=lanczos,format=rgba[t];[b][t]overlay=eof_action=repeat,fps=${FPS},format=yuv420p" \
  -c:v libx264 -crf 12 "$WORK/shaft.mp4"
printf "file '%s'\nfile '%s'\n" "$WORK/descent.mp4" "$WORK/shaft.mp4" > "$WORK/tail.txt"
ffmpeg -loglevel error -y -f concat -safe 0 -i "$WORK/tail.txt" -c copy "$WORK/tail.mp4"

# Joined with cross-fades; at the end the spores and the name go to black together, and the loop opens on the land.
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$WORK/$1.mp4"; }
X=0.5
# The order (the owner: Hub's line before Angkor Wat).
inputs=(landscape boids hub angkor stitch rise vessel tail)
args=(); for n in "${inputs[@]}"; do args+=(-i "$WORK/$n.mp4"); done
filter=""; offset=0
# Every input on the same time base, from 0, so xfade takes them.
for i in $(seq 0 $((${#inputs[@]} - 1))); do filter+="[$i:v]settb=AVTB,setpts=PTS-STARTPTS,fps=${FPS}[n$i];"; done
prev="[n0]"
for i in $(seq 1 $((${#inputs[@]} - 1))); do
  d=$(dur "${inputs[$((i - 1))]}")
  offset=$(python3 -c "print(round($offset + $d - $X, 3))")
  filter+="${prev}[n$i]xfade=transition=fade:duration=${X}:offset=${offset}[v$i];"
  prev="[v$i]"
done
total=$(python3 -c "print(round($offset + $(dur tail), 3))")
filter+="${prev}fade=out:st=$(python3 -c "print($total - 1.0)"):d=1.0[body]"
ffmpeg -loglevel error -y "${args[@]}" -filter_complex "$filter" -map "[body]" -c:v libx264 -crf 12 "$WORK/all.mp4"

# The MP4 (for a <video> that loops) and the GIF (a palette made from the whole loop; it loops forever).
ffmpeg -loglevel error -y -i "$WORK/all.mp4" -vf "scale=960:540:flags=lanczos" -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p -movflags +faststart -an "$OUT/journathan-returns-trailer.mp4"
GIF_H=$((GIF_W * 9 / 16))
ffmpeg -loglevel error -y -i "$OUT/journathan-returns-trailer.mp4" -filter_complex "[0:v]fps=${GIF_FPS},scale=${GIF_W}:${GIF_H}:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none" -loop 0 "$WORK/raw.gif"
gifsicle -O3 --lossy=100 "$WORK/raw.gif" -o "$OUT/journathan-returns-trailer.gif"
ffmpeg -loglevel error -y -ss 3 -i "$WORK/all.mp4" -frames:v 1 -q:v 3 "$OUT/journathan-returns-trailer-poster.jpg"
ls -l "$OUT"
echo "length: $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/journathan-returns-trailer.mp4") s"
rm -rf "$WORK"

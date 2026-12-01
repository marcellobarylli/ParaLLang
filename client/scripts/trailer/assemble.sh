#!/usr/bin/env bash
# The portfolio trailer: cuts the frames of capture.mjs (<take>) and descent.mjs (<descent>) into one loop, with the
# title card (title.mjs, <title.png>) at the end, and writes <out>/parallang-trailer.gif and .mp4.
#
#   client/scripts/trailer/assemble.sh <take> <descent> <title.png> <out>
#
# The cut is made at 1280 x 720, 15 frames a second; the MP4 is 960 wide at 15, the GIF 640 wide at 10, made smaller
# with gifsicle's lossy compression (the game's own dither changes most pixels every frame, which GIF compresses badly).
#
# The frames are 2560 x 1440 (1280 x 720 drawn twice over), 15 a second. The conversation shots are crops round the
# follower and the conversation panel, so the coloured text can be read at the GIF's size.
set -euo pipefail
TAKE=$1; DESCENT=$2; TITLE=$3; OUT=$4; W=1280; FPS=15; GIF_W=640; GIF_FPS=10
H=$((W * 9 / 16))
WORK=$(mktemp -d "${TMPDIR:-/tmp}/trailer.XXXXXX")
mkdir -p "$OUT"
SCALE="scale=${W}:${H}:flags=lanczos,setsar=1,fps=${FPS},format=yuv420p"
# A crop of the 2560 x 1440 frame (CSS pixels x 2), 16:9.
crop() { echo "crop=$3:$(($3 * 9 / 16)):$1:$2"; }

# seg <name> <dir> <first frame> <frames> <speed> [filter before the scale]
seg() {
  local name=$1 dir=$2 first=$3 count=$4 speed=$5 pre=${6:-null}
  ffmpeg -loglevel error -y -framerate 15 -start_number "$first" -i "$dir/%04d.jpg" -frames:v "$count" \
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

seg boids    "$TAKE/boids"    0  66 1   "fade=in:0:9"
seg angkor   "$TAKE/angkor"   30 84 1
seg stitch   "$TAKE/stitch"   14 156 2.3
seg rise     "$TAKE/follower" 78 62 1
# The conversation panel's text, about at its own size in the GIF: 560 x 315 CSS pixels of it.
HUB=$(crop 1440 330 1120)
join_runs hub "$TAKE/follower-talks" 18 20 "$HUB" "$TAKE/follower-translated" 0 48 "$HUB"
VESSEL=$(crop 1440 680 1120)
join_runs vessel "$DESCENT/vessel-reply" 0 18 "$VESSEL" "$DESCENT/vessel-said" 0 24 "$VESSEL" "$DESCENT/vessel-translated" 0 36 "$VESSEL"
seg descent  "$DESCENT/descent" 0 148 1.3
# The title: black, then the name fades in slowly, is held, and goes; the loop opens on the boids out of black.
ffmpeg -loglevel error -y -loop 1 -framerate 15 -i "$TITLE" -t 5.6 \
  -vf "fade=in:st=0.5:d=2.4,fade=out:st=5.0:d=0.6,${SCALE}" -c:v libx264 -crf 12 "$WORK/title.mp4"

# Joined with cross-fades; into the title out of the shaft's dark by way of black.
dur() { ffprobe -v error -show_entries format=duration -of csv=p=0 "$WORK/$1.mp4"; }
X=0.5
inputs=(boids angkor stitch rise hub vessel descent)
args=(); for n in "${inputs[@]}"; do args+=(-i "$WORK/$n.mp4"); done
filter=""; offset=0
# Every input on the same time base, from 0, so xfade takes them.
for i in $(seq 0 $((${#inputs[@]} - 1))); do filter+="[$i:v]settb=AVTB,setpts=PTS-STARTPTS,fps=${FPS}[n$i];"; done
prev="[n0]"
for i in $(seq 1 $((${#inputs[@]} - 1))); do
  d=$(dur "${inputs[$((i - 1))]}")
  offset=$(python3 -c "print(round($offset + $d - $X, 3))")
  fade=fade; [ "${inputs[$i]}" = hub ] && fade=zoomin
  filter+="${prev}[n$i]xfade=transition=${fade}:duration=${X}:offset=${offset}[v$i];"
  prev="[v$i]"
done
total=$(python3 -c "print(round($offset + $(dur descent), 3))")
filter+="${prev}fade=out:st=$(python3 -c "print($total - 1.2)"):d=1.2[body]"
ffmpeg -loglevel error -y "${args[@]}" -filter_complex "$filter" -map "[body]" -c:v libx264 -crf 12 "$WORK/body.mp4"
printf "file '%s'\nfile '%s'\n" "$WORK/body.mp4" "$WORK/title.mp4" > "$WORK/all.txt"
ffmpeg -loglevel error -y -f concat -safe 0 -i "$WORK/all.txt" -c copy "$WORK/all.mp4"

# The MP4 (for a <video> that loops) and the GIF (a palette made from the whole loop; it loops forever).
ffmpeg -loglevel error -y -i "$WORK/all.mp4" -vf "scale=960:540:flags=lanczos" -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart -an "$OUT/parallang-trailer.mp4"
GIF_H=$((GIF_W * 9 / 16))
ffmpeg -loglevel error -y -i "$OUT/parallang-trailer.mp4" -filter_complex "[0:v]fps=${GIF_FPS},scale=${GIF_W}:${GIF_H}:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none" -loop 0 "$WORK/raw.gif"
gifsicle -O3 --lossy=100 "$WORK/raw.gif" -o "$OUT/parallang-trailer.gif"
ffmpeg -loglevel error -y -ss 3 -i "$WORK/all.mp4" -frames:v 1 -q:v 3 "$OUT/parallang-trailer-poster.jpg"
ls -l "$OUT"
echo "length: $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/parallang-trailer.mp4") s"
rm -rf "$WORK"

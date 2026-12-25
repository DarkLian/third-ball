#!/bin/sh
# Difficulty simulations, a few at a time. usage: sh test/all.sh [points] [processes at once]
N=${1:-150}; J=${2:-4}; cd "$(dirname "$0")/.."; T=$(mktemp -d)
{ for c in "beginner casual" "decent casual" "decent standard" "expert standard" "expert sim"; do echo "human.mjs $N $c"; done
  for c in "casual 5" "standard 5" "sim 5" "casual 6" "standard 6"; do echo "champion.mjs $c 200"; done
  for c in "1 0" "2 1" "3 2" "4 3" "5 4" "6 5"; do echo "ladder.mjs $c 200"; done; } |
  xargs -P "$J" -I{} sh -c 'f=$(echo "{}" | tr " " "_"); node test/{} > "'"$T"'/$f"'
cat "$T"/human* "$T"/champion* "$T"/ladder*

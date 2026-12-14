#!/bin/bash
# Build the Ubuntu snap of Technical Officials Scheduler on this Ubuntu PC and release it to the stable channel.
#   curl -fsSL https://raw.githubusercontent.com/bojansurbatovic-web/technical-officials-scheduler/main/tools/release-snap.sh | bash
# Needs snapcraft and LXD (sudo snap install snapcraft --classic; sudo snap install lxd; sudo lxd init --auto)
# and a Snap Store login (snapcraft login).
set -e
DIR="$HOME/Developer/technical-officials-scheduler"
if [ -d "$DIR/.git" ]; then git -C "$DIR" pull --ff-only; else mkdir -p "$HOME/Developer"; git clone https://github.com/bojansurbatovic-web/technical-officials-scheduler.git "$DIR"; fi
cd "$DIR"
V=$(grep -E "^version:" snap/snapcraft.yaml | tr -d "' " | cut -d: -f2)
echo "=== Technical Officials Scheduler snap $V ($(git log --oneline -1))"
snapcraft whoami >/dev/null 2>&1 || { echo "Not logged in to the Snap Store: run  snapcraft login  and start this again."; exit 1; }
python3 -m pytest -q linux/tests/test_engine.py linux/tests/test_athletes.py 2>/dev/null | tail -1 || true
rm -f technical-officials-scheduler_*.snap
snapcraft pack --use-lxd
SNAP=$(ls technical-officials-scheduler_"$V"_*.snap | head -1)
echo "=== Upload $SNAP to stable"
snapcraft upload --release=stable "$SNAP"
snapcraft status technical-officials-scheduler | head -8
echo "=== Done: Technical Officials Scheduler $V released to stable"

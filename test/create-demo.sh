#!/bin/sh
set -eu
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null
root=$(mktemp -d "${TMPDIR:-/tmp}/pawprint-gitgraph-demo.XXXXXX")
repo="$root/Field Notes"
bare="$root/field-notes.git"
git init -q -b main "$repo"
cd "$repo"
git config user.name 'Demo Author'
git config user.email 'demo@example.invalid'
git config commit.gpgsign false
git config core.hooksPath /dev/null

printf '# Field Notes\n' > README.md
git add README.md
git commit -qm 'Start the Field Notes archive'
i=1
while [ "$i" -le 50 ]; do
  git commit -qm "Record field observation $i" --allow-empty
  i=$((i + 1))
done
git switch -qc notes/illustrations
mkdir -p notes
printf 'Fir, fern, and river stone.\n' > notes/illustrations.txt
git add notes
git commit -qm 'Sketch the riverbank plants'
printf 'Field palette: moss, clay, and ink.\n' > notes/palette.txt
git add notes
git commit -qm 'Add the field palette'
git switch -q main
git commit -qm 'Outline the walking route' --allow-empty
git commit -qm 'Organize the trail index' --allow-empty
git merge -q --no-ff notes/illustrations \
  -m 'Merge the illustration notes' \
  -m 'Add sketches and a colour palette for the first trail. Keep the original notes for future walks.'
git tag -a v1.0 -m 'First field notebook'
git clone -q --bare "$repo" "$bare"
git remote add origin "$bare"
git fetch -q origin
git branch --set-upstream-to=origin/main main >/dev/null
git clone -q "$bare" "$root/Field Notes Peer"
git -C "$root/Field Notes Peer" config user.name 'Demo Peer'
git -C "$root/Field Notes Peer" config user.email 'peer@example.invalid'
git -C "$root/Field Notes Peer" config core.hooksPath /dev/null
git init -q -b main "$root/Empty Graph"
printf '%s\n' "$root"

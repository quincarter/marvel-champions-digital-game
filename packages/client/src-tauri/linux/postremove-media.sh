#!/bin/sh
# Removing the .deb or .rpm deletes the pictures and music the game downloaded (issue #1621), over a gigabyte in each
# player's home that no package lists. Saves and settings stay. An update removes the old package too and must keep them:
# dpkg then passes "upgrade" (and others), rpm the number of versions left, which is 0 only for a real removal. "purge"
# is left out too: it can come long after the removal, when an AppImage may have downloaded the files again.
#
# A player may have chosen another folder for them (src/media_folder.rs writes its path to `media-folder`). Only the game's
# own subfolder there is deleted: it must have the game's name for it and the game's marker file in it.
#
# It runs as root, so each folder is deleted as its own user: a link in someone's home can't point root at other files.
case "${1:-}" in
  remove | 0) ;;
  *) exit 0 ;;
esac
command -v runuser > /dev/null 2>&1 || exit 0

# A closed game may still be finishing a download (src/background.rs). It ends by itself once its program is gone; the
# files it has open must not come back after this deletes them. (Linux keeps 15 letters of a program's name.)
tries=0
while [ "$tries" -lt 6 ] && pgrep -x marvel-champion > /dev/null 2>&1; do
  sleep 1
  tries=$((tries + 1))
done

getent passwd | while IFS=: read -r user _ uid _ _ home _; do
  [ "$uid" -ge 1000 ] && [ "$uid" -ne 65534 ] || continue
  data="$home/.local/share/com.quincarter.marvelchampions"
  [ -d "$data" ] || continue
  chosen=$(runuser -u "$user" -- head -n 1 "$data/media-folder" 2> /dev/null < /dev/null) || chosen=""
  case "$chosen" in
    /*"/Marvel Champions Media")
      if runuser -u "$user" -- test -f "$chosen/.marvel-champions-media" < /dev/null; then
        runuser -u "$user" -- rm -rf "$chosen" "$data/media-folder" "$data/media-move" < /dev/null || true
      fi
      ;;
  esac
  [ -d "$data/media" ] || continue
  runuser -u "$user" -- rm -rf "$data/media" < /dev/null || true
done
exit 0

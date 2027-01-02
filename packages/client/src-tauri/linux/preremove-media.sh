#!/bin/sh
# Removing the .deb or .rpm deletes the pictures and music the game downloaded (issue #1621), over a gigabyte in each
# player's home, or in the folder they chose (#1827), that no package lists. Saves and settings stay. An update removes the
# old package too and must keep them: dpkg then passes "upgrade" (and others), rpm the number of versions left, which is 0
# only for a real removal.
#
# The game itself deletes them, run with --remove-media while it is still there (src/media_folder.rs). This runs as root, so
# each player's are deleted as that player: nothing in someone's home can point root at other files. Nothing here may stop
# the removal.
game="${MC_GAME:-/usr/bin/marvel-champions}"
case "${1:-}" in
  remove | 0) ;;
  *) exit 0 ;;
esac
[ -x "$game" ] && command -v runuser > /dev/null 2>&1 || exit 0

getent passwd | while IFS=: read -r user _ uid _ _ home _; do
  [ "$uid" -ge 1000 ] && [ "$uid" -ne 65534 ] || continue
  [ -d "$home/.local/share/com.quincarter.marvelchampions" ] || continue
  # It prints each folder that may still have files in it.
  left=$(runuser -u "$user" -- env -i HOME="$home" PATH="$PATH" "$game" --remove-media < /dev/null 2> /dev/null) || {
    echo "Marvel Champions: not all the pictures and music it downloaded for $user could be deleted."
    [ -z "$left" ] || echo "There may still be files here: $left"
  }
done
exit 0

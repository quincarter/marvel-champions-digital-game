# mc-media-strip

The thin progress strip over a routed page while the installed app's media downloads (#1486): percent, what is
downloading, the box and time left, and a red bar along its foot. A readout only: no focusable control, no pointer
events. `views/media-setup/mount-media-strip.ts` mounts it and reserves its height above the page.

| Property                       | Meaning                             |
| ------------------------------ | ----------------------------------- |
| `percent`, `heading`, `detail` | The words, already formatted.       |
| `fraction`                     | 0 to 1: the bar.                    |
| `label`                        | The progress bar's accessible name. |

Attribute `docked`: fixed along the top of the window inside the safe area.

Events: none. Slots: none. Custom property: `--mc-media-strip-height` (default 48px, 44px on a phone).

# How Pourline works

A small Android shell hosts one web page. The page is the whole interface and holds the working copy of the data. The shell gives it Bluetooth, SQLite, files and an optional web server.

```mermaid
flowchart LR
    Dot[Timemore Dot] <-- Bluetooth LE --> DotScale
    DotScale <--> MainActivity
    MainActivity <-- JavaScript bridge --> Page[assets/app.js]
    MainActivity <--> Store[(SQLite)]
    RemoteServer <--> MainActivity
    Browser[Browser on the same Wi-Fi] <-- HTTP and code --> RemoteServer
```

| Part | Role |
|---|---|
| `src/app/pourline/DotProtocol.java` | Frames, checksums and decoding. Pure Java. |
| `src/app/pourline/DotScale.java` | Scanning, pairing, connecting, reconnecting and commands |
| `src/app/pourline/Store.java` | SQLite database `pourline.db` |
| `src/app/pourline/RemoteServer.java` | HTTP server for editing from another device. Pure Java. |
| `src/app/pourline/MainActivity.java` | WebView host, JavaScript bridge (`Native`), permissions and backup files |
| `assets/app.js`, `app.css`, `index.html` | The interface, in plain JavaScript |
| `assets/tint.js` | Page color in a browser before the first paint |
| `patch_manifest.py` | Adds `neverForLocation`, which the SDK used for compiling does not know |

## Data

- `save()` sends only what changed to SQLite, as one transaction.
- Tables: `recipes`, `pours`, `grinders`, `beans`, `grind_settings`, `brews`, `settings`. `Store.onUpgrade` moves older databases forward.
- Everything received from another device or a backup is checked by `CLEAN` or `wholeBrew` in `app.js`.

## The Dot

- [Official protocol](https://github.com/TIMEMORE-COFFEE/open-scale-protocol): service `FFF0`, notify `FFF1`, write `FFF2`. The scale must be paired first.
- The weight arrives every 100 ms.
- Real scales send `00 00` as the checksum, so incoming checksums are not checked.
- The scale talks to one device at a time.
- Command `0x08` (standard weighing mode) is not in the official document, but other drivers use it.
- High connection priority and a larger MTU keep the weight from lagging.

## The guide

- If the scale falls back to zero during a pour, `kept()` adds the lost weight back, so the targets stay right.
- The timer starts with the water, not with a drip or melting ice.
- If the scale is not connected, the guide waits and starts once it connects.

## The screen saver

It appears after two minutes without a touch while the scale is away, never over a brew or an edit. It shows the time over a low wave, drifts a little each minute to protect the display, and dims the window from 22:00 to 07:00. A tap or the scale waking up closes it.

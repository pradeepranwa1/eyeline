# Eyeline

A camera recorder with a built-in teleprompter for Mac. It runs entirely on your computer: no account, no upload.

## Features

- Smooth teleprompter near the top of the screen, close to your camera
- Speed in words per minute, so changing the text size keeps your reading pace
- Resize the teleprompter by dragging its edges or corners, even while recording
- Records up to 4K if your camera supports it, with pause and resume
- Saves MP4 files to `~/Movies/Eyeline` as you record
- The script never appears in the video

## Requirements

- macOS and Google Chrome
- [Node.js](https://nodejs.org) 22 or later
- [ffmpeg](https://ffmpeg.org): `brew install ffmpeg`

There are no npm packages to install.

## Run it

Double-click `Start Eyeline.command`, or run:

```bash
node server.js
```

Then open http://localhost:4173 and allow the camera and microphone.

## Shortcuts

| Key | Action |
|---|---|
| R | Record or stop |
| P | Pause or resume recording |
| Space | Play or pause the text |
| ↑ ↓ | Change speed |
| ← → | Move back or ahead |
| Esc | Cancel the countdown |

## Options

Set `PORT` to use a different port, or `EYELINE_DIR` to save recordings somewhere else. The double-click launcher always opens port 4173.

## Privacy

The server only accepts connections from your own Mac. Recordings and scripts stay on it.

## License

[MIT](LICENSE)

# Record player

Run the following from the repository root to recreate the local copies from the supplied album folder. The script requires FFmpeg and ffprobe. It reads numbered FLAC or MP3 files in filename order and cover.jpg. It replaces the generated tracks, artwork and manifest for the given slug.

```sh
node scripts/prepare-record.mjs "$HOME/Downloads/Skee Mask - ITLP19 - Resort" resort
node scripts/prepare-record.mjs "$HOME/Downloads/Skee Mask - ITLP04 - Compro" compro
```

The player uses one audio element and sets its source on demand. During local development Next.js serves the generated MP3s from public/player-audio. These files are excluded from Git and Vercel uploads. Keep the originals outside the project.

## Hosted playback

For music cleared for public streaming, copy the resort and compro directories inside public/player-audio to an object store or CDN. Preserve the filenames. Serve audio/mpeg over HTTPS with byte ranges for seeking. Set NEXT_PUBLIC_PLAYER_MEDIA_URL in Vercel before building and redeploy after changes. For example, a value of https://media.example.org/records makes the first track resolve to https://media.example.org/records/resort/01.mp3. This URL is public. Never put a storage token in it.

Check that requesting a small range returns HTTP 206 and a Content-Range header. Use versioned paths if caching files as immutable. Without hosted audio, a clean deployment has the artwork and scene only.

## Materials and controls

The cabinet and floor use Poly Haven CC0 diffuse, OpenGL normal and roughness maps from [Wood Table 001](https://polyhaven.com/a/wood_table_001) and [Herringbone Parquet](https://polyhaven.com/a/herringbone_parquet). The sleeve is typeset in printing.ts from the track manifest. The small acknowledgments are abbreviated.

Click the deck to look down and the sleeve to read it. Click the exposed rear sleeve or press Enter in sleeve view to change records. Click the front sleeve to return. Drag the volume knob up or down. Drag the stylus or vinyl toward the center to seek forward across the album. With the canvas focused, use Enter for the deck, S for the sleeve, Escape to step back, Space to play or pause, and the left and right arrows to skip.

Same-origin audio enables live meters automatically. For external audio, enable CORS on the media host for the site origin, then set `NEXT_PUBLIC_PLAYER_MEDIA_CORS=true` before building to enable meters. Otherwise the player uses native audio playback.

The default R2 bucket allows the www and apex production origins, so both enable meters automatically. Set NEXT_PUBLIC_PLAYER_MEDIA_CORS=false to disable cross-origin meters.

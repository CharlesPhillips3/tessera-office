# 👉 [Open Tessera Office](https://charlesphillips3.github.io/tessera-office/)

**One link, ten apps, no sign-up.** Click it and you land on a dashboard of every app. Everything saves automatically in your browser, opens and saves real Office files, and any file can be shared to work on together live.

| App | What it's for | Opens / saves |
|---|---|---|
| **Docs** | Letters, reports, papers — styles, headers & footers with page numbers, comments, format painter, A4/Letter/Legal, tables, pictures, table of contents | .docx, .html, .md, .txt |
| **Sheets** | Budgets, trackers, models — 130+ formulas, fill handle, filters, freeze panes, merge, borders, dropdown lists, conditional formatting, PivotTables, notes, charts | .xlsx, .ods, .csv |
| **Slides** | Decks with themes, charts, animations, slide sorter, footers & slide numbers, presenter view with notes and timer | .pptx, .html |
| **Mail & Calendar** | Write mail (sends through your own mail app), read .eml, calendar, contacts | .eml, .ics, .vcf |
| **Notes** | Notebooks with sections, pages, to-dos, tags and search | .html, .md |
| **Web Studio** | Build websites visually (Design / Split / Code / Preview), site templates, creator blocks | site .zip, .html |
| **Image Studio** | Layers, brushes, shapes, text, filters, magic eraser, crop, thumbnails in every size, GIF maker, GIF from video | .png, .jpg, .webp, .gif |
| **Music Studio** | Drum machine, synth piano roll, chord helper, mic recording, beat presets | .wav |
| **Video Studio** | Timeline editing — trims, splits, titles, lower thirds, overlays, music, fades | .mp4 / .webm, .gif |
| **Meet** | Team chat channels, reactions, file drops, video calls and screen sharing | transcript .txt |

## Install on a Raspberry Pi 5 (or any Debian / Ubuntu / Raspberry Pi OS computer)
Open a terminal and paste:

```bash
curl -fsSL https://raw.githubusercontent.com/CharlesPhillips3/tessera-office/main/install.sh | bash
```

That adds **Tessera Office** to the menu (**Office** section) and the desktop, runs it from the Pi itself (it works without internet), makes Word, Excel, PowerPoint and CSV files open in it with a double-click, and lets you open and save files in your own folders and USB drives.

**Updating** — any of these:
- In the app: the green **Update** button appears by itself when there's a new version, or open **⚙ Settings → Check for updates**.
- In a terminal: `tessera-office --update`
- Or paste: `curl -fsSL https://raw.githubusercontent.com/CharlesPhillips3/tessera-office/main/update.sh | bash`

**Removing** — `bash ~/.local/share/tessera-office/uninstall.sh` (your documents are kept).

## Things you might not expect
- **Templates** — every Docs, Sheets and Slides start screen has ready-made files: resume, letters, report, budget, invoice, project tracker, loan calculator, pitch deck and more.
- **Work together live** — press **Share → Start live sharing** and send the link. Edits travel straight between browsers (encrypted, peer-to-peer); nothing is stored on a server.
- **Copy links** — share a whole document inside a link; whoever opens it gets their own copy.
- **Version history** — every file keeps its last 25 versions; restore any of them.
- **Ctrl+K** — jump to any file or app, or type what you want to do ("freeze", "pivot", "footer") to run any ribbon command. Press **?** for shortcuts.
- **Apps talk to each other** — send an image to Slides, Web Studio or Docs; turn a video frame into a thumbnail; make a song the soundtrack of a video; turn a Meet channel into Docs notes.
- **Install it** — on Chrome/Edge choose *Install app*; on iPhone choose *Share → Add to Home Screen*. It keeps working offline.
- **Dark mode**, tab-to-tab sync, drag-and-drop everywhere.

## Privacy
Your files stay in your browser on your device (IndexedDB). Download copies from each app's **File** tab to keep them elsewhere. Live sessions connect browsers directly; the public relays used to find each other only see an encrypted room name.

## Run it yourself
It's plain HTML, CSS and JavaScript with no build step. On a Pi or Linux computer, the installer above is the easy way (it adds a tiny local server, `server/tessera_server.py`, so you can open and save files in your folders). Serve the folder with any web server (for example `python3 -m http.server`) and open `index.html`, or host it on GitHub Pages.

## Credits
Tessera Office is original software and is not affiliated with Microsoft, Apple or Adobe. It bundles these open-source libraries in `vendor/` — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

# Eventually

Things to change at some point, but not urgently.

## Naming left over from plants and photos

These need changes on the server, so they wait:

- **Data folder `photos/` → `files/`:** affects the module option `photosDir` and the
  backup paths on the server.
- **Repository and folder names:** the GitHub repository is `plant-diary` and the local
  folder `orchid_diary`. The flake input on the server points at the repository.

## Features

- **Video previews:** tiles load the video's first frame in the browser. Real poster thumbnails would need ffmpeg on the server.
- **Upload progress:** shown per file. A percentage for large videos would need byte-level progress.
- **Sharing:**
  - A diary has exactly one owner.
  - No second owner, no ownership transfer.
  - The owner can't leave.
- **Recurring care intervals:** "every 14 days" for an event type and an object, due counted
  from the type's last event. Nothing would be stored per occurrence.
- **Follow-ups on event types:** an event type could propose its next reminder, e.g.
  _In Ruhephase_ → _Zurückstellen_ in six weeks.
- **Web Push:** real notifications would need push subscriptions and a timer that runs a
  one-shot sender. The calendar feed covers this for now.
- **Overview columns:** without saved settings there are none (the plant-specific defaults were removed). A neutral default might help new diaries.

## Workarounds

- **Requests rejected before their body is read:** `src/hooks.server.ts` closes them one second after answering. Otherwise Node never finishes them and adapter-node never exits when idle (`IDLE_TIMEOUT`). This can go once SvelteKit/adapter-node handle it. Consider reporting it upstream.

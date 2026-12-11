# ORACLE

Bonus #3 of the MIDI DRUMS BIBLE, at `m.thegrind.studio/midi-drums-bible/oracle`. The promise (emails, video 3):
"You tell it the speed and the feeling of your song. It finds the right beat for you in the pack, and you drag it
onto your track." Video 3's method, in that order: the speed says where to look (which styles live at that BPM),
the feeling says which one (sad → Pain Trap, summer → Afrobeats, club → Amapiano).

## Files

| file | what |
| --- | --- |
| `page.tsx` | the page: checks access (`access.ts`), then the app, or the "for owners" page |
| `Oracle.tsx` | the app (client): speed (type, tap, quick picks), the styles at that speed, feeling, the ranked beats |
| `feelings.ts` | the 10 feelings and the feelings of each style (below) |
| `words.ts` | every word on the page |
| `access.ts` | who gets in, the signed pass, which R2 object a request may get |
| `file/route.ts` | one MIDI file or a beat's MP3 preview: checks the pass, redirects to R2 (link valid 10 min) |
| `beat/route.ts` | the list of a beat's MIDI files (for "Every part of this beat") |
| `beats.json` | for the page: 48 styles (name, family, tempo range, and for the trap styles the 70-90 range of their full-time beats: `slo`, `shi`) and 1,920 beats (style, number, bpm, bars of the full song and the extended song) |
| `files.json` | server only: the 74,185 MIDI files, per beat |

`beats.json` and `files.json` are built from the pack on the drive by `tools/oracle_index.py` (the tempo ranges and
families come from `~/Desktop/MIDI Drum Kit 2 Tools/mdk2.py`). **After a pack rebuild**: run it again, upload the
two folders again (below), commit, deploy.

## Where the files are

The private R2 bucket (`lib/r2.ts`), the pack's own folders under `midi-drums-bible/pack/`:

- `midi-drums-bible/pack/1. Full Song Beats/<Style>/<beat>/…` (every MIDI file of every beat, as in the zip)
- `midi-drums-bible/pack/4. MP3 Previews/<Style>/<beat>.mp3` (the 45-second tour of each beat, `render_all.py`)

Uploaded on 2026-12-11 with the AWS CLI against R2 (`aws s3 sync "<pack>/1. Full Song Beats"
"s3://$R2_BUCKET/midi-drums-bible/pack/1. Full Song Beats" --endpoint-url https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com
--exclude "*.DS_Store"`, keys from `.env.local`; same for `4. MP3 Previews`). Nothing there is public: a file only
leaves through `file/route.ts`.

## Access

Buyers only, with the same proof the download route takes: the order id, checked with Stripe or PayPal
(`getOrder`, status succeeded, the pack in `unlocked(items)`). The thank-you page, the receipt email and the account
(`lib/account.ts`, the bible shelf's `oracle` entry) link to `/midi-drums-bible/oracle?order=<id>`. The page then
gives the browser a pass (the order and an expiry 3 days out, HMAC-signed with `ACCOUNT_SECRET` or the Supabase
service key); every file and preview request carries it, so Stripe is asked once per visit, not once per file.

The owner's look before December 21: `?preview=<ORACLE_PREVIEW_KEY>` (an env value in Vercel Production). Delete
the variable to close that door.

## Search

1. Speed: a beat counts at the song's speed, at half (a 70 BPM beat for a 140 song: make the clip 2 times longer)
   or at double (a 170 beat for an 85 song: 2 times shorter); half and double cost 1 BPM more than the same speed.
   The list takes the tightest window around the speed that still gives 8 beats: ±3, ±6, ±10, ±20 BPM.
   Above the feelings, the styles that live at that speed (their range ±3, or half or double of it), tap one to
   see only its beats. The trap styles also have beats written full-time at 70-90 bpm (mdk2.py `SLOW`, 2026-12-11):
   at 70-90 they count as the same speed, not half.
2. Feeling: a style fits a feeling with weight 3 (its first feeling), 2 or 1; 0 = not shown. No feeling = every style.
3. Order: weight, then the nearest speed, then the pack's order. At most 3 beats of a style in the first ones, so
   the list shows the choice; 12 at a time.

## The feelings of each style

Ten feelings a producer says out loud: sad, dark, hard, aggressive, chill, dreamy, love, summer (happy), club
(made to dance), bouncy. They are moods, not genre facts: each style gets the ones its own description in the
pack's STYLE GUIDE and the launch videos point to (video 3: drill "feels cold", Jersey Club "you want to dance",
dubstep "hits hard", sad → Pain Trap, summer → Afrobeats, club → Amapiano), strongest first. Change
`feelings.ts` to change them; this table must follow.

| style | 1st (3) | 2nd (2) | 3rd (1) |
| --- | --- | --- | --- |
| Trap | hard | dark | bouncy |
| Atlanta Trap | bouncy | hard | club |
| Dark Trap | dark | hard | aggressive |
| Melodic Trap | dreamy | sad | love |
| Psychedelic Trap | dreamy | dark | chill |
| Pain Trap | sad | dark | hard |
| Memphis Trap | dark | aggressive | hard |
| Florida Trap | bouncy | aggressive | hard |
| Slow Bounce | bouncy | chill | love |
| Drill | dark | aggressive | hard |
| Rage and Plugg | aggressive | hard | dreamy |
| Hyperpop | aggressive | club | dreamy |
| Detroit | hard | bouncy | aggressive |
| West Coast | bouncy | club | summer |
| Phonk | dark | aggressive | hard |
| Boom Bap | hard | chill | dark |
| Lo-Fi | chill | sad | dreamy |
| RnB Trapsoul | love | sad | chill |
| New Orleans Bounce | bouncy | club | summer |
| Miami Bass and Electro | club | bouncy | summer |
| Jersey Club | club | bouncy | summer |
| Reggaeton | summer | club | love |
| Dembow | club | bouncy | summer |
| Moombahton | summer | club | bouncy |
| Dancehall | summer | bouncy | club |
| Reggae | chill | summer | love |
| Baile Funk | club | bouncy | aggressive |
| Afrobeats | summer | love | bouncy |
| Amapiano | club | summer | chill |
| Gqom | dark | club | hard |
| House | club | summer | bouncy |
| Deep House | chill | club | dreamy |
| Tech House | club | bouncy | dark |
| Afro House | club | summer | dreamy |
| Disco and Nu Disco | summer | club | love |
| Techno | dark | club | hard |
| Trance | dreamy | club | summer |
| UK Garage | club | bouncy | love |
| Footwork and Juke | club | aggressive | bouncy |
| Drum and Bass | aggressive | club | dark |
| Jungle and Breaks | aggressive | dark | club |
| Dubstep | hard | dark | aggressive |
| EDM Trap | hard | club | aggressive |
| Future Bass | dreamy | summer | love |
| Synthwave | dreamy | dark | chill |
| Funk | bouncy | summer | club |
| Neo Soul | love | chill | dreamy |
| Rock and Pop Punk | aggressive | hard | sad |

## Drag

Chrome and Edge take `dataTransfer.setData("DownloadURL", "audio/midi:<name>.mid:<url>")`: the browser downloads
the file and drops it where the mouse lets go (a DAW track, the desktop, a folder). The URL is `file/route.ts` with
the pass; it redirects to R2. Safari and Firefox ignore DownloadURL (they drag the link), and phones can't drag a
file out: the Download button is there for them, and a click on the drag bar downloads too.

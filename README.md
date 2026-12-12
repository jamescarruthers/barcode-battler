# Zap It!

A quickfire learning game for children aged 4 to 8, made for a big TV and a handheld barcode scanner.

Each round is a deep-sea rescue. A question appears and bubbles float up from the sea bed, each with an
answer and a QR code. The child aims the scanner at the right bubble and pulls the trigger. The bubble
pops and a sea creature swims free. Hit the wrong bubble and it sinks, so aim counts as much as knowing
the answer. Each game is set in its own zone of the sea, from the sunlit shallows down to the midnight zone.

## Games

| Game | Cadet (about 4–5) | Explorer (about 5–6) | Captain (about 6–8) |
| --- | --- | --- | --- |
| Numbers | count to 10, find a number | count to 15, one more and one less, number words, biggest and smallest | numbers to 100, tens and ones, counting in 2s, 5s and 10s |
| Maths | adding with pictures | add and take away to 10, doubles, number bonds | to 20 and beyond, times tables, halves |
| Letters | first sounds, by ear and by letter | capitals and small letters, all first sounds | alphabet order, last sounds |
| Phonics | missing sound in short words | sh ch th ng, ai ee oa oo, igh ow oy, rhymes | the same sounds with four choices, harder rhymes |
| Reading | match short words and pictures | longer words, tricky words | sentences with a missing word, read and choose |

A round is ten questions. A right answer first time earns two stars; a right answer on a later try
earns one. The best score for each game and level is kept in the browser.

### How it teaches

These choices follow a review of the research, in `reports/` on the research branch.

- **Missed questions come back.** A question not answered first time returns two or three questions
  later, with the answers in new places. Recalling it again is what makes it stick.
- **No reward for speed.** A bonus for fast answers paid children to guess. Running out of time costs
  the same as one wrong guess: a wrong bubble sinks as a clue and the clock starts again.
- **The question comes first.** It is shown and spoken alone; the answers float up after a pause.
- **The clock waits for the answers**, and is off at the Cadet level unless you turn it on. It runs for
  30, 24 or 18 seconds by level.
- **The screen holds still during a question.** Fish stop and loose bubbles fade, so the only bubbles
  on screen are answers. The celebration comes after.
- **Bubble wobble is a setting, not part of the level**, so a harder level tests knowledge and not aim.
- **A wrong answer gets "Not that one, have another go"**, and the full answer is always shown and
  spoken at the end.
- **The youngest listen for sounds.** "Which one starts like sun?" has no letters on screen; the
  options are read aloud.

The levels are Cadet, Explorer and Captain. Against the England curriculum they are roughly Reception,
Year 1 and Year 2, so treat the ages as a guide and pick by content.

## Setting up

1. Open the page on the computer that drives the TV. Chrome or Edge works best.
2. Plug in the scanner. It must act as a keyboard (the usual default). A suffix of Enter is best, but the
   game also accepts scans with no suffix.
3. Scan any game on the menu. The page goes full screen when a round starts.

### Scanner check

Zap **Scanner check** on the menu (or press `7`) to find the right code size for your room. Stand where
the children will play and zap each code as it appears. Every code is smaller than the last. When one
goes unread for 12 seconds, twice, the check ends and sets the game's codes to 1.3 times the smallest
one read. The bubbles shrink or grow to match. The size is kept in the browser; run the check again if
you move the TV or change the screen.

The scanner must be an imager (2D) type to read codes from a screen. Laser scanners cannot. If scans are
slow, turn the TV brightness up and stand one to two metres away.

The codes hold only capital letters and digits (`BB7`, `BBSH`, `BBCAT`), so a scanner set to the wrong
keyboard layout will still work.

## Keys for grown-ups

| Key | Does |
| --- | --- |
| 1–9 | choose a card or bubble without the scanner |
| F | full screen on or off |
| M | sound and voice on or off |
| T | timer: auto (off for Cadet), on, fast or off |
| W | bubble wobble: auto (still for Cadet), still or lively |
| R | say the question again |
| V | change the voice |
| Esc | back to the menu |

The mouse works too.

### The voice

The voice is the browser's built-in speech, so its quality depends on the browser and computer. The game
picks the best British English voice it can find. Press `V` to hear the next one; your choice is kept.

- **Edge on Windows** has the best voices: the online "Natural" ones, such as Sonia, Libby and Maisie.
  They need an internet connection.
- **Chrome** has "Google UK English Female", which is good.
- **Safari and macOS** sound best once you download an enhanced or premium voice in System Settings,
  under Accessibility, Spoken Content.

Without a voice the game skips the listening questions.

## Working on it

Plain HTML, CSS and JavaScript with no build step. Open `index.html` in a browser.

- `js/questions.js` — the question bank
- `js/game.js` — screens, scanner input, scoring
- `js/sound.js` — sound effects and voice
- `css/style.css` — a 1920 × 1080 stage, scaled to fit the screen

Check the question bank with:

```bash
node test/questions.test.js
```

Pushing to `main` deploys the site to GitHub Pages.

## Credits

QR codes by [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT). Fonts are
[Andika](https://software.sil.org/andika/) and [Fredoka](https://fonts.google.com/specimen/Fredoka),
both under the SIL Open Font License.

# Pixel art interactive portfolio: plan

Branch: `feat/pixel-portfolio` (off `master`). Status: v1 implemented and tested; v2 and v3 not started.

## Changes made while building v1

- Font is Jersey 10, not Pixelify Sans, whose capital B reads like a G.
- The header is not a platform and the cat cannot go above it: standing there covered the name.
- The cat drops in below the header, onto the first platform in view.
- Movement keys work while a link is focused; only Space and Enter are left to it.
- One scratching post runs the full height of the page, so every section can be reached.
- The Play button is in the header: floating over the page, it hid text.
- Fixed an existing horizontal scrollbar on desktop caused by the strolling cats.
- The pixel logo and favicon moved from v2 into v1.
- Frames are background strips, not stacked box-shadows, which slowed scrolling in WebKit.

## Decisions

| Topic | Decision |
|---|---|
| Movement | Side-view platformer on the existing page |
| Content | Always readable; playing is optional, started with a Play button |
| Cat | Visitor chooses fluffy or tuxedo; the other one stays on the page |
| v1 | Pixel art restyle on all devices, plus the controllable cat on the desktop homepage |
| UI library | None. Own components with SCSS Modules |
| Game engine | None. Small TypeScript script moving a sprite over the real HTML |

### Why no libraries

- The site does not use Chakra UI. It only appears in the What Day Is Next case study.
- NES.css and RPGUI were last published in 2022 and style the page globally, which does not fit scoped modules and tokens.
- Excalibur, Phaser and Kaplay are built around a canvas. The content here must stay as HTML for reading, links, search engines and the static checks.

## Constraints

- No React hydration. The game is a browser script, like `navigation.ts`.
- Phones and tablets never get the Play button or download the game code. They keep the strolling cats.
- Without JavaScript, the site works as it does today.
- `main[data-portfolio]` is the scroll container, not the window.
- Existing URLs, metadata, translations and CV privacy rules stay as they are.

## v1

### 1. Pixel art restyle (all pages, all devices)

- Add tokens to the existing maps: pixel font and any accent colors. Add a shared pixel frame mixin (square corners, stepped borders, hard shadows).
- Jersey 10 for headings, navigation and buttons, loaded with the current Google Fonts link. JetBrains Mono stays for paragraphs so long text remains readable.
- Restyle header, summary, about, experience, projects, contact, back-to-top and project detail pages.
- Keep the current color palette. Project screenshots and the avatar stay sharp inside pixel frames.

### 2. Play mode (desktop homepage)

- Offered only when `(hover: hover) and (pointer: fine)` and the window is at least 1024px wide. The module is loaded with a dynamic `import()` when Play is pressed. Shrinking the window ends play.
- The Play button is rendered `hidden`; the script reveals it only on desktop.
- Play opens a cat picker that behaves like a dialog: focus moves into it, Escape closes it, and focus returns to Play when play ends. This also stops Space from pressing Play again.
- The chosen cat leaves the bottom strip; the other stays there.

| Key | Action |
|---|---|
| Left / Right, A / D | Walk |
| Space, Up, W | Jump |
| Down, S | Drop through a platform |
| Up / Down, W / S on the post | Climb |
| E, Enter | Open the main link of the platform the cat is on |
| Escape | Exit play mode |

- Keys are captured only during play. Space and Enter are left to a focused link or button.
- Platforms are real elements marked with `data-platform` (section title lines, cards). They can be jumped through from below. Positions are measured again on resize and font load.
- The page scrolls to follow the cat, using instant scrolling (the container's smooth scrolling would make the camera lag). The header stays visible during play, so `navigation.ts` must not hide it on camera scrolls.
- Any scrolling by the visitor (wheel, scrollbar, find in page, keyboard) releases the camera until the next move.
- Header links move the cat to that section.
- Standing on a section or card marks it as found. Found marks and the chosen cat last for the browser session, so opening a case study does not erase them.
- With reduced motion, the camera jumps instead of gliding.
- Controls hint and picker are translated in `en.json` and `es.json`.

### Main risk: climbing back up

Falling down the page is easy; some cards, especially in Experience, are much taller than a jump. Where the gap is too big, add pixel scratching posts the cat can climb. Prototype movement first and confirm every platform is reachable at 1024px and 1920px, in both languages, before polishing.

### Art

The current sheets are enough for v1: stand and step for walking, crouch for takeoff and landing, step while airborne, sleep when idle. Dedicated jump and climb frames would look better and can be added later.

### Order of work and checks

| Step | Check |
|---|---|
| 1. Tokens, font, frame mixin | Build passes |
| 2. Restyle | Static checks pass; desktop and phone layouts reviewed in both languages |
| 3. Movement and collision as pure functions | Vitest |
| 4. Play button, picker, keys, camera, platforms | Vitest for gating, keys and Escape; every platform reachable |
| 5. Found marks, interaction, translations | Static checks; manual playthrough |
| 6. Update `AGENTS.md`, the portfolio case study and its screenshot | Diff review |

Final pass: `npm run lint`, `npm test`, `npm run build`, `npm run test:static`, and an independent code review.

## Later versions

- **v2:** found counter and a reward for finding everything, the second cat giving hints, extra sprite frames.
- **v3:** playable project pages, optional sound (off by default).

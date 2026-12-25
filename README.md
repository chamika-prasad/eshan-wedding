# Savindya & Eshan — Wedding Invitation

A single-page, mobile-responsive digital wedding invitation built with
React + TypeScript + Vite. Ready to deploy to Vercel, Cloudflare Pages or Netlify.

## What's inside

- Full-screen cover photo → tap to open the invitation
- Formal invitation wording
- Live countdown to the big day
- Engagement photo slideshow ("Our Story")
- Wedding day timeline with real clock times
- Venue section with an embedded Google Map + "Get Directions" button
- Built-in RSVP form (name, attendance, drink preference) posting to a Google Sheet
- Background music with a play/pause button
- Floating hearts drifting across the whole invitation

## 1. Everything you'll actually want to edit lives in one file

Open **`src/weddingData.ts`**. It's a plain-English config file — names,
date, venue, timeline, photos, music, RSVP wiring — no need to touch any
component code for day-to-day changes.

## Collecting RSVPs

Guests reply on a form built into the invitation itself. Each reply is posted
straight to a Google Form, which records it as a row in a Google Sheet — no
database, no server, no submission limit. To get it as a spreadsheet:
open the Sheet → **File → Download → Microsoft Excel (.xlsx)**.

Until you finish the setup below, the RSVP section falls back to a plain link
to `rsvpFormUrl`, so the site is never broken while you're mid-setup.

### 1. Build the Google Form

At [forms.google.com](https://forms.google.com) → Blank. Add **exactly three**
questions:

| # | Question | Type | Options (type these exactly) |
|---|----------|------|------------------------------|
| 1 | Full name | Short answer | — |
| 2 | Will you attend? | Multiple choice | `Joyfully accepts` / `Regretfully declines` |
| 3 | Drink preference | Multiple choice | `Alcoholic` / `Non-alcoholic` |

Two settings that will silently break everything if you get them wrong:

- **Leave every question NOT required.** The website does the validating, and a
  guest who isn't attending sends no drink answer at all. A required question on
  Google's side makes Google reject those replies.
- **Turn OFF** "Collect email addresses", "Limit to 1 response", and anything
  else that needs a sign-in — otherwise guests are forced to log into a Google
  account and the reply fails.

Then: **Responses** tab → the green Sheets icon → **Create** to make the Sheet.

### 2. Get the four values

Three-dot menu (⋮) → **Get pre-filled link** → type a dummy answer into each
question → **Get link** → **Copy link**. You'll get something like:

```
https://docs.google.com/forms/d/e/1FAIpQLSxxxxxxxx/viewform?usp=pp_url
  &entry.1234567890=Test+Name
  &entry.0987654321=Joyfully+accepts
  &entry.1122334455=Alcoholic
```

### 3. Paste them into `src/weddingData.ts`

Find `rsvpConfig` and fill in the endpoint plus the three `entry.` ids, in the
same order as the questions:

```ts
export const rsvpConfig: RsvpConfig = {
  endpoint: 'https://docs.google.com/forms/d/e/1FAIpQLSxxxxxxxx/formResponse',
  fields: {
    fullName: 'entry.1234567890',
    attending: 'entry.0987654321',
    drink: 'entry.1122334455',
  },
  ...
};
```

Note the endpoint ends in **`/formResponse`**, not `/viewform`.

The `options` strings in that same config are sent to Google verbatim, so they
must match the form's answer choices character for character.

### 4. Test it before you send the invitation out

Submit a test reply **twice** — once accepting, once declining — and check both
rows land in the Sheet. The declining path sends fewer fields, so it's the one
that breaks if a question was left "required". Delete the test rows afterwards.

This matters because of how the form talks to Google: the browser hides Google's
response from us, so the site can confirm a reply *was sent* but not that Google
*stored* it. One test now is worth more than any amount of code.

### Add your real photos
Drop image files into the `public/` folder, e.g. `public/cover.jpg`,
`public/engagement-1.jpg`, then point to them in `weddingData.ts`:

```ts
export const coverPhotoSrc: string | null = '/cover.jpg';

export const engagementSlides: readonly Slide[] = [
  { photoSrc: '/engagement-1.jpg', caption: 'The proposal, sunset by the sea' },
  // ...
];
```

Every field is typed, so a typo (`photoSource` instead of `photoSrc`) or a
missing caption is caught before you deploy:

```bash
npm run typecheck
```

### Add your background music

The music button (top-right) needs an audio file. Drop one into `public/`
and point `musicSrc` at it in `src/weddingData.ts`:

```ts
export const musicSrc: string | null = '/music.mp3';
```

Until that file exists the button hides itself automatically, so nothing
looks broken. Set `musicSrc` to `null` if you'd rather have no music at all,
and `musicVolume` (0–1) to change how loud it sits.

The music tries to start as soon as the page loads. Browsers block audio
that the visitor didn't ask for, so when that happens it starts on their
first tap instead — which is the "Open Invitation" button anyway, so in
practice it begins right as the invitation opens. Guests can switch it off
at any time with the button, and it won't restart on them after that.

### About the cover photo

The cover photo fills the entire entrance screen behind the names, so pick a
**portrait/vertical** shot with the couple near the centre. On phones the
image is cropped to fill, and anything near the edges may be cut off.

Until you add real photos, the site shows tasteful placeholder frames so
nothing looks broken.

## 2. Run it locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

## 3. Deploy

Config files for both hosts are included — `vercel.json` and `netlify.toml`.
Whichever you use ignores the other, so you can keep both or delete one.

**Vercel (no branding on the free plan):**
1. Push this folder to a GitHub repo.
2. Go to [vercel.com/new](https://vercel.com/new), import the repo, click Deploy.
3. Settings come from `vercel.json`. Every future `git push` redeploys.

**Cloudflare Pages (no branding, unlimited bandwidth):**
Import the repo, set build command `npm run build` and output directory `dist`.

**Netlify:** import the repo and it reads `netlify.toml`. Note that the free
Starter plan displays a "Powered by Netlify" badge on your site; removing it
requires a paid plan.

**No GitHub? Drag & drop:** run `npm run build`, then drag the generated
`dist` folder onto [app.netlify.com/drop](https://app.netlify.com/drop). Quick,
but you must rebuild and re-drag for *every* change — nothing updates by itself.

Either way, `npm run build` type-checks first, so a broken build fails the
deploy instead of publishing a broken site.

## 4. Customize the look

Colors and type live as CSS variables at the top of `src/styles.css`
(`:root { --forest: #1a4f03; ... }`). Change a value there and it updates
everywhere.

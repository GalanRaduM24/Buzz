# Buzz marketing site

From this directory, install the locked dependencies with `npm ci` and start the live preview with `npm run dev`. Open [the local preview](http://127.0.0.1:4175/).

```sh
npm run build
npm run preview
```

The preview command serves the production build and the early-access endpoint. Use `BUZZ_PORT` and `BUZZ_HOST` to change the address. Set `BUZZ_ACCESS_DIR` to a private, persistent directory for the signup records. By default, the server writes one JSON record per email to the gitignored `.access/` directory. This is a local signup list with no email delivery or CRM integration.

The radar, studio, marketplace, and bounty use illustrative content. The studio switches among prepared example outputs. Images and fonts are served from `public/media`.

The original campaign artwork was made with the built-in image generation tool. The asset prompts called for a floating chrome megaphone reflecting electric lime, direct-flash portraits for three creator categories, and three editorial product concepts featuring a running shoe, a violet pocket camera, and an orange glass bottle.

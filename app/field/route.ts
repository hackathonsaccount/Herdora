export const dynamic = 'force-dynamic'
export function GET() {
  return new Response(
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Field notes | HERDORA</title><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/field.css"><script type="module" src="/field.js"></script></head>
<body><main>
<header><a href="/farmer/dashboard"><img src="/favicon.svg" width="40" height="40" alt=""> HERDORA</a><span id="net"></span></header>
<h1>Field notes</h1>
<p id="available" role="status">Checking offline availability…</p>
<section id="access">
<form id="login" autocomplete="off">
<h2 id="intro">Unlock this device</h2>
<p id="hint"></p>
<label>Field passphrase<input id="pass" type="password" required minlength="10" maxlength="128" autocomplete="off" placeholder="At least 10 characters"></label>
<button id="continue">Unlock</button>
</form>
<p><a href="/login">Sign in online</a> · <a href="/farmer/intelligence">Herd Intelligence</a></p>
<button class="aside" id="erase">Forget this device</button>
</section>
<section hidden id="desk">
<header><b id="farm"></b><button class="aside" id="lock">Lock</button></header>
<form id="note">
<label>Animal<select id="animal" name="animal" required></select></label>
<label>Observation date (UTC)<input type="date" id="day" required name="day"></label>
<label>Change observed<select required name="category"><option>Other</option><option>Appetite</option><option>Behaviour</option><option>Movement</option><option>Breathing</option><option>Water intake</option></select></label>
<label>What did you notice?<textarea name="description" required maxlength="500" rows="4"></textarea></label>
<button>Save and queue</button>
</form>
<header><h2 id="count">Pending notes</h2><button class="aside" id="sync">Sync now</button></header>
<p id="synced" aria-live="polite"></p>
<div id="list"></div>
<small>Notes sync to this farm while this page is unlocked and connected. Lock when you’re done. A saved note is not a message to a vet.</small>
<p><a href="/farmer/intelligence">Open Herd Intelligence online →</a></p>
</section>
<div id="status" role="alert"></div>
</main></body></html>`,
    {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Herdora-Shell': 'field',
        'Cache-Control': 'no-cache',
        'Content-Security-Policy':
          "default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'none'",
      },
    },
  )
}

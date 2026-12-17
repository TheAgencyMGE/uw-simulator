# Contributing to UW Simulator

UW Simulator is an unofficial student-made parody game. It is not affiliated
with or endorsed by the University of Washington.

## Ground rules

- Nobody pushes directly to `main`. Fork the repo, make a branch, and open a
  pull request.
- Keep the game slapstick. Characters can slip, ragdoll, fall, get launched,
  and get back up unhurt.
- Do not add guns aimed at students, blood, gore, deaths as the joke, or
  features that target or humiliate specific real people.
- Do not add official University of Washington logos, seals, the Block W, or
  official Husky mascot art. Do not imply UW endorsement.
- Do not commit secrets. No `.env` files, API keys, tokens, passwords,
  private keys, TURN credentials, webhook URLs, or personal contact details.
- Third-party assets keep their own licenses. If you add an asset, include
  its source, author, license, and attribution in the relevant credits file.
  Do not add assets you do not have the right to redistribute.

## Development

Requirements: Node.js 22.9 or newer.

```sh
npm install
npm run dev
```

For the game server:

```sh
npm run build
npm start
```

Before opening a pull request, run:

```sh
npm run check
npm test
```

## Pull requests

- Keep changes scoped. One feature or fix per pull request is easier to review.
- Explain what changed, why it helps players, and how you tested it.
- Screenshots or short clips help for visual changes.
- The maintainer may reject features that break the content rules above, even if
  the code works. A rejected pull request is not part of the official game.

## Voice chat

Proximity voice is temporarily closed. Do not reopen it with direct
peer-to-peer ICE in public campuses. Voice should only return with relay-only
TURN, short-lived server-generated TURN credentials, bandwidth caps, and a
check that no host or server-reflexive ICE candidates leak player IPs.

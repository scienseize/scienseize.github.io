---
title: iGames
order: 5
kind: Realtime web app
year: '2026'
blurb: Official clock, big-screen scoreboard and live stats for iACADEMY's intramural basketball.
images: [/projects/igames-game.webp, /projects/igames-players.webp]
tools: [React, TypeScript, Supabase, Vercel]
role: Creator
status: Ran the SHS intramurals basketball games, December 2026
href: https://github.com/scienseize/iso-igames
links:
  - { label: Live site, href: "https://iso-igames.vercel.app" }
---

One laptop at the scorer's table runs the FIBA game and shot clocks and drives a scoreboard on the gym's big screen. Two scorers, one per team, scan a QR code and enter stats from their phones with a per-game PIN. A stat waits on the phone until the server has it, so a bad connection never loses or doubles one.

Every box score is computed from a log of stat events, so an undo is just a voided row. Anyone can follow the live score, box scores, player stats and season leaders from their phone. It ran the senior high school intramurals games in December 2026.

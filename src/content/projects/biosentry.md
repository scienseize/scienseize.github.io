---
title: BioSentry Intelligence
order: 2
kind: Clinical triage
year: '2026'
blurb: An early-warning dashboard for Philippine hospital wards.
images: [/projects/biosentry.webp, /projects/biosentry-ward-sim.webp, /projects/biosentry-patch.webp]
cover: /projects/biosentry-patch.webp
demo:
  src: /projects/biosentry.mp4
  caption: Ward simulator — open Floor 4 and inspect the highest-ranked simulated patient’s vital signs.
tools: [FastAPI, React, TypeScript]
role: Developer, with the Kitchen team
status: Third Prize, Innovation Track, Huawei ICT Competition 2026–2027
award: Third prize
summary: >-
  An early-warning dashboard that ranks ward patients by their NEWS2 score, so clinicians know who to see first. A ward simulator runs a synthetic hospital in the browser, with vital signs from a modeled biosensor patch.
links:
  - { label: Dashboard, href: "https://github.com/kitchen-station/BioSentry-Intelligence" }
  - { label: Ward sim, href: "https://github.com/kitchen-station/biosentry-ward-sim" }
---

BioSentry ranks ward patients by their NEWS2 early-warning score, so clinicians know who to see first. Every view of patient data is audited.

Until a hospital is connected, a ward simulator runs a whole synthetic hospital in the browser, with patients whose vital signs change over the shift. The vital signs would come from a biosensor patch worn on the chest, which I modeled in 3D.

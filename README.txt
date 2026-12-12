Quick Reply phone ទំហំ · Size tab — one-line change

size-chart.js in the vhm-catalogv2 repo (m3ngy35-glitch/vhm-catalogv2) still asks the OLD Size Finder link,
which has no E411 etc. This copy asks VH MEN System instead. Only line 19 changed:

  old: .../macros/s/AKfycbwyFdZKW3ZB5Z83TiXhUkMzW6QIZ88g_aOYxa8LsdjljLSC-JwvO7IERFSaVOIR3ad8/exec
  new: .../macros/s/AKfycbyfrqOrsqOPSG5aUz8a6XxOGIFzJwt3nq9ZfWSAYjwHCW58SBzP4ZPE0skQ1TYgVWUxfQ/exec

To put it live: on GitHub open vhm-catalogv2 → size-chart.js → Upload / replace with this file → Commit.
It is used by both quickreply.html (laptop) and quickreply-view.html (phone). Nothing else changes.
Tested 12 Dec 2026: with this link the phone Size tab finds E411 (chart MC57, M–3XL) from VH MEN System.

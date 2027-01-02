"""Saves the top 100 of every PvPHQ gamemode for the leaderboard on the front page.

PvPHQ doesn't answer other websites, so the page can't ask for the ranks itself.
Run from the folder of the website: python tools/update_leaderboard.py
"""
import json
import time
from datetime import date
from pathlib import Path
from urllib.request import Request, urlopen

URL = "https://pvphq.com/api/v1/leaderboard/ranked/{}?page=0&size=100"
MODES = ["sword", "axe", "mace", "spear_mace", "uhc", "vanilla", "cart", "pot", "netherite_pot", "smp", "diamond_smp"]

players, colors, boards = {}, {}, {}
for mode in ["overall", *MODES]:
    request = Request(URL.format(mode), headers={"Accept": "application/json", "User-Agent": "leaderboard-snapshot"})
    with urlopen(request, timeout=15) as answer:
        entries = json.load(answer)["entries"]
    if not entries:
        raise SystemExit(f"No players for {mode}, nothing was saved.")
    boards[mode] = []
    for entry in entries:
        tiers = {tier["gametype"]: tier for tier in entry["tiers"]}
        colors.update((tier["tier"], tier["tierColor"]) for tier in tiers.values())
        players[entry["name"]] = [tiers[name]["tier"] if name in tiers else "" for name in MODES]
        points = entry["points"] if mode == "overall" else entry["tr"]
        boards[mode].append([entry["name"], points, entry["wins"], entry["losses"]])
    time.sleep(0.4)

result = {"date": date.today().isoformat(), "modes": MODES, "colors": colors, "boards": boards, "players": players}
Path("data/leaderboard.json").write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
print(f"Saved {len(players)} players.")

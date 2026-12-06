import json, sys
LIMITS = {"name": 30, "subtitle": 30, "keywords": 100, "promotionalText": 170, "description": 4000, "whatsNew": 4000}
d = json.load(open(sys.argv[1]))
for loc, f in d.items():
    for k, v in f.items():
        n = len(v)
        flag = "OK " if n <= LIMITS[k] else "OVER"
        print(f"{flag} {loc:6} {k:16} {n:4}/{LIMITS[k]}")
    if "keywords" in f:
        kw = f["keywords"]
        assert ", " not in kw, f"{loc}: space after comma"
        idx = set((f.get("name","") + " " + f.get("subtitle","")).lower().replace(":", " ").replace(",", " ").replace("&", " ").split())
        dup = [w for w in kw.split(",") if w in idx]
        print(f"     {loc} keywords repeating name/subtitle words: {dup}")

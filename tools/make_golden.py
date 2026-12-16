"""Builds tests/golden.json: input events + what the Python engine (the Ubuntu app) plans for them.
The JS test (tests/test_engine.js) must reproduce every number. Usage:
  PYTHONHASHSEED=0 python3 tools/make_golden.py path/to/wt-planner"""
import sys, json, copy, os, random
sys.path.insert(0, sys.argv[1])
from wt_planner import engine as E, exporters as X

random.seed(7)
def R(*a, **k):
    r = E.new_race(*a, **k); return r

def officials(n, prefix="TO"):
    return [E.new_official(f"{prefix} {i+1:02d}") for i in range(n)]

cases = []
data = os.path.join(sys.argv[1], "wt_planner", "data")
for fn in ("example_q3.wtplan.json", "example_multiday.wtplan.json"):
    ev = X.load_json(os.path.join(data, fn)); ev["assignments"] = {}; ev.pop("_primary", None)
    cases.append((fn.split(".")[0], ev))

def mk(name, races, n, date="2027-06-12", tweak=None):
    ev = E.new_event(name, date, races=races); ev["officials"] = officials(n)
    if tweak: tweak(ev)
    cases.append((name, ev))

mk("sprint_ag_and_elite", [R("sprint", "age_group", "07:30"), R("sprint", "elite_women", "12:00"), R("sprint", "elite_men", "14:00")], 20)
mk("middle_long", [R("middle", "age_group", "07:00"), R("long", "age_group", "06:45", date="2027-06-13")], 16)
mk("relay_same_day", [R("sprint", "elite_women", "09:00"), R("sprint", "elite_men", "11:00"), R("mixed_relay", "elite_men", "15:00")], 22)
mk("youth_para_multi", [R("sprint", "junior_women", "09:00", date="2027-06-12"), R("sprint", "junior_men", "11:00", date="2027-06-12"),
                         R("sprint", "para", "08:00", date="2027-06-13"), R("standard", "u23_men", "13:00", date="2027-06-14")], 24)
mk("super_sprint_short_staff", [R("super_sprint", "elite_women", "10:00"), R("super_sprint", "elite_men", "10:45")], 9)

def tw1(ev):
    o = ev["officials"]
    o[0]["primary"] = "head_referee"; o[1]["primary"] = "cro"; o[2]["primary"] = "chief_swim"
    o[3]["available_from"] = "09:30"; o[4]["available_to"] = "11:00"; o[5]["max_secondary"] = 0
    o[6]["races"] = {ev["races"][1]["id"]: False}; o[7]["radio"] = False
    ev["event"]["td"] = "TD"; ev["event"]["md"] = "MD"; ev["event"]["jury"] = ["J1", "J2", ""]
    ev["positions"]["moto_to"]["enabled"] = True; ev["positions"]["asst_finish"]["count"] = 3
    ev["positions"]["chaperone"]["enabled"] = True; ev["positions"]["asst_aid_station"]["count"] = 0
    ev["races"][0]["shifts"] = {"finish_asst": [-5, 5], "aid": [10, 0]}
    ev["races"][1]["paces"]["gap_finish"] = 14; ev["races"][1]["schedule"]["lounge_open"] = 90
    ev["settings"]["buffer"] = 8; ev["settings"]["aid_pre"] = 40
    ev["sessions"] = {"to_meeting": {"enabled": False}, "athletes_briefing:elite": {"start": "16:30", "end": "17:30"},
                      "drivers_briefing": {"date": ev["races"][0]["date"] or "2027-06-12", "start": "07:00", "end": "07:30"}}
    ev["custom_sessions"] = [{"id": "c1", "name": "Dinner", "date": "2027-06-11", "start": "19:00", "end": "21:00", "attendees": ["all_tos"]},
                             {"id": "c2", "name": "Chiefs lunch", "date": "2027-06-12", "start": "12:00", "end": "12:30", "attendees": ["td", "chief_swim", "chief_run"]}]
mk("tweaks_and_overrides", [R("standard", "elite_women", "10:00"), R("standard", "elite_men", "13:30")], 21, tweak=tw1)

def tw2(ev):
    # locked rows and a LOC/volunteer row, then re-plan
    E.auto_assign(ev, keep_locked=False)
    keys = sorted(ev["assignments"])
    for k in keys[:6]: ev["assignments"][k]["locked"] = True
    ev["assignments"][keys[7]] = {"official": "", "locked": True}
    for k in keys[8:]: ev["assignments"].pop(k)
    ev.pop("_primary", None)
mk("locked_rows", [R("standard", "elite_women", "10:00"), R("standard", "elite_men", "12:45")], 18, tweak=tw2)

def tw3(ev):
    # sunrise / sunset, a start moved after sunrise, one moved before sunset, one too long for the daylight; tides; TO levels
    r = ev["races"]
    for x, (sr, ss) in zip(r, [("06:42", "19:10"), ("06:42", "19:10"), ("07:55", "16:20")]):
        x["sunrise"], x["sunset"] = sr, ss
    r[1]["daylight_before_sunset"] = 30
    r[0]["tides"] = [{"kind": "low", "time": "05:10", "height": "0.3 m"}, {"kind": "high", "time": "11:20", "height": "1.4 m"},
                     {"kind": "low", "time": "17:35", "height": ""}]
    r[0]["tide_notes"] = "Current along the swim course at high water"
    r[1]["tides"] = [{"kind": "high", "time": "16:05", "height": "1.2 m"}]
    for o, lv in zip(ev["officials"], ["1", "2", "3a", "3b", "3c", "", "2"]):
        o["level"] = lv
    ev["event"]["location"], ev["event"]["timezone"] = "43.5081, 16.4402", "Europe/Zagreb"
mk("daylight_and_tides", [R("standard", "elite_women", "06:30"), R("standard", "elite_men", "17:45"),
                          R("long", "age_group", "06:00", date="2027-06-13")], 20, tweak=tw3)

def tw4(ev):
    # Competition Rules 2 Dec 2026: Major Games briefing 2 days before, Age-Group mixed relay team confirmation,
    # the optional bike equipment check for draft-illegal races, an edited Elite briefing (no 16:00 warning at Major Games)
    ev["event"]["major_games"], ev["event"]["briefing_days"] = True, 2
    ev["positions"]["bike_check"]["enabled"] = True
    ev["sessions"] = {"athletes_briefing:elite": {"start": "15:00", "end": "16:00"}}
mk("rules_2027", [R("sprint", "elite_women", "09:00", date="2027-06-12"), R("standard", "age_group", "08:00", date="2027-06-13"),
                  R("mixed_relay", "age_group", "14:00", date="2027-06-13")], 22, tweak=tw4)

# Multisports (CR Appendix A, 2 Dec 2026): a festival with duathlon, aquathlon and aquabike, cross races, winter races
mk("multisport_festival", [R("du_sprint", "elite_men", "09:00", date="2027-05-01"), R("du_sprint", "elite_women", "11:00", date="2027-05-01"),
                           R("du_standard", "age_group", "08:00", date="2027-05-02"), R("aq_sprint", "elite_men", "15:00", date="2027-05-02"),
                           R("aq_standard_cold", "para", "16:00", date="2027-05-02"), R("ab_long", "age_group", "09:15", date="2027-05-03"),
                           R("du_relay_2x2", "elite_men", "14:00", date="2027-05-03")], 30, date="2027-05-01")
mk("cross_races", [R("xt_standard", "elite_women", "10:00"), R("xt_relay", "junior_men", "14:00"),
                   R("xd_sprint", "age_group", "10:00", date="2027-06-13")], 18)
mk("winter_races", [R("wt_sprint", "elite_men", "10:00", date="2027-02-10"), R("wt_relay_2x2", "elite_men", "13:00", date="2027-02-10"),
                    R("s3_standard", "age_group", "10:00", date="2027-02-11"), R("wd_sprint", "junior_women", "12:30", date="2027-02-11")],
   16, date="2027-02-10")

def summary(ev, res):
    rnd = lambda x: None if x is None else round(x, 6)
    return {
        "assignments": ev["assignments"],
        "rows": [[r["key"], r["official"], r["status"], r["role"], rnd(r["start"]), rnd(r["end"]), r["date"], r["race"]] for r in res["rows"]],
        "conflicts": [[c["official"], c["a"], c["b"], c["level"], c["gap"], c["a_time"], c["b_time"]] for c in res["conflicts"]],
        "sessions": [[s["id"], s["date"].isoformat(), rnd(s["start"]), rnd(s["end"]), s["enabled"], s["people"], s["name"], rnd(s["s"])] for s in res["sessions"]],
        "officials": [[o["name"], o["primary"], o["secondary"], o["conflicts"], len(o["duties"]), rnd(o["busy_min"]), o["races"]] for o in res["officials"]],
        "wt": [[w["name"], len(w["duties"]), w["conflicts"]] for w in res["wt_officials"]],
        "radios": res["radios"], "warnings": res["warnings"], "daylight": res["daylight"], "dates": [d.isoformat() for d in res["dates"]],
        "multiday": res["multiday"], "n_conflict": res["n_conflict"], "n_tight": res["n_tight"],
        "timelines": {k: {m: rnd(v) for m, v in tl.items() if not m.startswith("_")} for k, tl in res["timelines"].items()},
    "legs": {k: [[x["d"], rnd(x["min"]), rnd(x["t"])] for x in tl["_legs"]] for k, tl in res["timelines"].items()},
    "milestones": {r["id"]: [k for k, _l in E.milestones(r)] for r in ev["races"]},
        "fmt": [res["fmt"](m) for m in (0, 599.5, 1439.99, 1500.25, 3000)],
        "run_sheet": [[x["race"], x["item"], rnd(x["time"])] for x in E.run_sheet(ev, res)],
    }

out = []
for name, ev in cases:
    E.normalise(ev)
    inp = copy.deepcopy(ev)
    E.auto_assign(ev, keep_locked=True)
    res = E.evaluate(ev)
    out.append({"name": name, "input": inp, "expected": summary(ev, res)})
    print(f"{name:28s} rows {len(res['rows']):3d} unfilled {len(res['unfilled']):2d} conflicts {res['n_conflict']} tight {res['n_tight']}")
p = os.path.join(os.path.dirname(__file__), "..", "tests", "golden.json")
json.dump(out, open(p, "w"), ensure_ascii=False, indent=0, default=str)
print("wrote", os.path.normpath(p))

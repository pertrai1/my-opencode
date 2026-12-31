"""Opt-in OpenCode 2.7.0 synthetic transfer probe; never reads real sessions."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile


def require(condition, label):
    if not condition:
        raise RuntimeError(label)


def fixture(label, base, directory, parent=None):
    t = 1700000000000
    sid = "ses_fixture_" + label
    mid = "msg_fixture_" + label
    cid = "call_fixture_" + label
    info = {
        "id": sid, "projectID": "global", "cost": 0,
        "tokens": {"input": 0, "output": 0, "reasoning": 0,
                   "cache": {"read": 0, "write": 0}},
        "time": {"created": t, "updated": t + 4},
        "location": {"directory": str(directory)},
    }
    if parent:
        info["parentID"] = parent
    result = {"id": "result-" + label, "callId": cid,
              "head": "topic-H", "changed_files": ["src/limit.ts"]}
    tool = {
        "type": "tool", "id": cid, "name": "detect_changes_tool", "executed": False,
        "time": {"created": t + 1, "ran": t + 2, "completed": t + 3},
        "state": {"status": "completed",
                  "input": {"repo_root": "/fixture/review", "base": base,
                            "detail_level": "standard"},
                  "content": [{"type": "text", "text": json.dumps(result, separators=(",", ":"))}]},
    }
    return {"info": info, "messages": [{
        "id": mid, "type": "assistant", "agent": "synthetic",
        "model": {"providerID": "synthetic", "id": "synthetic"},
        "time": {"created": t + 1, "completed": t + 4}, "content": [tool],
    }]}


def grade(payload, expected):
    sid = expected["info"]["id"]
    messages = payload["messages"]
    wanted = expected["messages"][0]
    require(payload["info"]["id"] == sid, "incorrect selected session")
    require(payload["info"].get("parentID") == expected["info"].get("parentID"),
            "incorrect parent")
    require(len(messages) == 1 and messages[0]["id"] == wanted["id"],
            "incorrect selected message scope")
    require(messages[0]["time"] == wanted["time"], "incorrect settlement time")
    require(len(messages[0]["content"]) == 1, "incorrect call scope")
    actual = messages[0]["content"][0]
    tool = wanted["content"][0]
    for key in ("type", "id", "name", "executed", "time"):
        require(actual[key] == tool[key], "incorrect tool " + key)
    require(actual["state"]["status"] == "completed", "incorrect tool status")
    return (actual["state"]["input"] == tool["state"]["input"],
            actual["state"]["content"] == tool["state"]["content"])


def run(binary, directory):
    for name in ("home", "config", "data", "cache", "state", "fixture", "tmp"):
        (directory / name).mkdir()
    project = directory / "fixture"
    env = {
        "PATH": os.defpath, "HOME": str(directory / "home"),
        "XDG_CONFIG_HOME": str(directory / "config"),
        "XDG_DATA_HOME": str(directory / "data"),
        "XDG_CACHE_HOME": str(directory / "cache"),
        "XDG_STATE_HOME": str(directory / "state"),
        "TMPDIR": str(directory / "tmp"),
        "OPENCODE_DISABLE_AUTOUPDATE": "1",
    }

    def cli(*args, standalone=True):
        result = subprocess.run(
            [str(binary), *(["--standalone"] if standalone else []), *args],
            cwd=project, env=env,
            capture_output=True, text=True, timeout=90, check=False,
        )
        require(result.returncode == 0, f"{args[0]} exited {result.returncode}")
        return result.stdout

    require(cli("--version").strip() == "opencode v2.7.0", "wrong CLI version")
    db = Path(cli("debug", "paths", "db", standalone=False).strip()).resolve()
    require(db == directory / "data" / "opencode" / "opencode.db",
            "unexpected database path")
    # Freeze both inputs and expected outcomes before importing either session.
    fixtures = [fixture("tip", "tip-B", project),
                fixture("ancestor", "ancestor-M", project, "ses_fixture_tip")]
    for record in fixtures:
        sid = record["info"]["id"]
        path = directory / (sid + ".json")
        path.write_text(json.dumps(record), encoding="utf-8")
        require(cli("session", "import", str(path), "--directory", str(project)).strip()
                == "Imported session: " + sid, "missing fresh import receipt")
        print(f"import {sid}: confirmed", flush=True)

    for mode, flags, expected in (
        ("sanitized", ["--sanitize"], (False, False)),
        ("native", [], (True, True)),
    ):
        for record in fixtures:
            sid = record["info"]["id"]
            observed = json.loads(cli("session", "export", sid, *flags))
            outcome = grade(observed, record)
            require(outcome == expected, f"{mode} {sid}: unexpected evidence preservation")
            print(f"{mode} {sid}: scope/identity/state retained; "
                  f"exact args={outcome[0]}, linked result={outcome[1]}", flush=True)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python3 native-transfer-probe.py /path/to/verified/opencode")
    binary = Path(sys.argv[1]).resolve(strict=True)
    # Force a fresh workspace outside the caller's repository/profile.
    with tempfile.TemporaryDirectory(prefix="improve-synthetic-", dir="/tmp") as tmp:
        run(binary, Path(tmp).resolve())
    print("PASS: all four selected-export evidence checks")

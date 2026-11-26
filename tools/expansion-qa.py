#!/usr/bin/env python3
"""Build an isolated instrumented candidate; send actions to this task's QA driver."""
import importlib.util
import json
import os
from pathlib import Path
import sys
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'verification/2026-11-26-expansion'
PORT = int(os.environ.get('FIRELINE_QA_PORT', '8236'))


def actions(items):
    request = urllib.request.Request(
        f'http://127.0.0.1:{PORT}/__qa', data=json.dumps(items).encode(),
        headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(request, timeout=45) as response:
        return json.load(response)


def evaluate(expression):
    return actions({'type': 'read', 'expression': expression})[0]


def build():
    spec = importlib.util.spec_from_file_location('production_build', ROOT / 'tools/build.py')
    builder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(builder)
    code = builder.game()
    hook = ('window.__EXP={R,SH,PLAYER,WEAPON,WEAPONS,MAP,MAPS,MATCH,BOMB,BOTS,UI,SETTINGS,DEBUG,'
            'updateWeapon,updateViewmodelMotion,renderFrame,updatePlayer,updateCamera,renderBots,'
            'initWorld,syncHUD,buildShop,selectShopPage,botBlocked,navClear,navFindPath,'
            'AUDIO,spatial,audioSurfaceAt,sfx,hurtPlayer,recordPlayerHit,updateMatch,updateRespawns,camForward,showOver};')
    assert code.endswith('})();')
    code = code[:-5] + hook + '\n})();'
    OUT.mkdir(parents=True, exist_ok=True)
    file = OUT / 'candidate.html'
    file.write_text(builder.render_html(code))
    return str(file)


if __name__ == '__main__':
    command = sys.argv[1]
    if command == 'build':
        print(build())
    elif command == 'eval':
        print(json.dumps(evaluate(sys.argv[2]), ensure_ascii=False))
    elif command == 'run':
        print(json.dumps(actions(json.loads(Path(sys.argv[2]).read_text())), ensure_ascii=False))
    elif command == 'shot':
        print(actions({'type': 'shot', 'name': sys.argv[2]})[0])
    else:
        raise SystemExit('Use build, eval <expression>, run <actions.json>, or shot <name>')

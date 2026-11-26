#!/usr/bin/env python3
"""Actual renderer captures. Fixtures are explicit staging, not player input evidence."""
import importlib
import json
import sys

qa = importlib.import_module('expansion-qa')
VIEWS = {
    'snowline': {'spawn':[0,25,0,5,-1], 'generator':[-16,4.5,-20,1.2,10],
                 'data':[16,4.5,20.8,1.3,9], 'lane':[-21,-15,-21,1.2,9], 'radar':[7,6,-3,5,-5]},
    'redcurtain': {'spawn':[0,25,-9,3,9], 'auditorium':[-7,-9,-7,3,7],
                   'stage':[-7,8,-14,1.2,13.5], 'backstage':[17,1,22,1.4,5], 'side':[-22,-10,-22,1.6,14]},
    'hydrodam': {'spawn':[0,25,13,3,10], 'crane':[-23,-16,-13,4,-9], 'control':[-15,4,-19.5,1.3,11], 'generator':[15,8,8,1.5,11], 'dam':[-26,16,-36,-5,8]},
    'market': {'spawn':[0,25,0,3,0], 'street':[3,-15,-3,3,5], 'van':[-15,2,-20,1.5,8], 'power':[16,6,22.4,1.4,10], 'shop':[-17,-8,-21,1.2,-12]},
    'greenhouse': {'spawn':[0,25,-10,4,5], 'courtyard':[6,-8,-14,4,6],
                   'seeds':[-17,5,-21,1.4,12], 'control':[16,7,21,1.2,3], 'connection':[0,10,-15,2,9]},
}


def capture_map(map_id):
    qa.actions([{'type':'read', 'expression':f"FIRELINE.selectMap('{map_id}');FIRELINE.start({{live:true}});FIRELINE.debug('god',true);FIRELINE.debug('freezeBots',true);FIRELINE.debug('freezeTimer',true);FIRELINE.give('bren3');__EXP.MATCH.banner=null;true"},
                {'type':'wait', 'ms':250}])
    for name, view in VIEWS[map_id].items():
        expression = "(()=>{const [x,z,tx,ty,tz]="+json.dumps(view)+";FIRELINE.teleport(x,z,Math.atan2(-(tx-x),-(tz-z)),Math.atan2(ty-1.62,Math.hypot(tx-x,tz-z)));return true})()"
        qa.actions([{'type':'read','expression':expression},{'type':'wait','ms':180},
                    {'type':'shot','name':map_id+'-'+name}])
    print(map_id, 'five actual views saved', flush=True)


def capture_gun(gun):
    qa.actions([{'type':'read','expression':f"__EXP.UI.paused=false;FIRELINE.selectMap('saltcity');FIRELINE.start({{live:true}});FIRELINE.debug('freezeBots',true);FIRELINE.debug('freezeTimer',true);FIRELINE.give('{gun}');FIRELINE.teleport(-21,15,0,0);__EXP.MATCH.banner=null;true"},
                {'type':'wait','ms':250},{'type':'shot','name':gun+'-hip'},
                {'type':'read','expression':'FIRELINE.ads(true);true'},{'type':'wait','ms':450},
                {'type':'shot','name':gun+'-ads'}, {'type':'read','expression':'FIRELINE.ads(false);true'},
                {'type':'wait','ms':450}])
    states=[]
    for progress in [.05, .35, .55, .82, .98]:
        expression="(()=>{const e=__EXP,w=e.WEAPONS[e.PLAYER.cur];e.UI.paused=true;e.PLAYER.reloadPhase=w.reloadMode==='shell'?'insert':'magazine';e.PLAYER.reloadMax=w.reloadMode==='shell'?w.reloadInsert:w.reload;e.PLAYER.reloadT=e.PLAYER.reloadMax*(1-"+str(progress)+");e.PLAYER.mag[w.id]=3;e.updateViewmodelMotion(0);e.syncHUD();e.renderFrame();return {id:w.id,progress:"+str(progress)+",phase:e.PLAYER.reloadPhase,mag:e.PLAYER.mag[w.id],reloadT:e.PLAYER.reloadT}})()"
        result=qa.actions([{'type':'read','expression':expression},{'type':'shot','name':gun+'-reload-'+str(round(progress*100))}])
        states.append(result[0])
    qa.actions([{'type':'read','expression':"__EXP.UI.paused=false;FIRELINE.give('pistol');FIRELINE.give('"+gun+"');true"},
                {'type':'wait','ms':200},{'type':'shot','name':gun+'-cancelled'}])
    (qa.OUT/(gun+'-staged-motion.json')).write_text(json.dumps(states,indent=2))
    print(gun, 'hip ADS five reload phases and cancelled saved', flush=True)


if __name__ == '__main__':
    for item in sys.argv[1:]:
        capture_map(item) if item in VIEWS else capture_gun(item)

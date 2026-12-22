#!/usr/bin/env python3
"""Bygger analyse.js ud fra core.js og runtime.js.
Kør fra en hvilken som helst mappe:  python3 kildekode/build.py
Output: analyse.js i mappen over kildekode/ (appens rodmappe)."""
import os,sys
here=os.path.dirname(os.path.abspath(__file__))
root=os.path.dirname(here)
def rd(n):
    with open(os.path.join(here,n),encoding='utf-8') as f:return f.read()
core=rd('core.js').replace("if(typeof module!=='undefined')module.exports","if(typeof module!=='undefined'&&module.exports&&0)module.exports")
rt=rd('runtime.js')
out=os.path.join(root,'analyse.js')
with open(out,'w',encoding='utf-8') as f:
    f.write("/* Golf Vintertræning · Svinganalyse. Kører lokalt i browseren. */\n(function(){'use strict';\n"+core+"\n"+rt+"\n})();\n")
print('Skrev',out,os.path.getsize(out),'bytes')

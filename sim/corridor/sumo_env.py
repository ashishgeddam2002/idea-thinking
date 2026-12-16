"""Locate SUMO binaries (pip wheel 'eclipse-sumo' puts them next to python)."""
import os, shutil, sys

def binary(name):
    p = shutil.which(name)
    if p:
        return p
    cand = os.path.join(os.path.dirname(sys.executable), name)
    if os.path.exists(cand):
        return cand
    import sumolib
    return sumolib.checkBinary(name)

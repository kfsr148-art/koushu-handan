#!/bin/bash
# stop-gate.command -- Mac: stop the phone gate (also stops the restart loop of start-gate.command).
cd "$(dirname "$0")" || exit 1
mkdir -p data; echo off > data/off.txt; echo stop > data/stop.txt; echo "Stopping the phone gate."

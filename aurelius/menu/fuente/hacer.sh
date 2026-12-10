#!/bin/bash
cd "$(dirname "$0")" && python3 menu.py && (python3 -m http.server 8767 -d .. >/dev/null 2>&1 & echo $! > /tmp/menu-srv.pid) && sleep 1 && node pdf.cjs; kill "$(cat /tmp/menu-srv.pid)"

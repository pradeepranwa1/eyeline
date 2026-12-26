#!/bin/zsh -l
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
(sleep 1; open -a "Google Chrome" "http://localhost:4173" || open "http://localhost:4173") &
node server.js
wait

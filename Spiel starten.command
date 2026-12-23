#!/bin/bash
# Doppelklick startet das Spiel im Browser (ohne Internet). Fenster schliessen = Spiel-Server beenden.
cd "$(dirname "$0")" || exit 1
is_game() { curl -s -m 2 "http://127.0.0.1:$1/" | grep -q "Moin Bremen"; }

for port in 8765 8865 8965; do
  # Laeuft das Spiel schon? Dann nur den Browser oeffnen.
  if is_game "$port"; then open "http://127.0.0.1:$port/"; exit 0; fi
  # Port von einem anderen Programm belegt -> naechsten probieren
  if nc -z 127.0.0.1 "$port" 2>/dev/null; then continue; fi

  python3 -m http.server "$port" --bind 127.0.0.1 >/dev/null 2>&1 &
  server=$!
  trap 'kill $server 2>/dev/null' EXIT
  trap 'exit 0' INT TERM HUP
  for _ in $(seq 1 50); do is_game "$port" && break; sleep 0.2; done
  if ! is_game "$port"; then echo "Oyun başlatılamadı / Start fehlgeschlagen."; exit 1; fi
  open "http://127.0.0.1:$port/"
  echo "Moin Bremen! çalışıyor: http://127.0.0.1:$port/"
  echo "Kapatmak için bu pencereyi kapatın."
  wait $server
  exit 0
done
echo "Boş port bulunamadı / Kein freier Port."
exit 1

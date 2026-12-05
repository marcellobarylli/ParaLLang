#!/bin/bash
# One worker: conversations from plan k (entries given), each a start and two scripted replies.
k=$1; B=/tmp/claude-0/s/439504146155/scratchpad/audit2; cd /home/user/ParaLLang/server
python3 -c "
import json; plan=json.load(open('/tmp/claude-0/s/439504146155/scratchpad/audit/plan$k.json'))
for e in plan[::2]: print(e['unit'], e['step'], e['seed'])" | while read unit step seed; do
  out=$(node scripts/playtest.js start --port 313$k --dir $B/s$k --unit $unit --step $step --seed $seed --style "minimalist plain" 2>&1)
  id=$(echo "$out" | sed -n 's/^learner: //p')
  [ -z "$id" ] && { echo "fail $unit $seed" >> $B/errors.txt; continue; }
  case $unit in
    greetings) r1="Ciao! Mi chiamo Sam. Sto bene, grazie. E tu, come stai?"; r2="Grazie! Arrivederci, a presto!";;
    origins) r1="Ciao, sono Sam. Sono inglese, di Londra. E tu, di dove sei?"; r2="Che bello! Grazie, ciao!";;
    courtesy) r1="Scusi! Mi dispiace. Per favore, posso passare?"; r2="Grazie mille! Prego, prego.";;
    numbers) r1="Ho trenta anni. E tu, quanti anni hai?"; r2="Tre, quattro, cinque... grazie!";;
    cafe) r1="Buongiorno! Vorrei un caffè, per favore. Cosa c'è da mangiare?"; r2="Era buono, grazie! Il conto, per favore.";;
    likes) r1="Mi piace la musica e mi piace il caffè. Non mi piace la pioggia. E a te?"; r2="Anche a me! Grazie, ciao!";;
  esac
  node scripts/playtest.js say --port 313$k --dir $B/s$k --learner $id "$r1" > /dev/null 2>&1
  node scripts/playtest.js say --port 313$k --dir $B/s$k --learner $id "$r2" > /dev/null 2>&1
  echo "done $k $unit $seed" >> $B/progress.txt
done

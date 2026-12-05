import json, glob, re, sys
CATS = {
 'list/form/ledger/pencil': r'\b(list|form|ledger|pencil|clipboard|notebook|paper|modulo|lista|matita|registro)\b',
 'shop/door/shutter': r'\b(shop|door|shutters?|negozio|porta|bottega)\b',
 'roof/inn/cafe/kitchen': r'\b(roof|inn|caf[eé]|kitchen|tetto|locanda|cucina)\b',
 'indoors/room/inside': r'\b(indoors|inside|room|stanza|dentro)\b',
 'candle/bridge': r'\b(candle|candela|bridge|ponte)\b',
 'sit/seat (not bench/table)': r'\b(sits?|sitting|seated|seat)\b',
}
PROPW = {'bench':r'bench|panchina','table':r'table|tavol','stall':r'stall|bancarella|awning','cart':r'cart|carretto','signpost':r'signpost|cartello|sign\b','lantern':r'lantern|lamp|lanterna','fire':r'fire|fuoco|log\b','well':r'well\b|pozzo|bucket','crates':r'crates?|barrel|cassett','fence':r'fence|gate|cancello|recinto'}
def convs(d):
    out=[]
    for f in glob.glob(f'{d}/s*/transcripts/*.jsonl'):
        txt=[]
        for l in open(f):
            x=json.loads(l); n=x.get('npc') or {}
            txt += [n.get(k) or '' for k in ('narrative','native','translation')]
        out.append((f,' '.join(txt)))
    return out
for d in sys.argv[1:]:
    cs=convs(d); N=len(cs); print(f'== {d}: {N} conversations')
    for k,r in CATS.items():
        c=sum(1 for _,t in cs if re.search(r,t,re.I)); print(f'  {k:28s} {c:3d} ({100*c/N:.0f}%)')

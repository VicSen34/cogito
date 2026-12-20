# Genera js/words.js: soluciones (palabras comunes de palabras_soluciones.py presentes en el diccionario)
# e intentos válidos (diccionario + plurales + formas verbales regulares + irregulares comunes).
import unicodedata, json
# Uso: python tools/build_words.py /ruta/a/spanish  (en WSL: /usr/share/dict/spanish, paquete wspanish)
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE,'palabras_soluciones.py'),encoding='utf8').read())
def norm(s):
    s=s.lower().replace('ñ','\0')
    s=''.join(c for c in unicodedata.normalize('NFD',s) if unicodedata.category(c)!='Mn')
    return s.replace('\0','ñ')
AL=set('abcdefghijklmnñopqrstuvwxyz')
lem=set(norm(l.strip()) for l in open(sys.argv[1] if len(sys.argv)>1 else 'spanish.txt',encoding='utf8') if l.strip())
lem={w for w in lem if set(w)<=AL}
DROP=set('ejote merlo almez bosta ceñir ducto lacra mocos sesos'.split())
EXTRA=set('siete vacio tienda robot video gemelo cabina jungla juntos todos karma koala mafia yogur bingo lider'.split())
END={'ar':'o as a amos ais an e es emos en e o aba abas aban ado ada ados adas ando ad aste'.split(),
     'er':'o es e emos eis en a as amos an i io ia ias ian ido ida idos idas iendo ed iste'.split(),
     'ir':'o es e imos is en a as amos an i io ia ias ian ido ida idos idas iendo id iste'.split()}
IRR='''soy eres somos son era eras eran fui fue fueron sido siendo estoy estas esta estan estuve
voy vas vamos van iba ibas iban tengo tienes tiene tienen tuve tuvo hago haces hace hacen hice hizo hecho
puedo puedes puede pueden pude pudo quiero quieres quiere quieren quise quiso digo dices dice dicen dije dijo dicho
vengo vienes viene vienen vine vino pongo pones pone ponen puse puso puesto salgo salgan traigo trae traje
veo ves ven vimos visto sabes sabe saben supe supo duermo duerme muero muere muerto vuelvo vuelve vuelto
juego juegas juega juegan pienso piensa piensan siento siente sienten pido pide piden sigo sigue siguen
cuento cuenta cuentan encuentro empiezo empieza vuelo vuela vuelan entiendo cierro cierra pierdo pierde
oigo oye oyen leyendo leyeron creyendo cayendo huyo huye conozco parezco ofrezco nazco crezco
hemos hay habia hubo hayan haya tenga venga diga haga ponga salga sepa quepa'''.split()
forms=set()
for w in lem:
    base=w[:-2] if w.endswith('se') and w[-4:-2] in END else w
    if base[-2:] in END and len(base)>=4:
        st=base[:-2]
        for e in END[base[-2:]]: forms.add(st+e)
    if w[-1] in 'aeiouéáó': forms.add(w+'s')
    elif w[-1]=='z': forms.add(w[:-1]+'ces')
    elif w[-1] in 'lnrdjy': forms.add(w+'es')
    elif w[-1]=='s' and w[-2] not in 'aeiou': pass
out={}
for L,C in ((5,C5),(6,C6)):
    ws={norm(w) for w in C.split()}
    ans=sorted(w for w in ws if len(w)==L and ((w in lem) or w in EXTRA) and w not in DROP)
    guess=sorted(({w for w in lem|forms|set(IRR)|{norm(x) for x in C.split()} if len(w)==L and set(w)<=AL}) - set(ans))
    out[L]=(ans,guess)
    print(L,len(ans),len(guess))
js='// Generado desde wspanish (/usr/share/dict/spanish), normalizado: sin tildes, con ñ.\n'
js+='// a5/a6: posibles soluciones (palabras comunes). g5/g6: resto de intentos válidos.\n'
js+='(function (root) {\n  root.LG.WORDS = {\n'
for L,(a,g) in out.items():
    js+=f"    a{L}: '{''.join(a)}',\n    g{L}: '{''.join(g)}',\n"
js+='  };\n})(typeof window !== \'undefined\' ? window : globalThis);\n'
open(os.path.join(HERE,'..','js','words.js'),'w',encoding='utf8').write(js)
print(len(js.encode()))

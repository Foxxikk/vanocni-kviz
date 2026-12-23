'''Zpomalí Emu a vloží pauzy mezi věty a možnosti: python3 scripts/hlas/pauzy.py seznam.json
Původní nahrávky si uloží do ema_src v aktuální složce, takže jde spustit opakovaně. Potřebuje ffmpeg a faster-whisper.'''
import json,os,re,subprocess,unicodedata,difflib,sys,shutil
import numpy as np
from faster_whisper import WhisperModel
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')+'/'; D=R+'public/hlas/ema/'; SRC='ema_src/'; SR=44100
src=open(R+'scripts/hlas/nahraj.py').read().replace('\nmain()\n','\n'); ns={'__file__':R+'scripts/hlas/nahraj.py'}; exec(src,ns); spoken=ns['spoken']
L=json.load(open(sys.argv[1]))
def load(f,af=None,sr=SR):
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,*(['-af',af] if af else []),'-f','f32le','-ac','1','-ar',str(sr),'-'],capture_output=True).stdout,np.float32)
n=lambda t:re.sub(r'[^a-z0-9]','',''.join(c for c in unicodedata.normalize('NFD',t.lower()) if not unicodedata.combining(c)))
M=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=2)
cps=[]
os.makedirs(SRC,exist_ok=True)
for x in L:
    if not os.path.exists(SRC+x['key']+'.mp3'): shutil.copy(D+x['key']+'.mp3',SRC)
    k=x['key']; t=spoken(x['text']); a=load(SRC+k+'.mp3'); rate=len(t)/(len(a)/SR)
    # cílové tempo řeči bez pauz
    tempo=min(1,max(.72,13.2/rate)) if len(t)>25 else .8
    a=load(SRC+k+'.mp3',f'rubberband=tempo={tempo:.3f}:formant=preserved:pitchq=quality')
    W=t.split(); cuts=[]
    for i,w in enumerate(W[:-1]):
        letter=lambda s:s in('Á,','Bé,','Cé,','Dé,')
        if letter(W[i+1]): cuts.append((i,.75 if W[i+1]=='Á,' else .55))
        elif letter(w): cuts.append((i,.12))
        elif re.search(r'[.?!]$',w) and not re.fullmatch(r'\d+\.',w): cuts.append((i,.6))
        elif w.endswith(','): cuts.append((i,.12))
    miss=[]; parts=[]; pos=0
    if cuts:
        b=load(SRC+k+'.mp3',f'rubberband=tempo={tempo:.3f}:formant=preserved',16000)
        seg,_=M.transcribe(b,language='cs',word_timestamps=True,beam_size=2,initial_prompt=t[:200]); H=[w for s in seg for w in s.words]
        A=[n(w) for w in W]; B=[n(w.word) for w in H]; A=[{'a':'a','be':'b','ce':'c','de':'d'}.get(q,q) if W[i] in('Á,','Bé,','Cé,','Dé,') else q for i,q in enumerate(A)]
        m={}
        for tag,i1,i2,j1,j2 in difflib.SequenceMatcher(None,A,B,autojunk=False).get_opcodes():
            if tag=='equal' or (tag=='replace' and i2-i1==j2-j1): m.update(zip(range(i1,i2),range(j1,j2)))
        env=np.convolve(a*a,np.ones(SR//50)/(SR//50),'same')
        for i,p in cuts:
            if i in m: lo=H[m[i]].end; hi=H[m[i+1]].start if i+1 in m else lo
            elif i+1 in m: lo=hi=H[m[i+1]].start
            else: miss.append(W[i]); continue
            lo,hi=min(lo,hi)-.12,max(lo,hi)+.12
            s,e=max(pos+1,int(lo*SR)),min(len(a)-1,int(hi*SR))
            if e<=s: miss.append(W[i]); continue
            c=s+int(np.argmin(env[s:e]))
            if env[c]>2e-3:
                s,e=max(pos+1,s-SR//8),min(len(a)-1,e+SR//8); c=s+int(np.argmin(env[s:e]))
            # do souvislé řeči se nestříhá
            if env[c]>2e-3: miss.append(W[i]+f'~{p}'); continue
            parts.append((a[pos:c],p)); pos=c
    parts.append((a[pos:],0)); f=SR//125; out=[]
    for q,p in parts:
        q=q.copy(); r=np.linspace(0,1,min(f,len(q))); q[:len(r)]*=r; q[len(q)-len(r):]*=r[::-1]; out+=[q,np.zeros(int(p*SR),np.float32)]
    w=np.concatenate(out); subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','96k',D+k+'.mp3'],input=w.astype(np.float32).tobytes(),check=True)
    if len(t)>40: cps.append(len(t)/(len(w)/SR))
    if miss: print(k,round(tempo,2),miss,'|',t[:70],flush=True)
print('HOTOVO znaku/s',np.mean(cps),max(cps),min(cps))

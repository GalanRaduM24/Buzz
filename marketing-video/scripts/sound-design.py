"""Original, deterministic sound effects. No third-party samples."""
import array, math, random, wave, json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sr=48000; seconds=75; rng=random.Random(304)
audio=array.array('f',[0])*(sr*seconds)
def add(t,dur,kind,amp=.25):
    start=int(t*sr); n=int(dur*sr); phase=0; last=0
    for j in range(n):
        u=j/n; now=j/sr
        if kind=='impact':
            hz=42+120*math.exp(-now*22); phase+=math.tau*hz/sr
            sample=math.sin(phase)*math.exp(-now*8)+rng.uniform(-1,1)*math.exp(-now*65)*.24
        elif kind=='whoosh':
            noise=rng.uniform(-1,1); last=.84*last+.16*noise
            sample=(noise-last)*math.sin(math.pi*u)**3*.7
        elif kind=='rise':
            hz=220+1800*u*u;phase+=math.tau*hz/sr
            sample=(math.sin(phase)*.2+rng.uniform(-1,1)*.4)*u*u*(1-u)**.2
        elif kind=='logo':
            sample=(math.sin(math.tau*130.81*now)+.5*math.sin(math.tau*261.63*now)+.2*math.sin(math.tau*392*now))*math.exp(-now*3.2)*min(1,now*90)
        else:
            sample=(math.sin(math.tau*(1300-900*u)*now)+rng.uniform(-1,1)*.1)*math.exp(-now*40)
        k=start+j
        if 0<=k<len(audio):audio[k]+=amp*sample
cuts=[7.3846,14.7692,22.1538,33.2308,48,59.0769,66.4615]
for t in cuts:
    add(max(0,t-.42),.50,'whoosh',.32);add(t,.75,'impact',.42)
for t in [1.846,3.692,5.538,24,25.846,35.077,38.769,42.462,50.769,53.538,61.846]:add(t,.13,'click',.13)
for t in [13.1,31.8,64.9]:add(t,1.6,'rise',.18)
add(14.7692,1.8,'logo',.25);add(70.1538,2.4,'logo',.4);add(70.1538,.8,'impact',.45)
pcm=array.array('h',(int(max(-.95,min(.95,v))*32767) for v in audio))
with wave.open(str(root/'project/public/sound-design.wav'),'wb') as w:w.setparams((1,2,sr,0,'NONE','not compressed'));w.writeframes(pcm.tobytes())
print('Original sound design written.')

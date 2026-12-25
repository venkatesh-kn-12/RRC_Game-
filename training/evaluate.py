import sys, json, csv, shutil
from pathlib import Path
import numpy as np
import onnxruntime as ort
import torch as th
from stable_baselines3 import PPO
from training.environment import ApexEnv,HELD,ROOT

def load(path):
    m=json.loads(path.with_suffix(".json").read_text())
    opt=ort.SessionOptions();opt.intra_op_num_threads=1
    ortnet=ort.InferenceSession(str(path.with_suffix(".onnx")),opt,providers=["CPUExecutionProvider"])
    def apply(x):
        z=np.clip((x-m["mean"])/m["std"],-5,5).astype("float32").reshape(1,-1)
        return ortnet.run(None,{"obs":z})[0][0]
    return apply,m

def lap(e,fn,seed):
    # All methods face the same starting offset and yaw on a given seed.
    r=np.random.default_rng(seed)
    x,_=e.reset(seed=seed,options={"offset":float(r.uniform(-2,2)),"yaw":float(r.uniform(-.02,.02))} if seed else {})
    reward=0
    while True:
        x,s,d,t,info=e.step(fn(x).clip(-1,1)) if fn else e._send(pilot=True)
        reward+=s
        if d or t: return [info["time"],info["off"],info["contact"],round(reward,3)]

def parity():
    out=ROOT/"artifacts/multi"
    fn,m=load(ROOT/"public/models/multi")
    if (out/"checkpoint.zip").exists():
        net=PPO.load(out/"checkpoint.zip",device="cpu")
        def actor(z):return net.policy.action_net(net.policy.mlp_extractor.forward_actor(z))
    else:
        import onnx
        p=ROOT/"public/models/multi"
        fn,m=load(p)
        weights=[th.from_numpy(onnx.numpy_helper.to_array(w).copy()) for w in onnx.load(p.with_suffix(".onnx")).graph.initializer]
        def actor(z):
            for i in range(0,len(weights),2):
                z=z@weights[i]+weights[i+1]
                if i+2<len(weights):z=z.tanh()
            return z
    rng=np.random.default_rng(744)
    x=rng.uniform(-1,1,(1000,len(m["mean"]))).astype("float32")
    z=np.clip((x-m["mean"])/m["std"],-5,5).astype("float32")
    with th.no_grad():
        y=actor(th.from_numpy(z)).numpy()
    error=float(abs(y-np.stack([fn(a) for a in x])).max())
    assert error<1e-5,error
    with ApexEnv([9]) as e:
        time=lap(e,fn,0)[0]
        assert time>0,time
    print("Torch vs ORT",error,"Short Oval",time,flush=True)
    (ROOT/"artifacts/parity.json").write_text(json.dumps(dict(x=x.tolist(),y=y.tolist(),time=time,error=error)))

def evaluate():
    dest=ROOT/"docs/measurements";dest.mkdir(parents=True,exist_ok=True)
    models=ROOT/"public/models";models.mkdir(exist_ok=True)
    curves=[]
    for name in ["single","multi","scratch"]:
        path=ROOT/"artifacts"/name
        if name!="scratch":
            for ext in (".json",".onnx"):shutil.copy(path/("driver"+ext),models/(name+ext))
        points=list(csv.DictReader((path/"curve.csv").open()))
        for phase in ("bc","ppo"):
            xy=[(int(p["step"]),float(p["score"])) for p in points if p["phase"]==phase]
            if xy:curves.append((name+" "+phase,xy))
    svg=['<svg xmlns="http://www.w3.org/2000/svg" width="780" height="560" style="background:#101622;font:13px sans-serif;fill:white">']
    for i,(label,xy) in enumerate(curves):
        y=100+108*i;v=[b for _,b in xy];lo=min(v);hi=max(v)
        pts=" ".join(f"{190+510*x/xy[-1][0]:.1f},{y-72*(b-lo)/(hi-lo or 1):.1f}" for x,b in xy)
        svg.append(f'<text x="18" y="{y-40}">{label}</text><text x="18" y="{y-16}">{xy[-1][0]} steps</text><text x="115" y="{y-67}">{hi:.4f}</text><text x="115" y="{y}">{lo:.4f}</text><polyline points="{pts}" fill="none" stroke="#61dbc0" stroke-width="2"/>')
    (dest/"learning.svg").write_text("".join(svg)+"</svg>")
    methods={"Pilot":None,"BC":"multi/clone","PPO":"scratch/driver","BC+PPO":"multi/driver","Single BC+PPO":"single/driver"}
    table=[]
    with (dest/"evaluation.csv").open("w",newline="") as f:
        w=csv.writer(f);w.writerow(["method","track","seed","seconds","excursions","contact","return"])
        for method,path in methods.items():
            fn=load(ROOT/"artifacts"/path)[0] if path else None
            for track in HELD:
                rows=[]
                with ApexEnv([track]) as e:
                    for seed in range(1,6):
                        row=lap(e,fn,seed);rows.append(row);w.writerow([method,track,seed,*row]);f.flush()
                good=[r[0] for r in rows if r[0]]
                summary=[method,track,len(good)/5,round(float(np.mean(good)),3) if good else None,*np.array(rows)[:,1:].sum(axis=0)[:2].astype(int).tolist(), round(float(np.mean([r[-1] for r in rows])),2)]
                print(summary,flush=True);table.append(summary)
    (models/"scores.json").write_text(json.dumps(table))

if __name__=="__main__":
    th.set_num_threads(1)
    if "parity" in sys.argv:parity()
    else:evaluate()

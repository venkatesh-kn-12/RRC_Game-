"""Independent CPU policies. Checkpoints are local trusted files, never uploads."""
import json, time, hashlib, argparse, subprocess, csv
from pathlib import Path
import numpy as np
import torch as th
import onnx
from onnx import helper as h, numpy_helper
from stable_baselines3 import PPO
from stable_baselines3.common.vec_env import DummyVecEnv, SubprocVecEnv, VecNormalize
from stable_baselines3.common.callbacks import BaseCallback
from training.environment import ROOT, ApexEnv, MIX, HELD
DEFAULT=json.loads((ROOT/"training/ppo.json").read_text())
th.set_num_threads(1)

def columns(rays):
    return ["speed/90","heading/0.6","offset/half-width","yaw/3","lateral/15","grip","prevSteer","prevPedal","bearing/0.6","surface"]+[f"curvature{n}x25" for n in (0,10,25,50,100,160)]+[f"ray{i}/100" for i in range(rays)]

def export(model,env,config,path,label):
    actor=[*model.policy.mlp_extractor.policy_net,model.policy.action_net]
    nodes=[]; weights=[]
    source="obs"
    for i,layer in enumerate(actor):
        name="action" if i==len(actor)-1 else "v"+str(i)
        if isinstance(layer,th.nn.Linear):
            w,b="w"+str(i),"b"+str(i)
            weights.extend([numpy_helper.from_array(layer.weight.detach().cpu().numpy().T.copy(),w),
                            numpy_helper.from_array(layer.bias.detach().cpu().numpy(),b)])
            nodes.append(h.make_node("Gemm",[source,w,b],[name]))
        else:
            nodes.append(h.make_node("Tanh",[source],[name]))
        source=name
    order=columns(config["rays"])
    io=lambda n,d:h.make_tensor_value_info(n,onnx.TensorProto.FLOAT,[1,d])
    graph=h.make_graph(nodes,"ApexLab",[io("obs",len(order))],[io("action",2)],weights)
    data=h.make_model(graph,opset_imports=[h.make_opsetid("",17)],ir_version=8)
    onnx.checker.check_model(data)
    blob=data.SerializeToString()
    meta=dict(version="apex-observation-2",physics="apexlab-0.1",frequency=15,opset=17,
              license="MIT",kind=label,order=order,action=["steer","signedPedal"],rays=config["rays"],
              mean=env.obs_rms.mean.tolist(),std=np.sqrt(env.obs_rms.var+env.epsilon).tolist(),
              clip=env.clip_obs,hidden=config["hidden"],steps=model.num_timesteps,
              hash=hashlib.sha256(json.dumps(config,sort_keys=True).encode()).hexdigest(),
              sha256=hashlib.sha256(blob).hexdigest(),config=config)
    path.with_suffix(".onnx").write_bytes(blob)
    path.with_suffix(".json").write_text(json.dumps(meta,indent=2))

def samples(cfg,tracks,out,recording):
    if recording:
        data=json.loads(Path(recording).read_text())
    else:
        sample_file=out/"data.json"
        subprocess.run(["node","--import","tsx","training/demos.ts",str(sample_file),
            ",".join(map(str,tracks)),str(cfg["bc_count"]),str(cfg["rays"]),str(cfg["seed"])],check=True)
        data=json.loads(sample_file.read_text())
    assert data["order"]==columns(cfg["rays"]), "Recording observation mismatch"
    a=np.array(data["examples"],np.float32)
    if len(a)<30 or a.shape[1]!=len(data["order"])+2 or not np.isfinite(a).all() or abs(a).max()>1:
        raise ValueError("Invalid or short demonstration")
    straight=np.where(abs(a[:,-2])<.08)[0]
    turn=np.where(abs(a[:,-2])>=.08)[0]
    if len(straight) and len(turn):
        a=a[np.concatenate([np.random.choice(j,len(a)//2) for j in (straight,turn)])]
    mirror=a.copy()
    mirror[:,[1,2,3,4,6,8,10,11,12,13,14,15,-2]]*=-1
    mirror[:,16:-2]=a[:,16:-2][:,::-1]
    a=np.concatenate([a,mirror])
    return a[:,:-2],a[:,-2:]

def fit(cfg,out,recording=None,resume=None,notify=print):
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    seed=cfg["seed"]; th.manual_seed(seed);np.random.seed(seed)
    tracks=MIX if cfg["track"]=="mixed" else (int(cfg["track"]),)
    if set(tracks)&set(HELD) or not set(tracks)<=set(range(-1,38)): raise ValueError("Training track must not be held out")
    if not (1<=cfg["workers"]<=8 and 3<=cfg["rays"]<=15 and cfg["rays"]%2 and 1<=len(cfg["hidden"])<=3 and all(4<=n<=128 for n in cfg["hidden"])): raise ValueError("Unsupported network or worker configuration")
    limit=time.monotonic()+cfg["budget"]
    def make():
        return ApexEnv(tracks,rays=cfg["rays"],randomize=True,beat=cfg["beat"],params=cfg.get("params"),
                       max_steps=256,curriculum=cfg["steps"]//(4*cfg["workers"]) if len(tracks)>1 else 0)
    workers=cfg["workers"]
    base=SubprocVecEnv([make]*workers,start_method="spawn") if workers>1 else DummyVecEnv([make])
    env=VecNormalize(base,norm_reward=False,clip_obs=5.)
    method=cfg["method"]
    label={"ppo":"PPO","bc":"BC","hybrid":"BC+PPO"}[method]
    log=(out/"curve.csv").open("w",newline="")
    writer=csv.writer(log);writer.writerow(["phase","step","score"])
    def report(phase,step,value):
        writer.writerow([phase,step,value]);log.flush()
        notify(dict(phase=phase,step=int(step),value=float(value)))
    def stop():
        return time.monotonic()>limit or (out/"cancel").exists()
    def save():
        net.save(out/"checkpoint.zip");env.save(str(out/"normalizer.pkl"))
        export(net,env,cfg,out/"driver",label)
    try:
        if resume:
            env=VecNormalize.load(str(Path(resume)/"normalizer.pkl"),base)
            net=PPO.load(Path(resume)/"checkpoint.zip",env=env,device="cpu")
            if net.observation_space.shape!=(cfg["rays"]+16,): raise ValueError("Resume observation mismatch")
        else:
            net=PPO("MlpPolicy",env,policy_kwargs=dict(net_arch=dict(pi=cfg["hidden"],vf=cfg["hidden"]),activation_fn=th.nn.Tanh,log_std_init=-2.7),
                    n_steps=cfg["rollout"],batch_size=cfg["batch"],n_epochs=cfg["epochs"],learning_rate=cfg["rate"],seed=seed,device="cpu")
            if method!="ppo":
                x,y=samples(cfg,tracks,out,recording)
                env.obs_rms.update(x)
                env.obs_rms.var=np.maximum(env.obs_rms.var,.035**2)
                env.training=False
                xt=th.tensor(env.normalize_obs(x));yt=th.tensor(y.copy())
                opt=th.optim.Adam(net.policy.parameters(),lr=.002)
                for epoch in range(cfg["bc_epochs"]):
                    s=0
                    for b in th.randperm(len(x)).split(256):
                        z=xt[b]+th.randn_like(xt[b])*.005
                        pred=net.policy.action_net(net.policy.mlp_extractor.forward_actor(z))
                        loss=((pred-yt[b]).square()*th.tensor([3.,1.])).mean()
                        opt.zero_grad();loss.backward();opt.step()
                        s+=loss.item()*len(b)
                    report("bc",epoch+1,-s/len(x))
                    if stop(): break
                export(net,env,cfg,out/"clone","BC")
        class Log(BaseCallback):
            def _on_step(self):
                return not stop()
            def _on_rollout_end(self):
                report("ppo",self.num_timesteps,self.model.rollout_buffer.rewards.mean())
                if self.num_timesteps%(cfg["rollout"]*workers*10)==0: save()
        if method!="bc" and not stop():
            net.learn(cfg["steps"],callback=Log(),reset_num_timesteps=not bool(resume))
        save()
        report("stopped" if stop() else "done",net.num_timesteps,0)
    finally:
        log.close();env.close()

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--config",type=Path)
    p.add_argument("--out",default="artifacts/ppo")
    p.add_argument("--resume")
    p.add_argument("--recording")
    p.add_argument("--hidden",nargs="+",type=int)
    for k,v in DEFAULT.items():
        if k!="hidden":p.add_argument("--"+k.replace("_","-"),dest=k,type=type(v))
    args=vars(p.parse_args())
    out=args.pop("out");recording=args.pop("recording");resume=args.pop("resume");path=args.pop("config")
    cfg={**DEFAULT,**(json.loads(path.read_text()) if path else {}),**{k:v for k,v in args.items() if v is not None}}
    fit(cfg,out,recording,resume,lambda d:print(json.dumps(d),flush=True))

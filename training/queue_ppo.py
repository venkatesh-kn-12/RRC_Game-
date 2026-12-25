"""Bounded local jobs. Only a server-generated id can reference a checkpoint."""
import base64,json,subprocess,sys,tempfile,threading,shutil
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
SCRATCH=tempfile.TemporaryDirectory(prefix="apex-")
def directory(key):return Path(SCRATCH.name)/key

def prepare(data,jobs,key):
    if data.get("type")!="neural":return data
    if data.get("resume"):
        prior=data["resume"]
        if prior not in jobs or jobs[prior]["state"] not in ("done","cancelled") or not (directory(prior)/"checkpoint.zip").exists():
            raise ValueError("Checkpoint unavailable")
        cfg=json.loads((directory(prior)/"config.json").read_text())
        cfg["method"]="ppo" if cfg["method"]=="ppo" else "hybrid"
    else:
        cfg=json.loads((ROOT/"training/ppo.json").read_text())
        track=data.get("track","mixed")
        if track!="mixed" and (type(track)!=int or track not in range(38) or track in (0,9,23)):raise ValueError()
        cfg.update(track=track,bc_epochs=12,bc_count=3200,budget=145)
        for k,allowed in (("rays",range(3,16,2)),("method",("hybrid","ppo","bc")),("workers",(1,2))):
            v=data.get(k,cfg[k])
            if v not in allowed or type(v)!=type(cfg[k]):raise ValueError()
            cfg[k]=v
        cfg["beat"]=float(data.get("beat",0))
        if not 0<=cfg["beat"]<=600:raise ValueError()
        cfg["params"]={}
        for k in ("progress","edge","smooth","crash","speed"):
            v=data.get("params",{}).get(k)
            if v is not None:
                if type(v) not in (float,int) or not 0<=v<=30:raise ValueError()
                cfg["params"][k]=v
    steps=data.get("steps",256)
    if type(steps)!=int or steps not in (256,512,2048,8192):raise ValueError()
    cfg["steps"]=steps
    return dict(type="neural",config=cfg,resume=data.get("resume"),recording=data.get("recording"))

def run(key,job,params):
    folder=directory(key);folder.mkdir()
    cfg=params["config"]
    (folder/"config.json").write_text(json.dumps(cfg))
    cmd=[sys.executable,"-m","training.ppo","--out",str(folder),"--config",str(folder/"config.json")]
    if params["resume"]:cmd+=["--resume",str(directory(params["resume"]))]
    if params["recording"]:
        (folder/"samples.json").write_text(json.dumps(params["recording"]))
        cmd+=["--recording",str(folder/"samples.json")]
    job["state"]="running"
    job["curve"]=[]
    with subprocess.Popen(cmd,cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True) as proc:
        deadline=threading.Timer(180,proc.kill);deadline.start()
        try:
            for line in proc.stdout:
                if job["state"]=="cancelled":(folder/"cancel").touch()
                try: point=json.loads(line)
                except ValueError:continue
                if isinstance(point,dict) and "phase" in point:
                    job["latest"]=point
                    if point["phase"] in ("bc","ppo"):job["curve"].append(point)
            code=proc.wait()
            if code==0:
                meta=json.loads((folder/"driver.json").read_text())
                job["network"]={"meta":meta,"data":base64.b64encode((folder/"driver.onnx").read_bytes()).decode()}
            if job["state"]!="cancelled":job["state"]="done" if code==0 else "failed"
        finally:deadline.cancel()

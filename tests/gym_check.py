import sys
from pathlib import Path
import json,time,subprocess,urllib.request
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import numpy as np
import onnxruntime as ort
from gymnasium.utils.env_checker import check_env
from training.environment import ApexEnv
with ApexEnv() as env:
    check_env(env,skip_render_check=True)
    env.reset(seed=5)
    for i in range(50):
        obs,r,done,timeout,info=env.step([0,1])
    assert info['distance']>30
m=json.loads(Path('artifacts/test.json').read_text())
out=ort.InferenceSession("artifacts/test.onnx",providers=["CPUExecutionProvider"]).run(None,{"obs":np.array([m["x"]],dtype=np.float32)})
np.testing.assert_allclose(out[0][0],m["y"],atol=1e-6)
print("Gymnasium and ONNX parity passed")
p=subprocess.Popen([sys.executable,"training/service.py"])
try:
    def request(path,data=None):
        return json.load(urllib.request.urlopen("http://127.0.0.1:8787/"+path,None if data is None else json.dumps(data).encode(),timeout=5))
    time.sleep(1)
    key=request("jobs",{"count":2})["id"]
    for _ in range(150):
        a=request("jobs/"+key)
        if a["state"] in ("done","failed"):
            break
        time.sleep(.2)
    assert a["state"]=="done" and a["latest"]["model"]["updates"]==2
    key=request("jobs",{"count":100,"model":a["latest"]["model"]})["id"]
    assert request("cancel/"+key,{})["state"]=="cancelled"
    time.sleep(2)
    print("Local queue, checkpoint and cancellation passed")
finally:
    p.terminate()
    p.wait()

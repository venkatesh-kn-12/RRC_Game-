"""Loopback-only, single-user Python queue. No user code is executed."""
import collections
import os
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import queue
import secrets
import subprocess
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
jobs = collections.OrderedDict()
work = queue.Queue(3)
lock = threading.Lock()

def worker():
    while True:
        key,job,params = work.get()
        if job["state"] == "cancelled":
            continue
        with subprocess.Popen(["node","--import","tsx","training/job.ts"],cwd=ROOT,
                stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True) as proc:
            job["state"]="running"
            deadline=threading.Timer(180,proc.kill)
            deadline.start()
            try:
                proc.stdin.write(json.dumps(params))
                proc.stdin.close()
                for line in proc.stdout:
                    if job["state"]=="cancelled":
                        proc.terminate()
                        break
                    job["latest"]=json.loads(line)
                if job["state"]!="cancelled":
                    job["state"]="done" if proc.wait()==0 else "failed"
            except Exception:
                job["state"]="failed"
                proc.kill()
            finally:
                deadline.cancel()

class Handler(BaseHTTPRequestHandler):
    def reply(self,status,obj):
        data=json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.headers.get("Origin") or self.headers.get("Host") not in ("127.0.0.1:8787","localhost:8787"):
            return self.reply(403,{})
        job=jobs.get(self.path.removeprefix("/jobs/"))
        return self.reply(200 if job else 404,job or {})

    def do_POST(self):
        if self.headers.get("Origin") or self.headers.get("Host") not in ("127.0.0.1:8787","localhost:8787"):
            return self.reply(403,{})
        with lock:
            if self.path.startswith("/cancel/"):
                job=jobs.get(self.path[8:])
                if job and job["state"] in ("queued","running"):
                    job["state"]="cancelled"
                return self.reply(200 if job else 404,job or {})
            if self.path!="/jobs":
                return self.reply(404,{})
            try:
                n=int(self.headers.get("Content-Length","0"))
                if n<1 or n>64000:
                    raise ValueError()
                data=json.loads(self.rfile.read(n))
                if type(data.get("count"))!=int or not 1<=data["count"]<=200:
                    raise ValueError()
            except Exception:
                return self.reply(400,{"error":"Expected count from 1 to 200"})
            if work.full():
                return self.reply(429,{"error":"Queue full"})
            key=secrets.token_hex(10)
            jobs[key]={"state":"queued"}
            for k in list(jobs):
                if len(jobs)>20 and jobs[k]["state"] in ("done","cancelled","failed"):
                    del jobs[k]
            work.put((key,jobs[key],data))
            self.reply(202,{"id":key})

if __name__=="__main__":
    threading.Thread(target=worker,daemon=True).start()
    ThreadingHTTPServer(("0.0.0.0" if os.getenv("APEX_CONTAINER")=="1" else "127.0.0.1",8787),Handler).serve_forever()

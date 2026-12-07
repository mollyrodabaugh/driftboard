import os,sys,json,hashlib
root=sys.argv[1];ver=sys.argv[2];minshell=sys.argv[3] if len(sys.argv)>3 else None
files={}
for d,_,fs in os.walk(root):
    for f in fs:
        p=os.path.join(d,f);rel=os.path.relpath(p,root).replace(os.sep,'/')
        if rel in('manifest.json',):continue
        files[rel]=hashlib.sha256(open(p,'rb').read()).hexdigest()
m={"version":ver,"files":dict(sorted(files.items()))}
if minshell:m["minShell"]=minshell
json.dump(m,open(os.path.join(root,'manifest.json'),'w'),indent=1)
print(len(files),'files')

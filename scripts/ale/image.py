"""Build a Docker load archive from a Debian bookworm arm64 root and ALE binaries.
Usage: python image.py ROOT BIN OUTPUT.tar
"""
from pathlib import Path
from hashlib import sha256
import io, json, sys, tarfile
root, binary, out = map(Path,sys.argv[1:])
tag='biloba-ale:1.0-b59dfaf-dated1-arm64'
def encode(data):
    return json.dumps(data,sort_keys=True,separators=(',',':')).encode()
def add(tar,path,content=None,mode=0o755):
    entry=tarfile.TarInfo(path)
    entry.mode=mode
    if content is None:
        entry.type=tarfile.DIRTYPE
    else:
        entry.size=len(content)
    tar.addfile(entry, None if content is None else io.BytesIO(content))
buf=io.BytesIO()
with tarfile.open(fileobj=buf,mode="w") as t:
    for folder in ("bin","lib","work","tmp","etc","dev","proc","sys"):
        add(t,folder,mode=0o1777 if folder=="tmp" else 0o755)
    for app in ("ALEobserve","ALEml","ALEml_undated"):
        add(t,"bin/"+app,(binary/app).read_bytes())
    for prefix,libs in (("lib",["ld-linux-aarch64.so.1","libc.so.6","libm.so.6","libgcc_s.so.1"]),
                       ("usr/lib",["libstdc++.so.6","libbpp-core.so.4","libbpp-seq.so.12","libbpp-phyl.so.12"])):
        for name in libs:
            add(t,"lib/"+name,(root/prefix/"aarch64-linux-gnu"/name).read_bytes())
layer=buf.getvalue()
def desc(kind,content):
    return dict(mediaType="application/vnd.oci.image."+kind,digest="sha256:"+sha256(content).hexdigest(),size=len(content))
def name(ref):
    return "blobs/sha256/"+ref['digest'].split(':')[1]
ld=desc('layer.v1.tar',layer)
config=encode(dict(architecture="arm64",os="linux",config=dict(Env=["PATH=/bin","LD_LIBRARY_PATH=/lib"],WorkingDir="/work",Cmd=["ALEml"]),rootfs=dict(type="layers",diff_ids=[ld["digest"]]),history=[dict(created_by="Biloba ALE b59dfaf Dated 1")]))
cd=desc('config.v1+json',config)
manifest=encode(dict(schemaVersion=2,mediaType="application/vnd.oci.image.manifest.v1+json",config=cd,layers=[ld]))
md=desc('manifest.v1+json',manifest)
md["annotations"]={"org.opencontainers.image.ref.name":tag,"io.containerd.image.name":"docker.io/library/"+tag}
md["platform"]=dict(os="linux",architecture="arm64")
with tarfile.open(out,mode="w") as t:
    for path,data in (('oci-layout',encode({"imageLayoutVersion":"1.0.0"})),('index.json',encode(dict(schemaVersion=2,manifests=[md]))),
                      ('manifest.json',encode([dict(Config=name(cd),RepoTags=[tag],Layers=[name(ld)])])),
                      (name(md),manifest),(name(cd),config),(name(ld),layer)):
        add(t,path,data,0o644)
print(cd['digest'])

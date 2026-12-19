"""Build one locally signed Android QA package. No Gradle or third-party libraries."""
import hashlib
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys
import tempfile
import zipfile

here = Path(__file__).resolve().parent
out = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else here.parent.parent / "NFC-Writer.apk"
if here in out.parents or out.suffix.lower() != '.apk' or out.exists():
    sys.exit("Choose a new .apk output path outside android/.")
out.parent.mkdir(parents=True,exist_ok=True)
jdk = Path(os.environ["JAVA_HOME"])/"bin"
sdk = Path(os.environ["ANDROID_HOME"])
tools = sdk/"build-tools"/"35.0.0"
jar = sdk/"platforms"/"android-35"/"android.jar"
extension = ".exe" if os.name=="nt" else ""
java = jdk/("java"+extension)
javac = jdk/("javac"+extension)
keytool = jdk/("keytool"+extension)
aapt = tools/("aapt2"+extension)
signer = tools/"lib"/"apksigner.jar"

def command(*args,**options):
    subprocess.run([str(a) for a in args],check=True,**options)

with tempfile.TemporaryDirectory(dir=out.parent,prefix="capsule-work-") as root:
    tmp = Path(root)
    res, dex, classes = tmp/"res",tmp/"dex",tmp/"classes"
    (res/"drawable").mkdir(parents=True)
    classes.mkdir()
    dex.mkdir()
    shutil.copyfile(here.parent/"public/img/project-33.webp",res/"drawable/capsule.webp")
    command(aapt, "compile", "--dir", res, "-o", tmp/"res.zip")
    command(aapt,"link","-I",jar,"--manifest",here/"AndroidManifest.xml","-o",tmp/"raw.apk",tmp/"res.zip")
    command(javac,"--release","8","-encoding","UTF-8","-classpath",jar,"-d",classes,here/"Capsule.java",here/"WriterActivity.java")
    command(java,"-Xmx512m","-cp",tools/"lib/d8.jar","com.android.tools.r8.D8","--min-api","26","--lib",jar,
            "--output",dex,*classes.rglob("*.class"))
    with zipfile.ZipFile(tmp/"raw.apk","a") as archive:
        archive.write(dex/"classes.dex","classes.dex",compress_type=zipfile.ZIP_STORED)
    command(tools/("zipalign"+extension),"-p","4",tmp/"raw.apk",tmp/"aligned.apk")
    env = dict(os.environ,T06_ONE_USE_STORE=secrets.token_urlsafe(30))
    store = tmp/"qa.p12"
    command(keytool,"-genkeypair","-alias","capsule","-keyalg","RSA","-keysize","3072",
            "-validity","3650","-dname","CN=JiangAnTong Offline QA","-storetype","PKCS12",
            "-keystore",store,"-storepass:env","T06_ONE_USE_STORE","-noprompt",env=env)
    command(java,"-jar",signer,"sign","--ks",store,"--ks-pass","env:T06_ONE_USE_STORE",
            "--v4-signing-enabled","false","--out",tmp/"signed.apk",tmp/"aligned.apk",env=env)
    command(java,"-jar",signer,"verify","--verbose",tmp/"signed.apk")
    command(aapt,"dump","permissions",tmp/"signed.apk")
    if (here/"CapsuleTest.java").exists():
        command(javac,"--release","8","-encoding","UTF-8","-classpath",classes,"-d",classes,here/"CapsuleTest.java")
        command(java,"-cp",classes,"cn.jiangantong.capsulewriter.CapsuleTest")
    with out.open("xb") as dest:
        dest.write((tmp/"signed.apk").read_bytes())
print(out, out.stat().st_size, hashlib.sha256(out.read_bytes()).hexdigest())

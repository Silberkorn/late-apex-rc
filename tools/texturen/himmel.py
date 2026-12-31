"""Macht aus dem 2K-Himmel (sky.hdr, polyhaven.com, CC0) ein Hintergrundbild und das Umgebungslicht.
Aufruf: himmel.py <Ordner mit sky.hdr> <Zielordner>; braucht ffmpeg und numpy."""
import sys,subprocess,numpy as np
src,dst=sys.argv[1:3]
raw=subprocess.run(['ffmpeg','-loglevel','error','-i',src+'/sky.hdr','-f','rawvideo','-pix_fmt','gbrpf32le','-'],capture_output=True).stdout
a=np.frombuffer(raw,np.float32).reshape(3,1024,2048)[[2,0,1]].transpose(1,2,0).copy()
l=a@np.array([.2126,.7152,.0722])
def png(img,out,w,h,q):
    p=subprocess.run(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{img.shape[1]}x{img.shape[0]}','-i','-','-vf',f'scale={w}:{h}:flags=lanczos','-c:v','mjpeg','-q:v',str(q),out],input=img.tobytes()); p.check_returncode()
e=1.0/np.percentile(l[:500],88)
x=a*e*0.86
# Khronos-Neutral-artige Schulter, Rest linear
m=x.max(2,keepdims=True); s=np.where(m>.76,1-(.24**2)/(m+.24-.76),m); x=x/np.maximum(m,1e-6)*s
srgb=np.where(x<=.0031308,12.92*x,1.055*np.clip(x,0,1)**(1/2.4)-.055)
rng=np.random.default_rng(1); img=np.clip(srgb*255+rng.random(srgb.shape)-.5,0,255).round().astype(np.uint8)
png(img,dst+'/sky.jpg',2048,1024,2)
# Umgebungslicht: Sonne herausnehmen, die kommt als eigenes Licht
env=np.minimum(a*e,4.0).reshape(256,4,512,4,3).mean((1,3)).astype(np.float32)
env[128:]=[.20,.22,.16]  # Untere Hälfte: Boden statt Spiegelhimmel
mx=env.max(2); ex=np.where(mx>1e-9,np.floor(np.log2(np.maximum(mx,1e-9)))+1,0); sc=256/2.0**ex
rgbe=np.dstack([np.clip(env*sc[...,None],0,255),ex+128]).astype(np.uint8)
with open(dst+'/sky-light.hdr','wb') as f: f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 256 +X 512\n'); f.write(rgbe.tobytes())
print('Belichtung',e,'mittleres Umgebungslicht',env[:128].mean((0,1)), 'Horizont', (img[500:510].mean((0,1))).round())

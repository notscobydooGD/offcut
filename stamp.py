# Tag every script and style with a fingerprint of all files, so browsers never mix old and new ones.
import re,hashlib,glob,sys
d=sys.argv[1]; fs=sorted(glob.glob(d+'/js/*.js'))+[d+'/style.css']; v=hashlib.sha1(b''.join(open(f,'rb').read() for f in fs)).hexdigest()[:8]
p=d+'/index.html'; s=open(p).read(); s=re.sub(r'((?:src|href)=")((?:js/[\w-]+\.js|vendor/[\w-]+\.js|style\.css))(?:\?v=\w+)?"',lambda m:f'{m[1]}{m[2]}?v={v}"',s); open(p,'w').write(s); print(v,s.count('?v='))

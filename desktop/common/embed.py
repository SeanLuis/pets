# turns files into C arrays so the app is a single executable
import os,sys
version=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../VERSION'),'rb').read().strip()
d=sys.argv[1]
o=open(d,'w')
for n,f in [('engine',sys.argv[2]),('bridge',sys.argv[3]),('font600',sys.argv[4]),('font800',sys.argv[5])]:
    b=open(f,'rb').read().replace(b'--VERSION--',version); o.write(f'const unsigned int {n}_len={len(b)};\nconst unsigned char {n}_data[]={{'+','.join(map(str,b))+',0};\n')

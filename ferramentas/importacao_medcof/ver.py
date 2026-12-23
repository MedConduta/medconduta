import sys
t=open(sys.argv[1],encoding='utf8').read()
n=int(sys.argv[2]) if len(sys.argv)>2 else 400
for x in t.split('\n## ')[1:]:
    h=x.split('\n')[0]; b=x[len(h):]; i=b.find('\nA)')
    if i<0: i=len(b)
    st=b[:i].strip()
    if len(st)>n: st='…'+st[-n:]
    opts='\n'.join(o[:230] for o in b[i:].strip().split('\n'))
    print('##',h.split('|',1)[1],'\n'+st+'\n'+opts+'\n')

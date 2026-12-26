"""Calcula os ângulos das poses dos pacientes do Hospital Universitário (cinemática inversa).

Para cada pose em poses_alvos.json (onde cada mão deve ficar, em metros, no espaço do
avatar sentado ou em pé), procura os ângulos de corpo, ombros e cotovelos que levam as
palmas até lá, sem deixar o cotovelo atravessar o tronco, abrir demais ou ir para trás.

Uso:  python poses_ik.py poses_alvos.json saida.json
Depois copie as poses que interessam para posturas_angulos.json, que é o que o montar.py lê.
"""
import numpy as np, json, sys
from scipy.optimize import minimize
def R(e):
    x,y,z=e
    cx,sx,cy,sy,cz,sz=np.cos(x),np.sin(x),np.cos(y),np.sin(y),np.cos(z),np.sin(z)
    Rx=np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]);Ry=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]);Rz=np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
    return Rx@Ry@Rz
CORPO=np.array([0,.935,0]);BE=np.array([-.188,.46,.02]);COTE=np.array([-.038,-.251,-.002]);K=1.25
def fk(corpo,sh,el):
    Rc=R(corpo);ps=CORPO+Rc@BE;Rs=Rc@R(sh);pe=ps+Rs@COTE;Re=Rs@R(el);ph=pe+Re@np.array([0.0,-0.36,0.035])
    return ps,pe,ph
def solve(target,corpo=(0,0,0),elbow_hint=None,x0=None,back=False,elev=.08):
    target=np.array(target,float)
    def f(v):
        sh=v[:3];el=[v[3],0,v[4]]
        ps,pe,ph=fk(corpo,sh,el)
        c=1e3*np.sum((ph-target)**2)
        c+=.02*np.sum(np.array(sh)**2)+.05*sh[1]**2+.02*v[4]**2
        c+=200*max(0,pe[0]+.17)**2
        c+=60*max(0,ps[0]-.05-pe[0])**2   # cotovelo fora do tronco (lado -x)
        c+=50*max(0,pe[2]-ps[2]-.3)**2
        c+=300*max(0,ps[2]-.03-pe[2])**2*(0 if back else 1)
        c+=300*max(0,pe[1]-(ps[1]-elev))**2
        if elbow_hint is not None:c+=100*np.sum((pe-np.array(elbow_hint))**2)
        return c
    best=None
    for s in ([0,0,0,-1,0],[-1,0,0,-1.5,0],[-.5,.5,-.3,-2,0],[-1.5,0,.3,-2,0],[.3,0,0,-1.5,0]) if x0 is None else [x0]:
        r=minimize(f,s,method='L-BFGS-B',bounds=[(-3,1),(-1.2,1.2),(-1.2,1.4),(-2.6,0),(-.4,.4)])
        if best is None or r.fun<best.fun:best=r
    v=best.x;ps,pe,ph=fk(corpo,v[:3],[v[3],0,v[4]])
    return [round(a,3) for a in v[:3]],[round(v[3],3),0,round(v[4],3)],float(np.linalg.norm(ph-target)),pe
def mir(t):return [-t[0],t[1],t[2]]
def pose(corpo,rt,lt,cab=(0,0,0),eh=(None,None),back=(False,False),elev=(.08,.08)):
    """rt: alvo da mão do lado -x (be/cote); lt: alvo da mão do lado +x (bd/cotd), no espaço do boneco em pé"""
    s1,e1,d1,_=solve(rt,corpo,eh[0],back=back[0],elev=elev[0])
    s2,e2,d2,_=solve(mir(lt),corpo,None if eh[1] is None else mir(eh[1]),back=back[1],elev=elev[1])
    return {"corpo":list(corpo),"cabeca":list(cab),"be":s1,"cote":e1,"bd":[s2[0],-s2[1],-s2[2]],"cotd":[e2[0],-e2[1],-e2[2]],"_err":[round(d1,3),round(d2,3)]}
if __name__=="__main__":
    alvos=json.load(open(sys.argv[1]))
    out={}
    for nome,a in alvos.items():
        out[nome]=pose(tuple(a.get("corpo",(0,0,0))),a["r"],a["l"],tuple(a.get("cab",(0,0,0))),(a.get("er"),a.get("el")),tuple(a.get("back",[False,False])),tuple(a.get("elev",[.08,.08])))
        print(nome,out[nome]["_err"],file=sys.stderr)
    json.dump(out,open(sys.argv[2],'w'))

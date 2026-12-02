import sys,re,urllib.request,datetime as dt
B='https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com'
def ls(prefix):
    out=[];tok=None
    while True:
        u=f'{B}/?list-type=2&prefix={prefix}&max-keys=1000'+(f'&continuation-token={urllib.parse.quote(tok)}' if tok else '')
        x=urllib.request.urlopen(u,timeout=60).read().decode()
        out+=re.findall(r'<Key>([^<]*)</Key><LastModified>([^<]*)</LastModified>.*?<Size>(\d+)</Size>',x)
        m=re.search(r'<NextContinuationToken>([^<]*)',x)
        if not m: break
        tok=m.group(1)
    return out
import urllib.parse
days=[(dt.date(2026,12,2)-dt.timedelta(days=i)).strftime('%Y%m%d') for i in range(0,8)]
print('pvm run res n_grib steps ensimm viim(<=48h) viim(kaikki) viive48h_min')
for d in days:
  for r in ('00z','06z','12z','18z'):
    for res,suf in (('0p25','oper-fc.grib2'),('0p1','oper-fc-sfc.grib2')):
      st='oper' if r in('00z','12z') else 'scda'
      it=[x for x in ls(f'{d}/{r}/ifs/{res}/{st}/') if x[0].endswith(suf)]
      if not it: print(d,r,res,'-'); continue
      run=dt.datetime.strptime(d+r[:2],'%Y%m%d%H')
      def step(k): return int(re.search(r'-(\d+)h-',k).group(1))
      t=lambda s: dt.datetime.strptime(s[:19],'%Y-%m-%dT%H:%M:%S')
      a48=[t(m) for k,m,s in it if step(k)<=48]
      steps=sorted(step(k) for k,_,_ in it)
      tot=sum(int(s) for *_,s in it)/1e9
      print(d,r,res,len(it),f'{steps[0]}..{steps[-1]}',min(t(m) for _,m,_ in it).strftime('%H:%M:%S'),max(a48).strftime('%H:%M:%S'),max(t(m) for _,m,_ in it).strftime('%d %H:%M:%S'),round((max(a48)-run).total_seconds()/60),f'{tot:.1f}GB')
      if d==days[0] and r=='00z': print('   steps:',steps)

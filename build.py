import re,hashlib,shutil
css=open('src/app.css',encoding='utf-8').read()+'\n'+open('src/trip_base.css',encoding='utf-8').read()
js=open('src/app.js',encoding='utf-8').read()
t=open('src/index.tpl.html',encoding='utf-8').read().replace('/*CSS*/',css).replace('/*JS*/',js)
open('docs/index.html','w',encoding='utf-8').write(t)
ver=hashlib.sha1(t.encode()).hexdigest()[:8]
open('docs/sw.js','w',encoding='utf-8').write(open('src/sw.js',encoding='utf-8').read().replace('__VER__',ver))
shutil.copy('src/manifest.webmanifest','docs/manifest.webmanifest')
print('built',ver,len(t))

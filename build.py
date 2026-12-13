# -*- coding: utf-8 -*-
"""把 index.html + styles.css + app.js 合并成可离线打开的单文件页面"""
import io, os
BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(BASE, '..', 'NEXUS_企业运营中台.html'))

def read(n):
    return io.open(os.path.join(BASE, n), encoding='utf-8').read()

html = read('index.html')
css = read('styles.css')
js = read('app.js')
assert '<link rel="stylesheet" href="styles.css">' in html
assert '<script src="app.js"></script>' in html
assert '</style>' not in css and '</script>' not in js
html = html.replace('<link rel="stylesheet" href="styles.css">', '<style>\n' + css + '\n</style>')
html = html.replace('<script src="app.js"></script>', '<script>\n' + js + '\n</script>')
io.open(OUT, 'w', encoding='utf-8').write(html)
print('生成:', OUT)
print('大小: %.1f KB' % (os.path.getsize(OUT)/1024.0))

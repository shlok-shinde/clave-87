# Builds a sub-page from drawings/index.html's shell (head, header, footer) and a body file.
import re, sys
src = open('drawings/index.html').read()
def build(out, title, desc, body, here, sheets='01', prefix='../'):
    s = src
    s = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', s)
    s = re.sub(r'<meta name="description" content=".*?">', f'<meta name="description" content="{desc}">', s)
    s = s.replace(' aria-current="page"', '')
    if here: s = s.replace(f'href="../{here}/">', f'href="../{here}/" aria-current="page">', 1)
    s = s.replace('/</span>05</span>', f'/</span>{sheets}</span>').replace('<b data-sheet>01</b>/05', f'<b data-sheet>01</b>/{sheets}')
    a = s.index('  <main id="main"'); b = s.index('  <footer')
    s = s[:a] + body + s[b:]
    if prefix != '../': s = s.replace('"../', f'"{prefix}')
    open(out, 'w').write(s)

"""Mete las fuentes dentro del CSS (base64) para que las apps funcionen sin internet."""
import base64, sys
def cara(nombre, ruta, peso):
    b = base64.b64encode(open(ruta, 'rb').read()).decode()
    return f"@font-face{{font-family:'{nombre}';font-weight:{peso};font-display:swap;src:url(data:font/woff2;base64,{b}) format('woff2')}}\n"
salida, *args = sys.argv[1:]
open(salida, 'w').write(''.join(cara(*args[i:i+3]) for i in range(0, len(args), 3)))

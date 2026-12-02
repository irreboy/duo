#!/usr/bin/env python3
from pathlib import Path
from PIL import Image,ImageChops

ROOT=Path(__file__).resolve().parents[1]
RES=ROOT/'android/app/src/main/res'
SRC=Image.open(ROOT/'icon-512.png').convert('RGB')
BG=SRC.getpixel((0,0))

# El icono completo ya respeta la zona segura; Android aplica la máscara final.
for pattern in ('mipmap-*/ic_launcher.png','mipmap-*/ic_launcher_round.png','mipmap-*/ic_launcher_foreground.png'):
    for path in RES.glob(pattern):
        size=Image.open(path).size
        SRC.resize(size,Image.Resampling.LANCZOS).save(path)

# Splash: fondo ciruela y símbolo Dúo sin el gran margen del icono cuadrado.
mask=ImageChops.difference(SRC,Image.new('RGB',SRC.size,BG)).convert('L').point([0 if i<=8 else 255 for i in range(256)])
bbox=mask.getbbox()
if bbox is None: raise RuntimeError('No se encontró el símbolo dentro del icono')
symbol=SRC.crop(bbox)
for path in RES.glob('drawable*/splash.png'):
    size=Image.open(path).size
    canvas=Image.new('RGB',size,BG)
    target=int(min(size)*0.34)
    ratio=min(target/symbol.width,target/symbol.height)
    logo=symbol.resize((round(symbol.width*ratio),round(symbol.height*ratio)),Image.Resampling.LANCZOS)
    canvas.paste(logo,((size[0]-logo.width)//2,(size[1]-logo.height)//2))
    canvas.save(path)
print('Iconos y splash Android generados con la marca Dúo')

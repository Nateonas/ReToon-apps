# SPDX-License-Identifier: GPL-2.0-or-later
# Optional asset build tool: Python + Pillow. No runtime dependency.
from pathlib import Path
from PIL import Image, ImageDraw
palette=[0,0,0,64,78,91,99,114,128,139,153,167]+[0]*756
frames=[]
for levels in [(3,2,1),(2,3,1),(1,3,2),(1,2,3),(2,1,3),(3,1,2)]:
    image=Image.new('P',(16,4),0);image.putpalette(palette)
    draw=ImageDraw.Draw(image)
    for i,level in enumerate(levels):draw.rectangle((3+i*4,1,4+i*4,2),fill=level)
    frames.append(image)
frames[0].save(Path(__file__).resolve().parents[1]/'heatingstatus/activity.gif',save_all=True,
               append_images=frames[1:],duration=500,loop=0,transparency=0,disposal=2,optimize=False)

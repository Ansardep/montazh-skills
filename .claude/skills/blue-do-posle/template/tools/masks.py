# скруглённые маски карточек для compose.sh: media/mb.png (до) и media/ma.png (после)
from PIL import Image, ImageDraw
for n,(w,h) in {'mb':(380,676),'ma':(540,960)}.items():
    m=Image.new('L',(w,h),0); ImageDraw.Draw(m).rounded_rectangle([0,0,w-1,h-1],44,fill=255); m.save(f'media/{n}.png')

from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageOps
im = Image.open('logo.jpg').convert('L')
print(im.size)
# lines: dark -> opaque
lines = ImageOps.invert(im).point(lambda v: 0 if v<40 else min(255,int((v-40)*1.4)))
# silhouette: flood fill background from corner
bw = im.point(lambda v: 255 if v>128 else 0)
ff = bw.copy()
ImageDraw.floodfill(ff, (2,2), 128)
sil = ff.point(lambda v: 0 if v==128 else 255).filter(ImageFilter.GaussianBlur(1.2))
bbox = sil.point(lambda v:255 if v>128 else 0).getbbox(); print(bbox)
pad=60
box=(bbox[0]-pad,bbox[1]-pad,bbox[2]+pad,bbox[3]+pad)
def save(mask,name):
    rgba = Image.new('RGBA', im.size, (255,255,255,0)); rgba.putalpha(mask); rgba.crop(box).save(name)
save(lines,'lines.png'); save(sil,'sil.png')
# rim: edge of silhouette
edge = ImageChops.subtract(sil, sil.filter(ImageFilter.MinFilter(9))).filter(ImageFilter.GaussianBlur(1))
save(edge,'rim.png')
print(Image.open('sil.png').size)

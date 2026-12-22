from pathlib import Path
from PIL import Image
import sys

root=Path('artifacts/graphics-audit')
for name in sys.argv[1:]:
    sheet=Image.new('RGB',(1280,1440))
    for i,suffix in enumerate(['.png','-road.jpg','-buildings.jpg','-car.jpg','-terrain.jpg','-vegetation.jpg','-hills.jpg','-estate.jpg']):
        sheet.paste(Image.open(root/(name+suffix)).resize((640,360)),(640*(i%2),360*(i//2)))
    sheet.save(root/(name+'-sheet.jpg'),quality=93)

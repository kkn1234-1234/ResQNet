import pymupdf as fitz
from pathlib import Path
import zipfile,re,xml.etree.ElementTree as et
base=Path('deliverables')
preview=Path('.local/proof')
preview.mkdir(exist_ok=True)
for f in sorted(base.glob('*.pdf')):
    doc=fitz.open(f)
    print(f.stem,len(doc),[len(p.get_text()) for p in doc])
    for p in doc:
        assert len(p.get_text())>140
        assert not any(ch in p.get_text() for ch in ['\ufffd','\x00'])
        p.get_pixmap(matrix=fitz.Matrix(.55,.55)).save(preview/(f.stem+str(p.number)+'.png'))
for f in list(base.glob('*.docx'))+list(base.glob('*.pptx')):
    with zipfile.ZipFile(f) as z:
        assert z.testzip()==None
        for k in z.namelist():
            if k.endswith('.xml'):et.fromstring(z.read(k))
        if f.suffix=='.pptx':
            notes=[k for k in z.namelist() if re.match(r'ppt/notesSlides/notesSlide\d+\.xml$',k)]
            assert len(notes)==10
            for n in notes:
                b=z.read(n)
                assert all(x in b for x in [b'Notes',b'Sources',b'buChar',b'b="1"'])
        print(f.name,'valid')
assert len(list(base.glob('*.pdf')))==9
assert len(list(Path('documentation/diagrams').glob('*.svg')))==14
assert len(Path('documentation/viva/questions.txt').read_text(encoding='utf8').splitlines())==100

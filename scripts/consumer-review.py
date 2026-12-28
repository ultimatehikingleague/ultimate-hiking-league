"""Generate offline review copies only. Never read or modify orders or invoices."""
from pathlib import Path
import sys
import json
from html import escape
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.platypus import SimpleDocTemplate, Paragraph, PageBreak, Spacer
from pypdf import PdfReader

root = Path(__file__).resolve().parents[1]
output = Path(sys.argv[1])
output.mkdir(parents=True, exist_ok=True)
fonts = Path('/System/Library/Fonts/Supplemental')
for name, filename in [('Body', 'Arial.ttf'), ('Heading', 'Arial Bold.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(fonts / filename)))
body = ParagraphStyle('body', fontName='Body', fontSize=10.4, leading=14.4, spaceAfter=6,
                      allowWidows=False, allowOrphans=False, textColor=HexColor('#212629'))
heading = ParagraphStyle('heading', parent=body, fontName='Heading', fontSize=17, leading=21,
                         keepWithNext=True, spaceAfter=15)

def frame(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(HexColor('#17191c'))
    canvas.rect(0, A4[1]-57, A4[0], 57, stroke=0, fill=1)
    canvas.setFillColor(HexColor('#ebd39b'))
    canvas.setFont('Heading',11)
    canvas.drawString(49, A4[1]-34,'ULTIMATE   /   OUTDOOR STORE')
    canvas.drawRightString(A4[0]-49,A4[1]-34,code.upper())
    canvas.setFillColor(HexColor('#575758'))
    canvas.setFont('Body',9)
    canvas.drawString(49,32,'UHL    /    ENTWURF    ·    DRAFT    /    2026-11-25')
    canvas.drawRightString(A4[0]-49,32,str(doc.page))
    canvas.restoreState()

for source in sorted((root/'messages').glob('*.json')) + sorted((root/'messages/wave1').glob('*.json')):
    code=source.stem
    data=json.loads(source.read_text())
    if 'purchase' not in data:
        continue
    path=output/('UHL-'+code+'.pdf')
    if path.exists():
        raise FileExistsError(path)
    doc=SimpleDocTemplate(str(path),pagesize=A4,leftMargin=43,rightMargin=43,
                          topMargin=76,bottomMargin=54,author='ULTIMATE',title=data['purchase']['title'])
    story=[]
    for group in ['purchase','withdrawal']:
        if story:
            story.append(PageBreak())
        item=data[group]
        lines=item['body'].splitlines()
        title=lines.pop(0) if group=='withdrawal' and len(lines)>1 and len(lines[0])<110 else item['title']
        for line,style in [(title, heading)]+[(s,body) for s in lines]:
            line=line.replace('‐','-').replace('\u202f',' ').replace('\xa0',' ').strip()
            missing={ch for ch in line if ord(ch) not in pdfmetrics.getFont(style.fontName).face.charWidths}
            if missing:
                raise ValueError((code,missing))
            if line:
                story.append(Paragraph(escape(line),style))
            else:
                story.append(Spacer(1,4))
    doc.build(story,onFirstPage=frame,onLaterPages=frame)
    pages=PdfReader(path).pages
    text=''.join(''.join(page.extract_text().split()) for page in pages)
    assert all(value in text for value in ['PhilippDobrinski','91452','ultimatehikingleague@gmail.com']),code
    print(code,len(pages))

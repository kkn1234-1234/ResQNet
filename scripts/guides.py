"""Generate submission handouts from source documents. Requires reportlab."""
from pathlib import Path
from xml.sax.saxutils import escape
import re
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import HexColor
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,KeepTogether,Image,PageBreak
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader

out=Path('deliverables')
docs=Path('documentation')
for name,font,alt in [('Regular','arial','DejaVuSans'),('Bold','arialbd','DejaVuSans-Bold')]:
    path=Path('C:/Windows/Fonts')/(font+'.ttf')
    if not path.exists():path=Path('/usr/share/fonts/truetype/dejavu')/(alt+'.ttf')
    pdfmetrics.registerFont(TTFont(name,str(path)))
navy=HexColor('#10263d')
teal=HexColor('#00776e')
slate=HexColor('#3b5065')
def fmt(font,size,leading,color,above,below,keep=False):
    return ParagraphStyle('ResQ',fontName=font,fontSize=size,leading=leading,textColor=color,spaceBefore=above,spaceAfter=below,keepWithNext=keep,allowWidows=False,allowOrphans=False)
title=fmt('Bold',23,29,navy,0,14,True)
heading=fmt('Bold',14,18,teal,11,6,True)
body=fmt('Regular',10.7,15.8,navy,1,7)
q=fmt('Bold',11,15,navy,5,3,True)
ans=fmt('Regular',10.5,15,slate,0,7)
def frame(c,d):
    c.saveState()
    w,h=A4
    c.setFillColor(teal)
    c.setFont('Bold',10)
    c.drawString(48,h-40,'RESQNET')
    c.setFont('Regular',9)
    c.setFillColor(slate)
    c.drawRightString(w-48,h-40,'Full Stack Application Development     /     Project 42')
    c.setStrokeColor(HexColor('#cadbdc'))
    c.line(48,h-52,w-48,h-52)
    c.line(48,48,w-48,48)
    c.drawString(48,30,'Marla Karthikeyan     /     Academic simulation     /     December 2026')
    c.drawRightString(w-48,30,str(d.page).zfill(2))
    c.restoreState()
def clean(x):
    x=re.sub(r'\[([^\]]+)\]\([^)]+\)',r'\1',x)
    return escape(x.replace('**','').replace(chr(96),'').replace('—','-'))
def build(file,label,data,viva=False):
    story=[Paragraph(label,title)]
    if viva:
        for i,row in enumerate(data.splitlines()):
            ask,reply=row.split('|')
            story.append(KeepTogether([Paragraph(str(i+1)+'. '+clean(ask),q),Paragraph(clean(reply),ans)]))
    else:
        for line in data.splitlines():
            if not line or line.startswith(('# ','![')):continue
            if line.startswith('|'):
                if '---' in line:continue
                line='    /    '.join(x.strip() for x in line.strip('|').split('|'))
            style=heading if line.startswith('## ') else body
            if line=='%':story.append(PageBreak());continue
            if line.startswith('@'):
                img=docs/'screenshots'/line[1:]
                w,h=ImageReader(str(img)).getSize()
                story.append(Spacer(1,10))
                story.append(Image(str(img),width=425,height=425*h/w))
                continue
            story.append(Paragraph(clean(line.removeprefix('## ').removeprefix('- ')),style))
    pdf=SimpleDocTemplate(str(out/('ResQNet_'+file+'.pdf')),title=label,author='Marla Karthikeyan',pagesize=A4,leftMargin=45,rightMargin=45,topMargin=64,bottomMargin=60)
    pdf.build(story,onFirstPage=frame,onLaterPages=frame)
def read(path):return Path(path).read_text(encoding='utf8')
abstract=read(docs/'reports/Report.md').split('## Abstract\n')[1].split('\n@')[0]
intro="""Intelligent Disaster Response and Real-Time Emergency Resource Management Platform

"""
build('Project_Abstract','ResQNet project abstract',intro+abstract+"""
## Contribution
The same workflow runs on local H2 or PostgreSQL with PostGIS. A browser can queue a report offline without claiming delivery. Following reconnection, the server recognizes an identical retry. Role permissions and an explicit approval step keep the AI advisory.
## Keywords
Incident review, transactional allocation, offline synchronization, geospatial search, synthetic evaluation
@dashboard.png
Figure 1. A classroom exercise in the authenticated command centre.""")
build('Project_Synopsis','ResQNet project synopsis',intro+"""
## Research question
Can a shared queue keep competing operators from assigning the same team twice? Can text and location evidence identify related reports without erasing the original evidence?
## Proposed workflow
A citizen reports a fictional incident. An officer compares nearby reports and reviews the model’s suggested category and severity. An authorized dispatcher selects an available team. A database transaction checks the current case version, capacity and team availability before it commits. The same record tracks progress through resolution.
## Implementation
React and TypeScript provide the user interface. Spring Boot coordinates role checks, incident and inventory transactions, audit records and WebSocket refreshes. PostgreSQL with PostGIS supports spatial lookup. An H2 profile supports local execution. Python and FastAPI serve two logistic classifiers and a rolling demand forecast.
## Evaluation
"""+abstract.split('\n\n')[-1]+"""
A 20-case experiment compared five assignment strategies. Minimum-cost matching achieved 15 priority points over about 146 km. Nearest-team selection covered 13 points over about 124 km. Both left 14 reports waiting when six teams were available.
## Scope and next study
The service never dispatches real teams. The map is schematic. A paired human trial should compare the same twenty reports in the application and a spreadsheet while alternating the tool order. The submitted package includes the prototype, application source, tests, diagrams and experiment records.""")
build('SRS','Software requirements specification',read(docs/'SRS.md').replace('## Non-functional','%\n## Non-functional'))
build('Testing_Report','Verification report',read('TEST_RESULTS.md').replace('## Acceptance checks 1 to 10','%\n## Acceptance checks 1 to 10').replace('## Performance and recovery','%\n## Performance and recovery'))
install=read('README.md').split('## Reproduce')[0].replace('See the training accounts below.','See the training accounts on the following page.').replace('## Training accounts','%\n## Training accounts')
build('Installation_Guide','Windows and Docker installation',install+'\n## Maintenance\n'+read('README.md').split('## Data management')[1].split('See [deployment')[0])
build('Deployment_Guide','Deployment and administration',read(docs/'Deployment.md').replace('## Cloud design','%\n## Cloud design'))
build('Viva_Questions_and_Answers','100 technical viva questions and answers',read(docs/'viva/questions.txt'),True)
build('Demonstration_Guide','Demonstration and presentation guide',read(docs/'Demonstration.md').replace('## Five-minute','%\n## Five-minute'))

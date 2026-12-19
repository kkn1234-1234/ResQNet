from pathlib import Path
from docx import Document
from docx.shared import Pt,Inches,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
import re
doc=Document()
doc.core_properties.author='Marla Karthikeyan'
doc.core_properties.title='ResQNet | Project 42'
s=doc.sections[0]
s.page_width,s.page_height=Inches(8.5),Inches(11)
s.top_margin=s.bottom_margin=Inches(.88)
s.left_margin=s.right_margin=Inches(.95)
s.header_distance=s.footer_distance=Inches(.42)
def field(p,instruction):
    e=OxmlElement('w:fldSimple')
    e.set(qn('w:instr'),instruction)
    p._p.append(e)
def style(name,size,color,bold=False):
    st=doc.styles[name]
    st.font.name='Times New Roman'
    st.font.size=Pt(size)
    st.font.bold=bold
    st.font.color.rgb=RGBColor.from_string(color)
    st.paragraph_format.line_spacing=1.08
    st.paragraph_format.space_before=Pt(7 if name=='Heading 2' else 0)
    st.paragraph_format.space_after=Pt(6)
    for f in st.element.xpath('.//w:rFonts'):
        for k in list(f.attrib):
            if 'theme' in k.lower():del f.attrib[k]
    for b in st.element.xpath('./w:pPr/w:pBdr/*'):b.set(qn('w:val'),'nil')
for args in [('Normal',11.5,'1C2C3D'),('Title',27,'10263D',True),('Heading 1',19,'10263D',True),('Heading 2',14,'006F68',True),('Caption',10,'385367'),('Header',10,'006F68',True),('Footer',10,'415C75')]:style(*args)
s.header.paragraphs[0].text='RESQNET     /     FULL STACK APPLICATION DEVELOPMENT'
foot=s.footer.paragraphs[0]
foot.alignment=WD_ALIGN_PARAGRAPH.RIGHT
foot.add_run('Project 42      /      Academic simulation                                    ')
field(foot,'PAGE')
pages=Path('documentation/reports/Report.md').read_text(encoding='utf8').split('\n%\n')
for index,part in enumerate(pages):
    if index:doc.add_page_break()
    lines=iter(part.splitlines())
    for line in lines:
        if not line:continue
        if line.startswith('# '):doc.add_paragraph(line[2:],'Heading 1' if index else 'Title')
        elif line.startswith('## '):doc.add_heading(line[3:],level=2)
        elif line.startswith('@'):
            path,caption=line[1:].split('|')
            p=doc.add_paragraph()
            p.alignment=WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.keep_with_next=True
            p.add_run().add_picture(str(Path('documentation/screenshots')/path),width=Inches(5.72 if 'png' in path and '..' not in path else 6.25))
            doc.add_paragraph(caption,'Caption')
        elif line.startswith('Table '):
            cap=doc.add_paragraph(line,'Caption')
            cap.paragraph_format.keep_with_next=True
            rows=[]
            for row in lines:
                if not row:break
                rows.append(row.strip('|').split('|'))
            t=doc.add_table(rows=len(rows),cols=len(rows[0]))
            t.alignment=WD_TABLE_ALIGNMENT.CENTER
            t.autofit=False
            widths=[1.42,5.1] if len(rows[0])==2 else [2.45]+[4.05/(len(rows[0])-1)]*(len(rows[0])-1)
            if len(rows[0])==5:widths=[1.55,1.03,1.02,.78,2.12]
            for j,w in enumerate(widths):t.columns[j].width=Inches(w)
            for i,row in enumerate(rows):
                if i==0:t.rows[i]._tr.get_or_add_trPr().append(OxmlElement('w:tblHeader'))
                for j,v in enumerate(row):
                    cell=t.cell(i,j)
                    cell.width=Inches(widths[j])
                    sh=OxmlElement('w:shd')
                    sh.set(qn('w:fill'),'163952' if not i else ('E7F3F2' if i%2 else 'F5F8FA'))
                    cell._tc.get_or_add_tcPr().append(sh)
                    p=cell.paragraphs[0]
                    p.paragraph_format.space_after=p.paragraph_format.space_before=Pt(3)
                    if j and len(row)>2:p.alignment=WD_ALIGN_PARAGRAPH.RIGHT
                    r=p.add_run(v)
                    r.bold=not i
                    if not i:r.font.color.rgb=RGBColor.from_string('FFFFFF')
                    r.font.size=Pt(10.5)
        else:
            p=doc.add_paragraph(line)
            if line.startswith('[') or line.startswith('Provider contracts'):p.runs[0].font.size=Pt(10)
            if not index and line.startswith('Intelligent'):p.runs[0].bold=True
doc.save('deliverables/ResQNet_Final_Project_Report.docx')

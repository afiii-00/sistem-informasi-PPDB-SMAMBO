from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.text import WD_BREAK
from pathlib import Path

OUT = Path('Laporan_Proyek_PPDB_SMAMBO.docx')
LOGO = Path('public/smambo-logo.png')

def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = tcPr.find(qn('w:shd'))
    if shd is None:
        shd = OxmlElement('w:shd')
        tcPr.append(shd)
    shd.set(qn('w:fill'), fill)

def borders(table, color='D9D9D9', size='6'):
    tbl = table._tbl
    tblPr = tbl.tblPr
    b = tblPr.first_child_found_in('w:tblBorders')
    if b is None:
        b = OxmlElement('w:tblBorders')
        tblPr.append(b)
    for edge in ('top','left','bottom','right','insideH','insideV'):
        tag = 'w:' + edge
        el = b.find(qn(tag))
        if el is None:
            el = OxmlElement(tag)
            b.append(el)
        el.set(qn('w:val'), 'single')
        el.set(qn('w:sz'), size)
        el.set(qn('w:space'), '0')
        el.set(qn('w:color'), color)

def set_cell_margins(cell, top=100, start=130, bottom=100, end=130):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcMar = tcPr.first_child_found_in('w:tcMar')
    if tcMar is None:
        tcMar = OxmlElement('w:tcMar')
        tcPr.append(tcMar)
    for m, v in [('top', top), ('start', start), ('bottom', bottom), ('end', end)]:
        node = tcMar.find(qn('w:' + m))
        if node is None:
            node = OxmlElement('w:' + m)
            tcMar.append(node)
        node.set(qn('w:w'), str(v))
        node.set(qn('w:type'), 'dxa')

def add_hyperlink(paragraph, text, url):
    part = paragraph.part
    rid = part.relate_to(url, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink', is_external=True)
    hyperlink = OxmlElement('w:hyperlink')
    hyperlink.set(qn('r:id'), rid)
    run = OxmlElement('w:r')
    rPr = OxmlElement('w:rPr')
    color = OxmlElement('w:color'); color.set(qn('w:val'), '2563EB'); rPr.append(color)
    u = OxmlElement('w:u'); u.set(qn('w:val'), 'single'); rPr.append(u)
    run.append(rPr)
    t = OxmlElement('w:t'); t.text = text; run.append(t)
    hyperlink.append(run); paragraph._p.append(hyperlink)

def set_repeat_table_header(row):
    trPr = row._tr.get_or_add_trPr()
    tblHeader = OxmlElement('w:tblHeader')
    tblHeader.set(qn('w:val'), 'true')
    trPr.append(tblHeader)

doc = Document()
sec = doc.sections[0]
sec.top_margin = Inches(0.75); sec.bottom_margin = Inches(0.7)
sec.left_margin = Inches(0.85); sec.right_margin = Inches(0.85)

styles = doc.styles
styles['Normal'].font.name = 'Aptos'; styles['Normal'].font.size = Pt(10.5); styles['Normal'].font.color.rgb = RGBColor(31,41,55)
styles['Normal'].paragraph_format.space_after = Pt(6); styles['Normal'].paragraph_format.line_spacing = 1.15
for name, size, color in [('Title', 25, '0F172A'), ('Heading 1', 16, '0F172A'), ('Heading 2', 12, '1D4ED8')]:
    st = styles[name]; st.font.name = 'Aptos Display'; st.font.size = Pt(size); st.font.bold = True; st.font.color.rgb = RGBColor.from_string(color)
    st.paragraph_format.space_before = Pt(14); st.paragraph_format.space_after = Pt(6)

footer = sec.footer.paragraphs[0]
footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
footer.add_run('Laporan Proyek Sistem Informasi PPDB SMAMBO  |  2026').font.size = Pt(8)

# Cover
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
if LOGO.exists(): p.add_run().add_picture(str(LOGO), width=Inches(1.25))
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_before = Pt(18)
r = p.add_run('LAPORAN PROYEK'); r.bold = True; r.font.size = Pt(13); r.font.color.rgb = RGBColor(37,99,235)
p = doc.add_paragraph(style='Title'); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.add_run('Sistem Informasi PPDB SMA Muhammadiyah Kota Bogor')
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('Portal Penerimaan Peserta Didik Baru Tahun Ajaran 2026/2027'); r.font.size = Pt(13); r.font.color.rgb = RGBColor(71,85,105)
doc.add_paragraph('')
t = doc.add_table(rows=4, cols=2); t.alignment = WD_TABLE_ALIGNMENT.CENTER; t.autofit = False
for row in t.rows:
    row.cells[0].width = Inches(1.8); row.cells[1].width = Inches(4.4)
    for c in row.cells: set_cell_margins(c); c.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
data = [('Nama Mahasiswa', '[Isi nama lengkap]'), ('NIM', '[Isi NIM]'), ('Mata Kuliah', '[Isi nama mata kuliah]'), ('Dosen Pengampu', '[Isi nama dosen]')]
for row, (a,b) in zip(t.rows, data):
    row.cells[0].text = a; row.cells[1].text = b; shade(row.cells[0], 'EFF6FF')
    row.cells[0].paragraphs[0].runs[0].bold = True
borders(t)
doc.add_page_break()

doc.add_heading('1 Identitas Proyek', level=1)
p = doc.add_paragraph('Proyek ini menghasilkan sebuah aplikasi web untuk mendukung proses Penerimaan Peserta Didik Baru (PPDB) SMA Muhammadiyah Kota Bogor tahun ajaran 2026/2027. Aplikasi dirancang sebagai portal terintegrasi bagi calon siswa dan panitia sekolah.')
t = doc.add_table(rows=5, cols=2); t.alignment = WD_TABLE_ALIGNMENT.CENTER
rows = [('Nama aplikasi','Sistem Informasi PPDB SMA Muhammadiyah Kota Bogor (SMAMBO)'),('Jenis aplikasi','Aplikasi web portal PPDB'),('Periode PPDB','Tahun Ajaran 2026/2027'),('Pengembang','[Isi nama dan NIM mahasiswa]'),('Status proyek','Front end dengan mode demo berbasis data dummy dan localStorage')]
for i,(a,b) in enumerate(rows):
    t.cell(i,0).text=a; t.cell(i,1).text=b; shade(t.cell(i,0),'EFF6FF'); t.cell(i,0).paragraphs[0].runs[0].bold=True
    for c in t.rows[i].cells: set_cell_margins(c); c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
borders(t)

doc.add_heading('2 Latar Belakang dan Tujuan', level=1)
doc.add_paragraph('Proses PPDB membutuhkan pengelolaan data yang rapi, mudah dipantau, dan dapat diakses tanpa proses antrean fisik. Jika pendaftaran, pengumpulan berkas, verifikasi, dan pengumuman dilakukan secara terpisah, calon siswa dapat kesulitan mengetahui status berkasnya, sedangkan panitia membutuhkan waktu lebih lama untuk memeriksa data.')
doc.add_paragraph('Aplikasi ini dibuat untuk menyediakan alur PPDB digital yang lebih terstruktur dan transparan. Calon siswa dapat membuat akun, mengisi formulir, mengunggah dokumen, memantau status pendaftaran, dan menerima informasi perubahan status. Dari sisi panitia, aplikasi menyediakan dashboard, pengelolaan pendaftar, verifikasi berkas, penetapan hasil seleksi, laporan, pengaturan PPDB, serta monitoring notifikasi WhatsApp.')
doc.add_paragraph('Tujuan utama proyek adalah membuat purwarupa aplikasi PPDB yang mudah digunakan, memiliki pemisahan akses calon siswa dan admin, serta menggambarkan alur kerja PPDB dari pendaftaran sampai pengumuman hasil.')

doc.add_heading('3 Deskripsi dan Fitur Aplikasi', level=1)
doc.add_heading('3.1 Portal Publik dan Calon Siswa', level=2)
features = [
('Halaman beranda','Menampilkan informasi utama sekolah, identitas PPDB, alur pendaftaran, dan tombol pendaftaran.'),
('Informasi dan persyaratan','Menjelaskan jadwal, persyaratan dokumen, tahapan pendaftaran, serta pertanyaan umum.'),
('Registrasi dan login','Calon siswa dapat membuat akun menggunakan email dan nomor WhatsApp, terproteksi anti-bot Turnstile/reCAPTCHA.'),
('Formulir dan persetujuan data','Formulir bertahap dengan pakta integritas dan persetujuan pemrosesan data pribadi (UU PDP) sebelum diajukan.'),
('Unggah dokumen','Calon siswa dapat mengelola Kartu Keluarga, Akta Kelahiran, Ijazah/SKL, dan pas foto.'),
('Dashboard dan status','Menampilkan ringkasan progres, nomor pendaftaran, status proses, timeline, dan catatan revisi.'),
('Pengumuman','Menyediakan halaman pengumuman dan informasi yang relevan bagi calon siswa.'),
]
t = doc.add_table(rows=1, cols=2); t.alignment=WD_TABLE_ALIGNMENT.CENTER; hdr=t.rows[0].cells; hdr[0].text='Fitur'; hdr[1].text='Deskripsi';
for c in hdr: shade(c,'1D4ED8'); c.paragraphs[0].runs[0].font.color.rgb=RGBColor(255,255,255); c.paragraphs[0].runs[0].bold=True; set_cell_margins(c)
set_repeat_table_header(t.rows[0])
for a,b in features:
    cells=t.add_row().cells; cells[0].text=a; cells[1].text=b; shade(cells[0],'EFF6FF'); cells[0].paragraphs[0].runs[0].bold=True
    for c in cells: set_cell_margins(c); c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
borders(t)

doc.add_heading('3.2 Portal Admin Panitia', level=2)
admin_features = [
('Dashboard statistik','Ringkasan jumlah pendaftar, antrean verifikasi, data yang memerlukan perbaikan, dan kuota.'),
('Manajemen pendaftar','Pencarian dan penyaringan data berdasarkan nama, nomor registrasi, asal sekolah, nomor WhatsApp, dan status.'),
('Verifikasi berkas','Pemeriksaan dokumen, persetujuan berkas lengkap, atau permintaan revisi dengan catatan.'),
('Penetapan hasil seleksi','Penetapan status diterima atau ditolak dengan konfirmasi tindakan.'),
('Laporan dan ekspor','Ekspor data ke CSV serta fitur print preview atau penyimpanan sebagai PDF.'),
('Pengaturan PPDB','Pengaturan tahun ajaran, gelombang, kuota, jadwal, dan informasi sekolah.'),
('Audit trail','Pencatatan aktivitas penting panitia untuk membantu transparansi dan akuntabilitas.'),
('WhatsApp Gateway','Monitoring log notifikasi, status pengiriman, nomor penerima yang disamarkan, dan simulasi kirim ulang.'),
]
t=doc.add_table(rows=1, cols=2); hdr=t.rows[0].cells; hdr[0].text='Fitur'; hdr[1].text='Deskripsi'
for c in hdr: shade(c,'1D4ED8'); c.paragraphs[0].runs[0].font.color.rgb=RGBColor(255,255,255); c.paragraphs[0].runs[0].font.bold=True; set_cell_margins(c)
set_repeat_table_header(t.rows[0])
for a,b in admin_features:
    cells=t.add_row().cells; cells[0].text=a; cells[1].text=b; shade(cells[0],'EFF6FF'); cells[0].paragraphs[0].runs[0].bold=True
    for c in cells: set_cell_margins(c); c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
borders(t)

doc.add_heading('4 Teknologi yang Digunakan', level=1)
doc.add_paragraph('Aplikasi dibangun sebagai proyek front end React Vite. Pada mode demo, aplikasi menggunakan data dummy dan penyimpanan localStorage di browser sehingga dapat digunakan untuk simulasi alur tanpa koneksi database. Struktur proyek juga sudah menyiapkan integrasi Supabase untuk pengembangan berikutnya, tetapi koneksi database dan layanan WhatsApp nyata belum menjadi bagian dari mode demo.')
t=doc.add_table(rows=1, cols=2); hdr=t.rows[0].cells; hdr[0].text='Komponen'; hdr[1].text='Teknologi / Keterangan'
for c in hdr: shade(c,'1D4ED8'); c.paragraphs[0].runs[0].font.color.rgb=RGBColor(255,255,255); c.paragraphs[0].runs[0].font.bold=True; set_cell_margins(c)
tech=[('Bahasa dan framework','JavaScript dengan React 19'),('Build tool','Vite 8'),('Routing','React Router DOM v7'),('Tampilan','Vanilla CSS dengan design tokens'),('Ikon','Lucide React'),('Penyimpanan demo','Stateful mock storage melalui browser localStorage'),('Target database','Supabase PostgreSQL, dengan skema awal dan kebijakan Row Level Security'),('Target hosting','Vercel'),('Catatan implementasi','Mode yang digunakan pada demo bersifat front end; data yang tampil adalah data dummy dan belum menggunakan database produksi.' )]
for a,b in tech:
    cells=t.add_row().cells; cells[0].text=a; cells[1].text=b; shade(cells[0],'EFF6FF'); cells[0].paragraphs[0].runs[0].bold=True
    for c in cells: set_cell_margins(c); c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
borders(t)

doc.add_heading('5 Repositori GitHub', level=1)
doc.add_paragraph('Source code proyek tersedia pada repositori GitHub berikut:')
p=doc.add_paragraph(); add_hyperlink(p, 'https://github.com/afiii-00/sistem-informasi-PPDB-SMAMBO.git', 'https://github.com/afiii-00/sistem-informasi-PPDB-SMAMBO')

doc.add_heading('6 Tautan Hosting', level=1)
doc.add_paragraph('Aplikasi direncanakan untuk di-deploy menggunakan Vercel sesuai konfigurasi proyek React Vite. Tautan website yang sudah dipublikasikan:')
p=doc.add_paragraph('[Isi tautan hosting Vercel di sini]')
p.runs[0].italic=True; p.runs[0].font.color.rgb=RGBColor(107,114,128)

doc.add_heading('7 Tautan Video Demo', level=1)
doc.add_paragraph('Video demo berisi penjelasan singkat mengenai halaman publik, alur registrasi calon siswa, pengunggahan berkas, dashboard admin, verifikasi, hasil seleksi, laporan, dan monitoring WhatsApp.')
p=doc.add_paragraph('[Isi tautan video YouTube atau Google Drive di sini]')
p.runs[0].italic=True; p.runs[0].font.color.rgb=RGBColor(107,114,128)

doc.add_heading('8 Kesimpulan', level=1)
doc.add_paragraph('Sistem Informasi PPDB SMAMBO merupakan purwarupa portal PPDB yang menggabungkan kebutuhan calon siswa dan panitia sekolah dalam satu aplikasi web. Fitur utama telah mencakup pendaftaran akun, pengisian formulir, pengelolaan dokumen, pemantauan status, verifikasi panitia, penetapan hasil seleksi, laporan, pengaturan, audit trail, serta simulasi notifikasi WhatsApp. Karena proyek yang dibuat berfokus pada front end, data pada mode demo masih menggunakan data dummy dan localStorage, sedangkan integrasi database Supabase dan layanan WhatsApp nyata dapat dikembangkan pada tahap berikutnya.')

doc.core_properties.title = 'Laporan Proyek Sistem Informasi PPDB SMAMBO'
doc.core_properties.subject = 'Laporan proyek aplikasi web PPDB'
doc.core_properties.author = 'Mahasiswa'
doc.save(OUT)
print(OUT.resolve())

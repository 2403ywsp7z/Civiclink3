import pathlib, re, sys
from PyPDF2 import PdfReader
pdf_path = pathlib.Path(r"C:/Users/Khushi Yadav/.gemini/antigravity/scratch/civiclink/backend/data/final_ward_map.pdf")
if not pdf_path.is_file():
    print('PDF not found')
    sys.exit(1)
reader = PdfReader(str(pdf_path))
text = "".join(page.extract_text() or "" for page in reader.pages)
found = []
for code in range(27, 43):
    pattern = rf"Ward\s*No\.?\s*{code}\b"
    if re.search(pattern, text, re.IGNORECASE):
        found.append(code)
print('Found ward codes:', ','.join(map(str, found)))

import csv
import re
from pathlib import Path
from PyPDF2 import PdfReader

# Paths
pdf_path = Path(r"C:/Users/Khushi Yadav/.gemini/antigravity/scratch/civiclink/backend/data/final_ward_map.pdf")
csv_input_path = Path(r"C:/Users/Khushi Yadav/.gemini/antigravity/scratch/civiclink/backend/data/wards_review.csv")
csv_output_path = Path(r"C:/Users/Khushi Yadav/.gemini/antigravity/scratch/civiclink/backend/data/wards_review_verified.csv")

if not pdf_path.is_file():
    raise FileNotFoundError(f"PDF not found at {pdf_path}")

# Extract text from PDF
reader = PdfReader(str(pdf_path))
full_text = "".join(page.extract_text() or "" for page in reader.pages)

# Build ward data for sourcewardcode 27-42
ward_data = {}
# The PDF contains tables; we look for lines that have a ward number and a 5‑digit LGD code (starting with 48 or 49)
for line in full_text.splitlines():
    line = line.strip()
    if not line:
        continue
    # Find ward number (1‑2 digits) that is within our range
    num_match = re.search(r"\b(\d{1,2})\b", line)
    if not num_match:
        continue
    ward_num = int(num_match.group(1))
    if ward_num < 27 or ward_num > 42:
        continue
    # Find LGD code – a 5‑digit number starting with 48 or 49
    code_match = re.search(r"(48|49)\d{3}", line)
    lgd_code = code_match.group(0) if code_match else ""
    # Extract name – everything after the ward number up to the LGD code (if present)
    parts = line.split()
    name_parts = []
    # Skip the first token which is the ward number
    for token in parts[1:]:
        if re.fullmatch(r"(48|49)\d{3}", token):
            break
        name_parts.append(token)
    ward_name = " ".join(name_parts).strip()
    ward_data[ward_num] = {"name": ward_name, "lgd_code": lgd_code}

# Load original CSV
with open(csv_input_path, newline="", encoding="utf-8") as f:
    reader = csv.DictReader(f)
    fieldnames = reader.fieldnames or []
    rows = list(reader)

# Add new columns
new_fields = fieldnames + ["source_document", "verification_status"]

# Write verified CSV
with open(csv_output_path, "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=new_fields)
    writer.writeheader()
    for row in rows:
        src_code_str = row.get("sourcewardcode", "")
        src_code = int(src_code_str) if src_code_str.isdigit() else None
        if src_code in ward_data:
            # Update name and LGD code if we extracted them
            if ward_data[src_code]["name"]:
                row["ward_lgd_name"] = ward_data[src_code]["name"]
            if ward_data[src_code]["lgd_code"]:
                row["ward_lgd_code"] = ward_data[src_code]["lgd_code"]
            row["source_document"] = "final_ward_map.pdf"
            row["verification_status"] = "VERIFIED" if ward_data[src_code]["lgd_code"] else "UNVERIFIED"
        else:
            row["source_document"] = ""
            row["verification_status"] = ""
        writer.writerow(row)

print("Extraction completed. Verified wards:", len([r for r in rows if r.get("sourcewardcode") and int(r["sourcewardcode"]) in ward_data]))

"""Controlled, clearly fictional receipt PDFs for regression tests of the document rules."""
import csv
from pathlib import Path
import random

from PIL import Image, ImageDraw
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

OUT = Path(__file__).parent / "datasets" / "pilot" / "receipts"


def generate():
    rng = random.Random(360)
    OUT.mkdir(parents=True, exist_ok=True)
    cases = ["correct", "mismatch", "annotation", "discount", "hidden", "raster"]
    with (OUT / 'labels.csv').open('w', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(["file", "scenario", "math", "markup", "hidden_mode", "raster"])
        for index in range(120):
            case = cases[index % len(cases)]
            money = "INR " if (index // len(cases)) % 2 else "$"
            amount = rng.randint(2100, 250000)
            tax = round(amount * .05)
            total = amount + tax
            if case == 'mismatch':
                total += rng.randint(100, 20000)
            if case == 'discount':
                total -= 100
            rows = ["TRAINING SAMPLE", "Fictional receipt %03d" % index, "NO TRANSACTION",
                    f"Subtotal {money}{amount/100:.2f}", f"Tax {money}{tax/100:.2f}"]
            if case == 'discount':
                rows.append(f"Discount {money}1.00")
            rows.append(f"Total {money}{total/100:.2f}")
            name = f"{index:03d}-{case}.pdf"
            c = canvas.Canvas(str(OUT / name), pagesize=(340, 450), invariant=True)
            c.setCreator("TrustLayer controlled document tests")
            if case == "raster":
                image = Image.new("RGB", (680,900), "white")
                g = ImageDraw.Draw(image)
                for i, row in enumerate(rows):
                    g.text((56,90+i*94), row, fill="black", font_size=36)
                c.drawImage(ImageReader(image), 0, 0, width=340, height=450)
            else:
                c.setFont(rng.choice(["Helvetica", "Courier", "Times-Roman"]), 15)
                for i, row in enumerate(rows):
                    c.drawString(28, 390-i*48, row)
                if case == "annotation":
                    c.freeTextAnnotation("Test", "(/Helv 10 Tf 0 g)", Rect=(252,135,301,160))
                if case == "hidden":
                    txt = c.beginText(28, 20)
                    txt.setTextRenderMode(3)
                    txt.textLine("Controlled OCR layer")
                    c.drawText(txt)
            c.showPage()
            c.save()
            check = 'skip' if case in ('discount', 'raster') else ('fail' if case == 'mismatch' else 'pass')
            writer.writerow([name, case, check, int(case == 'annotation'), int(case == 'hidden'), int(case == 'raster')])


if __name__ == "__main__":
    generate()

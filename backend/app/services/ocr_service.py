"""
OCR Service — uses Tesseract via pytesseract.
Supports: images (PNG/JPG/BMP/TIFF/WEBP), PDF (via pdf2image), DOCX (python-docx).
"""
import os
import io
import pytesseract
from PIL import Image, ImageFilter, ImageEnhance
from app.config import TESSERACT_CMD

# Point pytesseract at the Tesseract binary
pytesseract.pytesseract.tesseract_cmd = TESSERACT_CMD


def _preprocess_image(img: Image.Image) -> Image.Image:
    """Apply preprocessing to improve OCR accuracy."""
    # Convert to grayscale
    img = img.convert("L")
    # Increase contrast
    enhancer = ImageEnhance.Contrast(img)
    img = enhancer.enhance(2.0)
    # Sharpen
    img = img.filter(ImageFilter.SHARPEN)
    return img


def _ocr_image(img: Image.Image) -> str:
    """Run Tesseract on a single PIL image."""
    processed = _preprocess_image(img)
    # Use OEM 3 (default, LSTM) + PSM 3 (fully automatic page segmentation)
    config = r"--oem 3 --psm 3"
    text = pytesseract.image_to_string(processed, config=config)
    return text.strip()


def extract_text_from_image(content: bytes) -> str:
    """Extract text from an image file (bytes)."""
    try:
        img = Image.open(io.BytesIO(content))
        return _ocr_image(img)
    except Exception as e:
        raise RuntimeError(f"OCR failed on image: {e}") from e


def extract_text_from_pdf(content: bytes) -> str:
    """
    Render each PDF page to a PIL image via PyMuPDF (no Poppler needed),
    then OCR with Tesseract.
    """
    try:
        import fitz  # PyMuPDF
    except ImportError:
        raise RuntimeError("PyMuPDF is not installed. Run: pip install pymupdf")

    try:
        doc = fitz.open(stream=content, filetype="pdf")
        texts = []
        for page in doc:
            # Render at 300 DPI equivalent (scale factor 300/72 ≈ 4.17)
            mat = fitz.Matrix(300 / 72, 300 / 72)
            pix = page.get_pixmap(matrix=mat, colorspace=fitz.csGRAY)
            img = Image.frombytes("L", [pix.width, pix.height], pix.samples)
            text = _ocr_image(img)
            if text:
                texts.append(text)
        doc.close()
        return "\n\n--- Page Break ---\n\n".join(texts)
    except Exception as e:
        raise RuntimeError(f"OCR failed on PDF: {e}") from e


def extract_text_from_docx(content: bytes) -> str:
    """Extract text directly from a DOCX file (no OCR needed)."""
    try:
        import docx
        from io import BytesIO
        doc = docx.Document(BytesIO(content))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        return "\n".join(paragraphs)
    except Exception as e:
        raise RuntimeError(f"Text extraction failed on DOCX: {e}") from e


def extract_text(filename: str, content: bytes) -> str:
    """
    Dispatch to the correct extractor based on file extension.
    Returns raw extracted text.
    """
    _, ext = os.path.splitext(filename or "")
    ext = ext.lower()

    if ext in {".png", ".jpg", ".jpeg", ".gif", ".bmp", ".tiff", ".webp"}:
        return extract_text_from_image(content)
    elif ext == ".pdf":
        return extract_text_from_pdf(content)
    elif ext in {".doc", ".docx"}:
        return extract_text_from_docx(content)
    else:
        raise ValueError(f"Unsupported file type for OCR: {ext}")

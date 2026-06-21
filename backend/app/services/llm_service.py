"""
LLM Service — uses Groq API (groq/compound) to:
  1. Polish / correct OCR-extracted text
  2. Generate a structured markdown summary
  3. Answer chat questions about the document
Falls back to a stub if GROQ_API_KEY is not set.
"""
from app.config import GROQ_API_KEY, GROQ_MODEL

_client = None


def _get_client():
    global _client
    if _client is None:
        if not GROQ_API_KEY:
            return None
        from groq import Groq
        _client = Groq(api_key=GROQ_API_KEY)
    return _client


def _chat(system: str, user: str, max_tokens: int = 2048) -> str:
    """Single-turn chat helper. Returns the assistant content string."""
    client = _get_client()
    if client is None:
        return "[Groq API key not configured — stub response]"

    response = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        temperature=0.3,
        max_tokens=max_tokens,
    )
    return response.choices[0].message.content.strip()


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def polish_text(raw_text: str) -> str:
    """
    Correct spelling, fix OCR artefacts, restore formatting.
    Returns the polished text as clean markdown-friendly prose.
    """
    if not raw_text.strip():
        return raw_text

    system = (
        "You are an expert proofreader and document editor. "
        "The user will provide raw text extracted from a document by OCR. Your tasks:\n"
        "1. Fix ALL spelling and grammatical errors caused by OCR misreads.\n"
        "2. Restore proper punctuation, capitalisation, and paragraph breaks.\n"
        "3. Preserve headings as markdown headings (## or ###) where they appear.\n"
        "4. Preserve lists as markdown bullet or numbered lists where they appear.\n"
        "5. Keep ALL original content — do NOT remove or summarise anything.\n"
        "Return only the corrected text in clean markdown format, nothing else."
    )
    return _chat(system, raw_text, max_tokens=4096)


def summarise_text(polished_text: str) -> str:
    """
    Generate a well-structured markdown summary of the document.
    """
    if not polished_text.strip():
        return "No content to summarise."

    system = (
        "You are a professional document analyst. "
        "Read the document text and produce a structured summary using markdown formatting:\n"
        "- Start with a **bold one-line overview** of what the document is about.\n"
        "- Add a '## Key Points' section with a concise bullet list of the main points.\n"
        "- Add a '## Conclusion' section with 1-2 sentences on the main takeaway or outcome.\n"
        "Use clear, professional language. Return only the markdown summary, nothing else."
    )
    return _chat(system, polished_text, max_tokens=1024)


def chat_with_document(document_text: str, conversation_history: list, user_message: str) -> str:
    """
    Answer a user question about the document, given conversation history.
    Always replies in well-formatted markdown.

    conversation_history: list of {"role": "user"|"assistant", "content": str}
    """
    if not GROQ_API_KEY:
        return "[Groq API key not configured — unable to answer questions]"

    client = _get_client()

    system = (
        "You are a helpful, knowledgeable document assistant. "
        "The user has uploaded a document and you have its full text below.\n\n"
        "Rules:\n"
        "- Answer ONLY based on the document content.\n"
        "- If the answer is not in the document, say so clearly.\n"
        "- Format all responses in clean markdown: use **bold** for emphasis, "
        "bullet lists for multiple items, numbered lists for steps, "
        "and `code` for any technical terms or values.\n"
        "- Be concise but complete.\n\n"
        f"--- DOCUMENT TEXT ---\n{document_text}\n--- END DOCUMENT ---"
    )

    messages = [{"role": "system", "content": system}]
    messages.extend(conversation_history)
    messages.append({"role": "user", "content": user_message})

    response = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=messages,
        temperature=0.4,
        max_tokens=1024,
    )
    return response.choices[0].message.content.strip()

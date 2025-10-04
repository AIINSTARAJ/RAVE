# agent.py
import os
import json
import re
from dotenv import load_dotenv
from langchain_google_genai import GoogleGenerativeAI
from langchain.prompts import PromptTemplate

load_dotenv()

google_api_key = os.environ.get('GOOGLE_API_KEY')

rave = os.environ.get('RAVE')

llm = GoogleGenerativeAI(model="gemini-2.0-flash", temperature=0.1, google_api_key=google_api_key)

model = GoogleGenerativeAI(model="gemini-2.0-flash", temperature=0.5, google_api_key=rave)


def detect_lang(text: str):
    """
    Auto Detects Language of a Subtitle File
    """
    snippet = text.strip()[:8000]

    Template = """
        Detect the language of this subtitle text {snippet}  and return ONLY a valid JSON:
        FORMAT:
            {{"lang":"<lang>","confidence":<0-1>}}
        SAMPLE OUTPUT;
            {{"lang":"English","confidence": 0.7}}
    """
    prompt = PromptTemplate(
        input_variables=["snippet"],
        template= Template
    )
    prompt = prompt.format(snippet=snippet)


    try:
        resp = llm.invoke(prompt).replace("```json","").replace("```","")

        resp = json.loads(resp)

        lang = resp['lang']
        conf = resp["confidence"]

        return lang, conf
    
    except Exception:
        pass
    
    return "auto", 0.0


TransTemplate = PromptTemplate(
    input_variables=["src", "dst", "content"],
    template=("""
        You are a Subtitle Translation Agent.
        Task:
            - Translate the entire subtitle file contents provided below from SOURCE to TARGET.
            - SOURCE: {src}  (if SOURCE is 'auto', detect the source language automatically)
            - TARGET: {dst}
        Requirements (do exactly this):
            1) Preserve everything except the visible spoken text: timestamps, cue order, styling/ASS tags, HTML tags, speaker labels, and line breaks must remain exactly in place.
            2) Do NOT change timestamps or cue ordering.
            3) Return ONLY the translated subtitle file content — no explanations, no JSON, no code fences, no extra text.
        Input file contents: {content}. Now RETURN ONLY the translated subtitle file contents.
    """
    )
)

def translate(path: str, src: str, dst: str, out_dir: str) -> str:
    """
    Translates a Subtitle File.
    """
    with open(path, "r", encoding="utf-8", errors="ignore") as file:
        content = file.read()

    prompt = TransTemplate.format(src=src, dst=dst, content=content)
    response = model.invoke(prompt)

    out = response.replace("```", "").strip()

    base = os.path.splitext(os.path.basename(path))[0]
    ext = os.path.splitext(path)[1] or ".srt"
    output_name = f"{base}_translated_{dst}{ext}"
    out_path = os.path.join(out_dir, output_name)

    with open(out_path, "w", encoding="utf-8") as f:
        f.write(out if out.endswith("\n") else out + "\n")

    return output_name

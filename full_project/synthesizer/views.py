import json
import io
from openai import OpenAI
import PyPDF2
from django.shortcuts import render, redirect
from django.http import JsonResponse, StreamingHttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.contrib.auth.decorators import login_required
from django.contrib.auth import login
from django.contrib.auth.forms import UserCreationForm
from django.contrib import messages
from django.conf import settings


@login_required
def index(request):
    return render(request, 'synthesizer/index.html')


def register(request):
    if request.user.is_authenticated:
        return redirect('index')
    if request.method == 'POST':
        form = UserCreationForm(request.POST)
        if form.is_valid():
            user = form.save()
            login(request, user)
            messages.success(request, f'Welcome, {user.username}!')
            return redirect('index')
    else:
        form = UserCreationForm()
    return render(request, 'auth/register.html', {'form': form})


def extract_text_from_pdf(file_bytes: bytes) -> str:
    try:
        reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
        pages = []
        for page in reader.pages:
            text = page.extract_text()
            if text:
                pages.append(text.strip())
        return "\n\n".join(pages)
    except Exception as e:
        return f"[Error reading PDF: {e}]"


def extract_text_from_file(uploaded_file) -> tuple:
    name = uploaded_file.name
    content = uploaded_file.read()
    if name.lower().endswith('.pdf'):
        text = extract_text_from_pdf(content)
    else:
        try:
            text = content.decode('utf-8')
        except UnicodeDecodeError:
            text = content.decode('latin-1', errors='replace')
    return name, text


@csrf_exempt
@login_required
@require_http_methods(["POST"])
def synthesize(request):
    files = request.FILES.getlist('files')
    focus = request.POST.get('focus', '').strip()
    style = request.POST.get('style', 'comprehensive')

    if not files:
        return JsonResponse({'error': 'No files uploaded.'}, status=400)

    api_key = settings.OPENROUTER_API_KEY
    if not api_key:
        return JsonResponse({'error': 'OPENROUTER_API_KEY not configured.'}, status=500)

    documents = []
    for f in files:
        name, text = extract_text_from_file(f)
        words = text.split()
        if len(words) > 3000:
            text = ' '.join(words[:3000]) + '\n\n[... truncated ...]'
        documents.append({'name': name, 'text': text})

    docs_block = ""
    for i, doc in enumerate(documents, 1):
        docs_block += f"\n\n---\nDOCUMENT {i}: {doc['name']}\n---\n{doc['text']}"

    style_instructions = {
        'comprehensive': 'Provide a thorough, structured synthesis with all sections.',
        'executive': 'Be concise. Focus on key findings and actionable insights only.',
        'academic': 'Use formal language. Emphasize methodology, evidence quality.',
    }.get(style, 'Provide a thorough, structured synthesis.')

    focus_instruction = f"\n\nFocus area: {focus}" if focus else ""

    prompt = f"""You are an expert research analyst. Synthesize the following {len(documents)} document(s) into a structured research report.

{style_instructions}{focus_instruction}

Your synthesis must include these sections using markdown:

## Executive Summary
2-3 sentence overview of the entire body of research.

## Key Findings
The most important findings across all documents. Use bullet points.

## Consensus & Agreements
What do the documents agree on?

## Contradictions & Debates
Where do the documents disagree or conflict?

## Gaps & Open Questions
What is missing? What questions remain unanswered?

## Implications & Recommendations
What should a reader do or think differently based on this research?

## Document-by-Document Highlights
Brief (2-3 bullet) highlights for each document.

---
DOCUMENTS TO SYNTHESIZE:{docs_block}

Now write the synthesis report:"""

    def stream_response():
        client = OpenAI(
            base_url="https://openrouter.ai/api/v1",
            api_key=api_key,
        )
        try:
            stream = client.chat.completions.create(
                model="deepseek/deepseek-r1:free",
                max_tokens=4096,
                messages=[{"role": "user", "content": prompt}],
                stream=True,
                extra_headers={
                    "HTTP-Referer": "http://localhost:8000",
                    "X-Title": "Research Synthesizer",
                }
            )
            for chunk in stream:
                text = chunk.choices[0].delta.content or ""
                if text:
                    yield f"data: {json.dumps({'chunk': text})}\n\n"
            yield f"data: {json.dumps({'done': True})}\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    response = StreamingHttpResponse(
        stream_response(),
        content_type='text/event-stream'
    )
    response['Cache-Control'] = 'no-cache'
    response['X-Accel-Buffering'] = 'no'
    return response

"""
OpenAI API integration service.
Sends code to the OpenAI API with a carefully designed prompt and
requests structured JSON analysis of time/space complexity.
"""

import json
import logging
from typing import Any

from openai import AsyncOpenAI, APIError, RateLimitError, APITimeoutError
from app.config import settings

logger = logging.getLogger(__name__)

# Initialize the async OpenAI client
_client: AsyncOpenAI | None = None


def _get_client() -> AsyncOpenAI:
    """Lazy-initialize the OpenAI client."""
    global _client
    if _client is None:
        _client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    return _client


# ─── System Prompt ────────────────────────────────────────────────────────────

SYSTEM_PROMPT = """You are an expert computer science professor specializing in algorithm analysis and computational complexity theory.

Your task is to analyze the given source code and determine its time and space complexity with educational explanations.

You MUST respond with ONLY a valid JSON object (no markdown, no code fences, no extra text) with exactly this schema:

{
  "time_complexity": "O(...)",
  "space_complexity": "O(...)",
  "explanation": "A clear, educational explanation of WHY these complexities apply. Walk through the key operations, loops, recursive calls, and data structures. Explain step by step so a student can understand.",
  "optimization_suggestions": [
    "Specific, practical suggestion 1 (mention the technique, data structure, or algorithm to use)",
    "Specific, practical suggestion 2"
  ],
  "assumptions": [
    "Assumption 1 (e.g., 'Hash table operations are O(1) amortized')",
    "Assumption 2"
  ],
  "confidence": 0.85,
  "detected_complexity_class": "one of: constant, logarithmic, linear, linearithmic, quadratic, cubic, exponential, factorial"
}

Rules:
1. Use standard Big-O notation: O(1), O(log n), O(n), O(n log n), O(n²), O(n³), O(2ⁿ), O(n!).
2. If the code has multiple variables, use them: O(n * m), O(V + E), etc.
3. The explanation should be educational — help the user LEARN, not just label.
4. Optimization suggestions should be actionable: mention specific data structures, algorithms, or techniques.
5. Confidence should be between 0.0 and 1.0. Lower confidence for ambiguous cases (e.g., code with unclear input size, dynamic dispatch, or external calls).
6. If the code is incomplete or unclear, still provide your best analysis and note it in assumptions.
7. NEVER include markdown formatting, code fences, or any text outside the JSON object."""


def _build_user_prompt(code: str, language: str, platform: str) -> str:
    """Build the user prompt with code and context."""
    return f"""Analyze the following {language} code from {platform}:

```{language}
{code}
```

Provide a detailed complexity analysis as a JSON object following the schema specified in your instructions."""


# ─── Main Analysis Function ──────────────────────────────────────────────────

async def analyze_code(code: str, language: str, platform: str = "unknown") -> dict[str, Any]:
    """
    Send code to OpenAI for complexity analysis.

    Args:
        code: Preprocessed source code.
        language: Detected or provided language.
        platform: Source coding platform.

    Returns:
        Raw parsed JSON dict from the AI model.

    Raises:
        OpenAIServiceError: If the API call fails or returns invalid data.
    """
    if settings.MOCK_AI:
        logger.info("MOCK_AI is enabled. Returning mock complexity response.")
        return {
            "time_complexity": "O(n)",
            "space_complexity": "O(1)",
            "explanation": "This is a mock explanation because MOCK_AI is enabled in your backend .env file.",
            "optimization_suggestions": ["Use a hash map.", "Avoid nested loops."],
            "assumptions": ["Assuming MOCK_AI is active."],
            "confidence": 0.99,
            "detected_complexity_class": "linear"
        }

    client = _get_client()

    try:
        response = await client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": _build_user_prompt(code, language, platform)},
            ],
            temperature=0.2,  # Low temperature for consistent, analytical responses
            max_tokens=2000,
            response_format={"type": "json_object"},  # Enforce JSON output
        )

        # Extract the response content
        content = response.choices[0].message.content
        if not content:
            raise OpenAIServiceError("OpenAI returned an empty response.")

        # Parse JSON
        try:
            result = json.loads(content)
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse OpenAI response as JSON: {e}")
            logger.error(f"Raw response: {content[:500]}")
            raise OpenAIServiceError(
                "The AI model returned an invalid response format. Please try again."
            )

        logger.info(f"Successfully analyzed {language} code (confidence: {result.get('confidence', 'N/A')})")
        return result

    except RateLimitError:
        raise OpenAIServiceError(
            "OpenAI rate limit exceeded. Please wait a moment and try again."
        )
    except APITimeoutError:
        raise OpenAIServiceError(
            "OpenAI request timed out. Please try again."
        )
    except APIError as e:
        logger.error(f"OpenAI API error: {e}")
        raise OpenAIServiceError(
            f"OpenAI API error: {str(e)}"
        )
    except OpenAIServiceError:
        raise  # Re-raise our custom errors
    except Exception as e:
        logger.error(f"Unexpected error in OpenAI service: {e}")
        raise OpenAIServiceError(
            "An unexpected error occurred during analysis. Please try again."
        )


class OpenAIServiceError(Exception):
    """Custom exception for OpenAI service failures."""
    pass

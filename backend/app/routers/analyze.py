"""
Analysis router — handles the POST /analyze endpoint.
Orchestrates the full pipeline: validate → preprocess → AI analyze → parse → graph data.
"""

import logging
from fastapi import APIRouter, HTTPException

from app.config import settings
from app.models import AnalyzeRequest, AnalyzeResponse, ErrorResponse
from app.utils.validators import (
    validate_code_content,
    validate_language,
    validate_platform,
    validate_extraction_mode,
)
from app.services.preprocessor import preprocess_code
from app.services.openai_service import analyze_code, OpenAIServiceError
from app.services.parser import validate_and_parse, ParserError
from app.services.graph_data import generate_complexity_curves
from app.services.ast_analyzer import analyze_ast
from app.services.pattern_detector import detect_patterns

logger = logging.getLogger(__name__)

router = APIRouter()


def _generate_mock_analysis(code: str, language: str) -> dict:
    """Generate high-quality simulated complexity analysis locally when MOCK_AI=True."""
    code_lower = code.lower()
    
    if "for" in code_lower and (code_lower.count("for") >= 2 or code_lower.count("while") >= 2):
        time_comp = "O(n²)"
        space_comp = "O(1)"
        explanation = "The algorithm utilizes nested loops to iterate through the input set, resulting in quadratic time complexity. No auxiliary structures scale with the input."
        suggestions = [
            "Use a hash map to map lookup targets and reduce time complexity to O(n).",
            "If applicable, sort the input first and apply a two-pointer approach to achieve O(n log n)."
        ]
        assumptions = ["Outer and inner loops both iterate up to n."]
        cls = "quadratic"
    elif "mid" in code_lower or "binary" in code_lower or ("left" in code_lower and "right" in code_lower and "/" in code_lower):
        time_comp = "O(log n)"
        space_comp = "O(1)"
        explanation = "The code divides the active search segment in half with each iteration, characteristic of binary search, executing in logarithmic time."
        suggestions = ["Ensure the input elements are sorted before processing."]
        assumptions = ["The search range is halved on each step."]
        cls = "logarithmic"
    elif "for" in code_lower or "while" in code_lower:
        time_comp = "O(n)"
        space_comp = "O(n)" if ("append" in code_lower or "push" in code_lower or "map" in code_lower or "list" in code_lower) else "O(1)"
        explanation = "The code uses a single iteration loop over the collection size of n, resulting in linear O(n) execution time."
        suggestions = ["Your algorithm is running in optimal time complexity for collection traversal."]
        assumptions = ["Each operation inside the loop takes O(1) time."]
        cls = "linear"
    else:
        time_comp = "O(1)"
        space_comp = "O(1)"
        explanation = "The code contains sequential steps with no loops or recursion. Operations complete in constant execution steps."
        suggestions = ["The code runs in optimal O(1) complexity."]
        assumptions = ["No library functions with internal loops are called."]
        cls = "constant"

    return {
        "time_complexity": time_comp,
        "space_complexity": space_comp,
        "explanation": explanation,
        "optimization_suggestions": suggestions,
        "assumptions": assumptions,
        "confidence": 0.99,
        "detected_complexity_class": cls
    }


@router.post(
    "/analyze",
    response_model=AnalyzeResponse,
    responses={
        400: {"model": ErrorResponse, "description": "Invalid input"},
        500: {"model": ErrorResponse, "description": "Analysis failed"},
        503: {"model": ErrorResponse, "description": "AI service unavailable"},
    },
    summary="Analyze code complexity",
    description="Accepts source code and returns time/space complexity analysis with explanations and graph data.",
)
async def analyze_endpoint(request: AnalyzeRequest):
    """
    Full analysis pipeline:
    1. Validate input
    2. Preprocess code
    3. Send to OpenAI (or run mock analysis if MOCK_AI=True)
    4. Parse and validate response
    5. Generate graph data
    6. Return structured result
    """

    # ── Step 1: Validate input ──
    is_valid, error_msg = validate_code_content(request.code)
    if not is_valid:
        logger.warning(f"Analysis validation failed: {error_msg}. Raw code len={len(request.code)}")
        raise HTTPException(status_code=400, detail=error_msg)

    extraction_mode = validate_extraction_mode(request.extraction_mode)
    platform = validate_platform(request.source_platform)
    language_hint = validate_language(request.language)

    # ── Step 2: Preprocess code ──
    try:
        cleaned_code, detected_language = preprocess_code(request.code, language_hint)
    except Exception as e:
        logger.error(f"Preprocessing failed: {e}")
        raise HTTPException(status_code=400, detail="Failed to preprocess the code.")

    # ── Step 3: Run analysis ──
    if settings.MOCK_AI:
        logger.info("MOCK_AI=True: Bypassing OpenAI API and executing local mock analysis.")
        raw_result = _generate_mock_analysis(cleaned_code, detected_language)
    else:
        try:
            raw_result = await analyze_code(cleaned_code, detected_language, platform)
        except OpenAIServiceError as e:
            logger.error(f"OpenAI service error: {e}")
            raise HTTPException(status_code=503, detail=str(e))
        except Exception as e:
            logger.error(f"Unexpected analysis error: {e}")
            raise HTTPException(
                status_code=500,
                detail="An unexpected error occurred during analysis. Please try again.",
            )

    # ── Step 4: Parse and validate response ──
    try:
        parsed = validate_and_parse(raw_result)
    except ParserError as e:
        logger.error(f"Parser error: {e}")
        raise HTTPException(
            status_code=500,
            detail="Failed to parse the analysis response. Please try again.",
        )

    # ── Step 5: Generate graph data ──
    complexity_class = parsed.get("detected_complexity_class", "linear")
    curve_data = generate_complexity_curves(
        complexity_class=complexity_class,
        time_complexity_label=parsed["time_complexity"],
    )

    # ── Step 5.5: Run Offline AST Analysis ──
    ast_data = analyze_ast(cleaned_code, detected_language)
    ast_metrics = ast_data.get("metrics")
    
    heatmap_nodes = []
    detected_patterns = []
    
    if ast_metrics:
        heatmap_nodes = ast_metrics.get("heatmap_nodes", [])
        detected_patterns = detect_patterns(ast_metrics)

    # ── Step 6: Build and return response ──
    response = AnalyzeResponse(
        time_complexity=parsed["time_complexity"],
        space_complexity=parsed["space_complexity"],
        explanation=parsed["explanation"],
        optimization_suggestions=parsed.get("optimization_suggestions", []),
        assumptions=parsed.get("assumptions", []),
        confidence=parsed.get("confidence", 0.7),
        complexity_curve_data=curve_data,
        language=detected_language,
        extraction_mode=extraction_mode,
        ast_metrics=ast_metrics,
        detected_patterns=detected_patterns,
        heatmap_nodes=heatmap_nodes,
    )

    logger.info(
        f"Analysis complete: {response.time_complexity} time, "
        f"{response.space_complexity} space, "
        f"lang={detected_language}, confidence={response.confidence}"
    )

    return response

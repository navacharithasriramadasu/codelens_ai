"""
Pydantic models for API request/response schemas.
Defines the contract between the Chrome extension and the FastAPI backend.
"""

from __future__ import annotations
from typing import Optional
from pydantic import BaseModel, Field


# ─── Request Models ───────────────────────────────────────────────────────────

class AnalyzeRequest(BaseModel):
    """Request body for the POST /analyze endpoint."""

    code: str = Field(
        ...,
        min_length=1,
        description="The source code to analyze."
    )
    language: Optional[str] = Field(
        default=None,
        description="Programming language (e.g., 'python', 'javascript'). Auto-detected if omitted."
    )
    source_platform: Optional[str] = Field(
        default="unknown",
        description="Coding platform: leetcode, hackerrank, codechef, codeforces, or unknown."
    )
    extraction_mode: Optional[str] = Field(
        default="dom",
        description="How the code was extracted: 'dom' or 'ocr'."
    )
    metadata: Optional[dict] = Field(
        default=None,
        description="Optional metadata like problem title, filename, or URL."
    )


# ─── Response Models ──────────────────────────────────────────────────────────

class ReferenceCurve(BaseModel):
    """A single reference complexity curve for chart rendering."""

    label: str = Field(..., description="Curve label, e.g., 'O(n)', 'O(n²)'")
    values: list[float] = Field(..., description="Y-values corresponding to input_sizes")


class ComplexityCurveData(BaseModel):
    """Data for rendering complexity comparison charts."""

    input_sizes: list[int] = Field(
        ...,
        description="X-axis values: input sizes like [1, 5, 10, 50, 100, ...]"
    )
    user_curve: ReferenceCurve = Field(
        ...,
        description="The detected complexity curve for the user's code"
    )
    reference_curves: list[ReferenceCurve] = Field(
        ...,
        description="Standard complexity curves for visual comparison"
    )


class AnalyzeResponse(BaseModel):
    """Structured response returned by the analysis endpoint."""

    time_complexity: str = Field(
        ...,
        description="Big-O time complexity, e.g., 'O(n log n)'"
    )
    space_complexity: str = Field(
        ...,
        description="Big-O space complexity, e.g., 'O(n)'"
    )
    explanation: str = Field(
        ...,
        description="Clear, educational explanation of why these complexities apply."
    )
    optimization_suggestions: list[str] = Field(
        default_factory=list,
        description="Practical suggestions to optimize the code."
    )
    assumptions: list[str] = Field(
        default_factory=list,
        description="Assumptions made during analysis (e.g., 'hash map lookups are O(1)')."
    )
    confidence: float = Field(
        default=0.8,
        ge=0.0,
        le=1.0,
        description="Confidence score from 0.0 to 1.0."
    )
    complexity_curve_data: Optional[ComplexityCurveData] = Field(
        default=None,
        description="Chart-ready data for complexity visualization."
    )
    language: str = Field(
        ...,
        description="Detected or provided programming language."
    )
    extraction_mode: str = Field(
        default="dom",
        description="How the code was extracted: 'dom' or 'ocr'."
    )
    ast_metrics: Optional[dict] = Field(
        default=None,
        description="Offline AST parsing metrics (loop depth, variables, etc.)."
    )
    detected_patterns: list[dict] = Field(
        default_factory=list,
        description="Algorithmic patterns detected without LLM."
    )
    heatmap_nodes: list[dict] = Field(
        default_factory=list,
        description="Line-by-line cost mappings for the Code Heatmap."
    )


class ErrorResponse(BaseModel):
    """Standard error response format."""

    error: str = Field(..., description="Error type identifier.")
    message: str = Field(..., description="Human-readable error message.")
    detail: Optional[str] = Field(
        default=None,
        description="Additional technical detail for debugging."
    )

from typing import Dict, Any, List

def detect_patterns(ast_stats: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Uses the metrics from the AST analyzer to deduce common algorithmic patterns.
    """
    patterns = []
    
    max_depth = ast_stats.get("max_loop_depth", 0)
    recursive_calls = ast_stats.get("recursive_calls", 0)
    
    # 1. Brute Force / O(n^2) Detection
    if max_depth >= 2:
        patterns.append({
            "name": "Nested Loops / Brute Force",
            "confidence": 95,
            "explanation": f"Detected {max_depth} levels of nested loops, which typically indicates a polynomial O(n^{max_depth}) time complexity.",
            "use_cases": ["Matrix Traversal", "Brute Force Searches"]
        })
        
    # 2. Recursion
    if recursive_calls > 0:
        patterns.append({
            "name": "Recursion",
            "confidence": 100,
            "explanation": "Detected a function calling itself. This is the foundation for Divide & Conquer, DFS, or Backtracking.",
            "use_cases": ["Tree Traversal", "Graph Traversal", "Divide and Conquer"]
        })
        
    # 3. Linear Scan
    if max_depth == 1 and recursive_calls == 0:
        patterns.append({
            "name": "Linear Scan / Single Pass",
            "confidence": 85,
            "explanation": "Detected a single loop iterating through a collection.",
            "use_cases": ["Array Iteration", "Counting", "Sliding Window Base"]
        })
        
    return patterns

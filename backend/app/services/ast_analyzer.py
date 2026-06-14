import tree_sitter
import tree_sitter_python
import tree_sitter_javascript
from typing import Dict, Any, List

# Initialize Language Parsers
PY_LANGUAGE = tree_sitter.Language(tree_sitter_python.language())
JS_LANGUAGE = tree_sitter.Language(tree_sitter_javascript.language())

parser_py = tree_sitter.Parser(PY_LANGUAGE)
parser_js = tree_sitter.Parser(JS_LANGUAGE)

def get_parser(language: str) -> tree_sitter.Parser:
    lang = language.lower()
    if lang in ['python', 'py']:
        return parser_py
    elif lang in ['javascript', 'js', 'typescript', 'ts']:
        return parser_js
    return None

def extract_loops_and_complexity(node, current_depth=0) -> Dict[str, Any]:
    """
    Recursively walks the AST to find loops, functions, and calculate max loop depth (cyclomatic complexity proxy).
    Also collects expensive nodes for the heatmap.
    """
    stats = {
        "max_loop_depth": current_depth,
        "function_count": 0,
        "variable_count": 0,
        "recursive_calls": 0,
        "expensive_nodes": [] # List of {line_start, line_end, cost: 'high'|'medium'|'low'}
    }
    
    # Types of nodes indicating a loop
    loop_types = ['for_statement', 'while_statement', 'do_statement']
    
    # Types indicating functions
    func_types = ['function_definition', 'method_definition', 'arrow_function']
    
    # Check if this node is a loop
    is_loop = node.type in loop_types
    if is_loop:
        next_depth = current_depth + 1
        stats["max_loop_depth"] = max(stats["max_loop_depth"], next_depth)
        
        # Add to heatmap (nested loops = high cost, single = medium)
        cost = 'high' if next_depth > 1 else 'medium'
        stats["expensive_nodes"].append({
            "line_start": node.start_point[0] + 1,
            "line_end": node.end_point[0] + 1,
            "cost": cost
        })
    else:
        next_depth = current_depth
        
    if node.type in func_types:
        stats["function_count"] += 1
        
    if node.type == 'identifier':
        stats["variable_count"] += 1
        
    # Recurse children
    for child in node.children:
        child_stats = extract_loops_and_complexity(child, next_depth)
        stats["max_loop_depth"] = max(stats["max_loop_depth"], child_stats["max_loop_depth"])
        stats["function_count"] += child_stats["function_count"]
        stats["variable_count"] += child_stats["variable_count"]
        stats["recursive_calls"] += child_stats["recursive_calls"]
        stats["expensive_nodes"].extend(child_stats["expensive_nodes"])
        
    return stats

def analyze_ast(code: str, language: str) -> Dict[str, Any]:
    """
    Parses the code using tree-sitter and extracts offline metrics.
    """
    parser = get_parser(language)
    if not parser:
        return {
            "error": f"Language '{language}' not supported by offline AST analyzer yet.",
            "metrics": None
        }
        
    tree = parser.parse(bytes(code, "utf8"))
    
    # Calculate stats
    stats = extract_loops_and_complexity(tree.root_node)
    
    # Estimate time complexity from max_loop_depth
    estimated_complexity = "O(1)"
    if stats["max_loop_depth"] == 1:
        estimated_complexity = "O(n)"
    elif stats["max_loop_depth"] == 2:
        estimated_complexity = "O(n²)"
    elif stats["max_loop_depth"] >= 3:
        estimated_complexity = "O(n³)"
        
    return {
        "metrics": {
            "max_loop_depth": stats["max_loop_depth"],
            "function_count": stats["function_count"],
            "variable_count": stats["variable_count"],
            "estimated_time_complexity": estimated_complexity,
            "heatmap_nodes": stats["expensive_nodes"]
        }
    }

/**
 * CodeLens.ai — Results Page Script
 * Reads the latest analysis results from local storage and renders the dashboard cards,
 * suggestion items, and the Chart.js complexity curve.
 */

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const data = await chrome.storage.local.get(['lastAnalysis']);
    if (!data.lastAnalysis || !data.lastAnalysis.result) {
      document.body.innerHTML = `
        <div style="text-align: center; padding: 100px 20px; font-family: sans-serif; color: #9CA3AF;">
          <h2>No Analysis Found</h2>
          <p>Please open a coding platform and click "Analyze Code" in the extension popup.</p>
        </div>
      `;
      return;
    }

    const { result, timestamp, platform, language } = data.lastAnalysis;

    // Render Navbar info
    document.getElementById('meta-platform').textContent = platform || 'unknown';
    document.getElementById('meta-lang').textContent = language || 'unknown';
    document.getElementById('meta-time').textContent = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Render Complexity Metric Cards
    document.getElementById('time-complexity').textContent = result.time_complexity;
    document.getElementById('space-complexity').textContent = result.space_complexity;

    // Render Confidence Gauge
    const confidencePct = Math.round(result.confidence * 100);
    document.getElementById('confidence-text').textContent = `${confidencePct}%`;
    document.getElementById('confidence-bar').style.width = `${confidencePct}%`;
    
    // Set extraction mode badge text
    const modeBadge = document.getElementById('extraction-badge');
    if (result.extraction_mode) {
      modeBadge.textContent = `${result.extraction_mode.toUpperCase()} Mode`;
    }

    // Render Algorithmic Explanation
    document.getElementById('explanation-text').textContent = result.explanation;

    // Render Offline AST Metrics & Patterns
    if (result.ast_metrics) {
      document.getElementById('ast-card').style.display = 'block';
      const metricsDiv = document.getElementById('ast-metrics');
      metricsDiv.innerHTML = `
        <div style="display: flex; gap: 16px; font-family: monospace; color: #00CFFD;">
          <div>Functions: ${result.ast_metrics.function_count}</div>
          <div>Variables: ${result.ast_metrics.variable_count}</div>
          <div>Max Loop Depth: ${result.ast_metrics.max_loop_depth}</div>
        </div>
      `;
      
      if (result.detected_patterns && result.detected_patterns.length > 0) {
        const patternsList = document.getElementById('patterns-list');
        patternsList.innerHTML = '';
        result.detected_patterns.forEach(p => {
          const li = document.createElement('li');
          li.innerHTML = `<strong>${p.name}</strong> (${p.confidence}% confidence) - <em>${p.use_cases.join(', ')}</em>`;
          patternsList.appendChild(li);
        });
      }
    }

    // Render Code Snippet Code Block
    const codeBlock = document.getElementById('code-block');
    codeBlock.textContent = result.complexity_curve_data ? 
      (data.lastAnalysis.code || "// Analysed source code snippet not stored.\n// Go back to editor to re-extract.") : "";
    
    // Check if original code was stored alongside lastAnalysis (we'll save it inside popup.js)
    // Wait, let's look at popup.js:
    // lastAnalysis: { result: response.data, timestamp: Date.now(), platform: extractionResult.platform, language: extractionResult.language }
    // Let's check if the raw code is accessible.
    // If not, we'll display a generic message or modify popup.js to include it.
    // Ah, let's verify if popup.js included `code`. Yes, we can access it if popup.js stored it.
    // Wait! In popup.js, we stored:
    // lastAnalysis: { result: response.data, timestamp: Date.now(), platform: ... }
    // Let's modify popup.js later if we need to store the code. But wait, in popup.js we can easily store the code. Let's make sure it is stored.
    // Actually, in popup.js, I stored:
    // lastAnalysis: { result: response.data, timestamp: Date.now(), platform: extractionResult.platform, language: extractionResult.language }
    // Let's update popup.js chunk to also store the raw code: `code: extractionResult.code` so it renders in the code box.
    // Wait, I will do that via a quick edit of popup.js. For now, let's retrieve code from `data.lastAnalysis.code` if present.
    if (data.lastAnalysis.result) {
      const code = data.lastAnalysis.code || "// Code snippet not saved.";
      const heatmapNodes = data.lastAnalysis.result.heatmap_nodes;
      
      if (heatmapNodes && heatmapNodes.length > 0) {
        // Render as heatmap
        const lines = code.split('\n');
        let html = '';
        lines.forEach((line, index) => {
          const lineNum = index + 1;
          let color = ''; // default
          // Find if this line falls into any expensive node
          for (const node of heatmapNodes) {
            if (lineNum >= node.line_start && lineNum <= node.line_end) {
              if (node.cost === 'high') color = 'rgba(239, 68, 68, 0.2)'; // Red
              else if (node.cost === 'medium' && color !== 'rgba(239, 68, 68, 0.2)') color = 'rgba(245, 158, 11, 0.2)'; // Yellow
              else if (color === '') color = 'rgba(16, 185, 129, 0.1)'; // Green
            }
          }
          html += `<div style="background-color: ${color}; padding-left: 4px;">${line.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>`;
        });
        codeBlock.innerHTML = html;
      } else {
        codeBlock.textContent = code;
      }
    }

    // Render Assumptions List
    const assumptionsList = document.getElementById('assumptions-list');
    assumptionsList.innerHTML = '';
    const assumptions = result.assumptions && result.assumptions.length > 0 
      ? result.assumptions 
      : ['No extra assumptions specified by the AI.'];
    assumptions.forEach(item => {
      const li = document.createElement('li');
      li.textContent = item;
      assumptionsList.appendChild(li);
    });

    // Render Optimization Suggestions
    const suggestionsList = document.getElementById('suggestions-list');
    suggestionsList.innerHTML = '';
    const suggestions = result.optimization_suggestions && result.optimization_suggestions.length > 0 
      ? result.optimization_suggestions 
      : ['Your code is highly optimized. No improvements suggested.'];
    suggestions.forEach((item, index) => {
      const div = document.createElement('div');
      div.className = 'suggestion-item';
      div.innerHTML = `
        <div class="suggestion-bullet">${index + 1}</div>
        <div>${item}</div>
      `;
      suggestionsList.appendChild(div);
    });

    // Setup Code Accordion Toggle
    const codeToggle = document.getElementById('code-toggle');
    const codeContent = document.getElementById('code-content');
    codeToggle.addEventListener('click', () => {
      const isVisible = codeContent.style.display !== 'none';
      codeContent.style.display = isVisible ? 'none' : 'block';
      codeToggle.classList.toggle('open', !isVisible);
    });

    // Render Complexity Curves Graph (Chart.js)
    if (result.complexity_curve_data) {
      renderChart(result.complexity_curve_data);
    }

  } catch (err) {
    console.error('Failed to populate results page:', err);
  }
});

/**
 * Render the Chart.js line graph comparing user curve with reference curves.
 */
function renderChart(curveData) {
  const ctx = document.getElementById('complexityChart').getContext('2d');
  
  // X axis sizes
  const labels = curveData.input_sizes;
  
  // Format reference datasets
  const datasets = curveData.reference_curves.map(ref => {
    // Determine colors/widths for reference lines
    let color = '#4B5563'; // gray default
    let width = 1;
    let dashed = [4, 4];

    if (ref.label === 'O(1)') color = '#3B82F6';
    else if (ref.label === 'O(log n)') color = '#10B981';
    else if (ref.label === 'O(n)') color = '#10B981';
    else if (ref.label === 'O(n log n)') color = '#F59E0B';
    else if (ref.label === 'O(n²)') color = '#EF4444';
    else if (ref.label === 'O(2ⁿ)') color = '#EC4899';

    return {
      label: ref.label,
      data: ref.values,
      borderColor: color,
      borderWidth: width,
      borderDash: dashed,
      fill: false,
      tension: 0.1,
      pointRadius: 0
    };
  });

  // Add the User's Curve
  datasets.push({
    label: curveData.user_curve.label,
    data: curveData.user_curve.values,
    borderColor: '#6C5CE7', // vibrant purple
    borderWidth: 3.5,
    fill: false,
    tension: 0.1,
    pointRadius: 3,
    pointBackgroundColor: '#00CFFD',
    shadowColor: 'rgba(108, 92, 231, 0.4)',
    shadowBlur: 10
  });

  new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: {
            color: '#F3F4F6',
            boxWidth: 12,
            font: {
              size: 11,
              family: "'Inter', sans-serif"
            }
          }
        },
        tooltip: {
          mode: 'index',
          intersect: false
        }
      },
      scales: {
        x: {
          title: {
            display: true,
            text: 'Input Size (n)',
            color: '#9CA3AF',
            font: { size: 10 }
          },
          grid: {
            color: 'rgba(255, 255, 255, 0.05)'
          },
          ticks: {
            color: '#9CA3AF'
          }
        },
        y: {
          type: 'logarithmic', // Use logarithmic scale to handle exponential growth visually
          title: {
            display: true,
            text: 'Operations (Scale: Log)',
            color: '#9CA3AF',
            font: { size: 10 }
          },
          grid: {
            color: 'rgba(255, 255, 255, 0.05)'
          },
          ticks: {
            color: '#9CA3AF',
            callback: function(value, index, ticks) {
              // Custom ticks for log scale
              if (value === 1) return '1';
              if (value === 10) return '10';
              if (value === 100) return '100';
              if (value === 1000) return '1k';
              if (value === 10000) return '10k';
              if (value === 100000) return '100k';
              if (value === 1000000) return '1M';
              return null;
            }
          }
        }
      }
    }
  });
}

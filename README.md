# CodeLens.ai — Next Generation AI Code Intelligence Platform

CodeLens.ai is far more than a simple code explanation wrapper—it is a comprehensive, modular **AI-powered Code Intelligence, Learning, and Optimization Platform**. Designed for Software Engineers, Students, and Technical Recruiters, CodeLens automatically analyzes code from top platforms (LeetCode, HackerRank, Codeforces, etc.) and provides profound algorithmic insights, offline heuristics, and actionable optimization roadmaps.

---

## 🌟 Purpose and Usefulness

Our mission is to shift the paradigm from "AI code generators" to "AI coding tutors." CodeLens.ai provides substantial, objective engineering value by running heavy structural code analysis *before* falling back to generative AI. 

Whether you are preparing for FAANG interviews, participating in hackathons, or reviewing complex enterprise code, CodeLens.ai gives you:
- Instant feedback on algorithm efficiency.
- Deep visibility into computationally expensive operations.
- Historical tracking of your coding improvement over time.
- Offline, privacy-first intelligence metrics.

---

## 🚀 Core Intelligence Engines & Flow

CodeLens operates on a robust, multi-layered architecture where AI serves as an enhancement layer over a powerful foundation of offline deterministic engines.

1. **Extraction Engine (DOM/Chrome Extension)**
   - Automatically detects the coding platform, language, and extracts source code directly from active editor elements (Monaco, CodeMirror).
2. **Static Code Analysis Engine (AST)**
   - Powered by `tree-sitter`, this engine parses code offline to extract core metrics: loop depth, variable count, function instances, and recursive calls—all without LLM dependencies.
3. **Algorithm Pattern Detector**
   - Heuristically identifies established algorithmic paradigms (e.g., *Two-Pointers*, *DFS*, *Brute-Force O(n²)*) by evaluating the AST metrics.
4. **Code Heatmap Visualizer**
   - Maps AST nodes back to exact line numbers, rendering a stunning visual heatmap highlighting the most computationally expensive lines of your code (Red = High Cost, Yellow = Medium, Green = Low).
5. **AI Evaluation & Benchmarking Engine (OpenAI)**
   - Generates precise Big-O Time & Space complexities, underlying constraints, and actionable performance optimization suggestions.
6. **Visualization & Analytics Dashboard**
   - Projects mathematical complexity growth curves ($O(1)$ to $O(2^n)$) on an interactive logarithmic Chart.js graph.
   - Saves a lightweight summary of your submissions in a local **Historical Progress Dashboard** to gamify your learning journey.

---

## 🛠 Features

- **Multi-Platform Support**: Works seamlessly on LeetCode, HackerRank, CodeChef, Codeforces, GeeksforGeeks, and AtCoder.
- **Offline Intelligence First**: Substantial analysis (AST metrics, Pattern Detection, Heatmaps) works instantly offline.
- **Interactive Graphing**: Visualizes your algorithm's growth curve compared to standard mathematical references.
- **Code Heatmap Overlay**: Instantly see which exact lines of your code are creating performance bottlenecks.
- **Historical Tracking**: Extension-native storage tracks your algorithmic progress and previous submission metrics via a premium dashboard UI.
- **Optimization Suggestions**: Practical, actionable tips to drop from $O(n^2)$ down to $O(n \log n)$ or $O(n)$.

---

## 💻 Setup and Run Instructions

CodeLens.ai consists of two decoupled components: a Chrome Extension (Frontend) and a FastAPI server (Backend).

### Running via Docker (Recommended)

To avoid local compilation issues (especially on Windows) with the `tree-sitter` AST parsers, we highly recommend running the backend via Docker.

1. Ensure Docker Desktop is installed and running.
2. Build and start the container:
   ```bash
   docker-compose up --build -d
   ```
3. The API will now be running at `http://127.0.0.1:8000`.

### Running Locally (Without Docker)

Prerequisites: Python 3.10+ and a C compiler (required for building `tree-sitter` language bindings).

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install all dependencies (including FastAPI, Uvicorn, OpenAI, and Tree-sitter):
   ```bash
   pip install -r requirements.txt
   ```
3. Set up environment variables:
   - Copy the example environment file:
     ```bash
     cp .env.example .env
     ```
   - Open `.env` and fill in your OpenAI API Key:
     ```env
     OPENAI_API_KEY=sk-proj-yourOpenAiApiKeyHere
     OPENAI_MODEL=gpt-4o
     ```
4. Start the FastAPI development server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
5. The backend is now live. Verify by opening [http://localhost:8000/health](http://localhost:8000/health).

### 2. Chrome Extension Installation

1. Open Google Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** (toggle in the top-right corner).
3. Click **Load unpacked** (top-left button).
4. Select the `extension/` folder from this repository.
5. CodeLens.ai is now active! Pin it to your Chrome toolbar for easy access.

---

## 🎮 How to Use the Flow

1. **Write Code**: Navigate to any problem on a supported platform (e.g., LeetCode) and write your solution.
2. **Trigger Analysis**: Click the CodeLens.ai extension icon in your toolbar, and click **Analyze Code**.
3. **Extraction & Processing**: 
   - The extension extracts your code and sends it to the FastAPI backend.
   - The backend runs it through the **AST Engine** (for heuristics and heatmaps) and the **AI Engine** (for complexity forecasting).
4. **View Results**: A new **Complexity Report Dashboard** tab opens, showing:
   - Your Time/Space Complexity metrics.
   - The offline AST pattern insights.
   - The interactive Growth Curve Chart.
   - The Code Heatmap, highlighting expensive loops.
5. **Track Progress**: Click **View History** from the popup or dashboard to review your past analyses and track your algorithmic improvements!

---

*CodeLens.ai is actively evolving into the premier code intelligence tool for ambitious developers.*

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const DEFAULT_IMAGE_MODEL = "google/gemma-3-27b-it:free";
const DEFAULT_RECIPE_MODEL = "deepseek/deepseek-chat-v3.1:free";
const MAX_JSON_BYTES = 8 * 1024 * 1024;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp"
};

function loadEnv() {
  const envPath = join(__dirname, ".env");
  if (!existsSync(envPath)) {
    return;
  }

  return readFile(envPath, "utf8").then((content) => {
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match || process.env[match[1]]) {
        continue;
      }
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  });
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function readRequestJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_JSON_BYTES) {
        reject(new Error("이미지 데이터가 너무 큽니다. 더 작은 이미지로 다시 시도하세요."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("요청 JSON을 해석할 수 없습니다."));
      }
    });

    req.on("error", reject);
  });
}

function extractJson(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return JSON.parse(trimmed);
  }

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    return JSON.parse(fenced[1].trim());
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) {
    return JSON.parse(trimmed.slice(start, end + 1));
  }

  throw new Error("모델 응답에서 JSON을 찾을 수 없습니다.");
}

function normalizeAnalysis(parsed) {
  return {
    ingredients: Array.isArray(parsed.ingredients)
      ? parsed.ingredients.map((item) => ({
          name: String(item.name || ""),
          displayName: String(item.displayName || item.name || ""),
          category: String(item.category || "unknown"),
          estimatedQuantity: String(item.estimatedQuantity || "알 수 없음"),
          confidence: Number.isFinite(Number(item.confidence)) ? Number(item.confidence) : 0,
          conditionNote: String(item.conditionNote || "")
        }))
      : [],
    imageAnalysisSummary: String(parsed.imageAnalysisSummary || ""),
    warnings: Array.isArray(parsed.warnings) ? parsed.warnings.map(String) : []
  };
}

function normalizeRecipes(parsed) {
  return {
    recipes: Array.isArray(parsed.recipes)
      ? parsed.recipes.slice(0, 6).map((recipe) => ({
          title: String(recipe.title || "이름 없는 레시피"),
          summary: String(recipe.summary || ""),
          estimatedTimeMinutes: Number.isFinite(Number(recipe.estimatedTimeMinutes))
            ? Number(recipe.estimatedTimeMinutes)
            : 0,
          difficulty: String(recipe.difficulty || "unknown"),
          usedIngredients: Array.isArray(recipe.usedIngredients)
            ? recipe.usedIngredients.map(String)
            : [],
          missingIngredients: Array.isArray(recipe.missingIngredients)
            ? recipe.missingIngredients.map(String)
            : [],
          servings: Number.isFinite(Number(recipe.servings)) ? Number(recipe.servings) : 1,
          steps: Array.isArray(recipe.steps) ? recipe.steps.map(String) : [],
          reason: String(recipe.reason || ""),
          nutritionNote: String(recipe.nutritionNote || ""),
          substitutions: Array.isArray(recipe.substitutions) ? recipe.substitutions.map(String) : [],
          storageTip: String(recipe.storageTip || "")
        }))
      : [],
    globalNotes: Array.isArray(parsed.globalNotes) ? parsed.globalNotes.map(String) : []
  };
}

async function analyzeImage(imageDataUrl) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const imageModel = process.env.OPENROUTER_IMAGE_MODEL || DEFAULT_IMAGE_MODEL;
  if (!apiKey) {
    const error = new Error(".env에 OPENROUTER_API_KEY가 없습니다.");
    error.statusCode = 500;
    throw error;
  }

  if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(imageDataUrl)) {
    const error = new Error("JPG, PNG, WEBP 이미지 data URL만 지원합니다.");
    error.statusCode = 400;
    throw error;
  }

  const prompt = [
    "냉장고 사진 속 식재료를 분석하세요.",
    "반드시 아래 JSON 스키마만 반환하고, 마크다운이나 설명 문장을 추가하지 마세요.",
    "{",
    '  "ingredients": [',
    "    {",
    '      "name": "english_lowercase_name",',
    '      "displayName": "한국어 재료명",',
    '      "category": "vegetable|fruit|protein|dairy|grain|sauce|drink|other",',
    '      "estimatedQuantity": "보이는 범위의 추정 수량",',
    '      "confidence": 0.0,',
    '      "conditionNote": "보관 상태 또는 확인 불가 메모"',
    "    }",
    "  ],",
    '  "imageAnalysisSummary": "전체 요약",',
    '  "warnings": ["불확실성 또는 가림 관련 주의사항"]',
    "}",
    "확실하지 않은 재료는 confidence를 낮게 표시하세요."
  ].join("\n");

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost",
      "X-Title": "Refrigerator 15 Step 1"
    },
    body: JSON.stringify({
      model: imageModel,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageDataUrl } }
          ]
        }
      ],
      temperature: 0,
      max_tokens: 1200
    })
  });

  const responseText = await response.text();
  if (!response.ok) {
    const error = new Error(`OpenRouter API 오류 (${response.status})`);
    error.statusCode = response.status;
    error.details = responseText.slice(0, 600);
    throw error;
  }

  const payload = JSON.parse(responseText);
  const modelText = payload?.choices?.[0]?.message?.content;
  if (!modelText) {
    throw new Error("OpenRouter 응답에 모델 출력이 없습니다.");
  }

  return {
    model: imageModel,
    analysis: normalizeAnalysis(extractJson(modelText)),
    rawModelOutput: modelText
  };
}

async function generateRecipes(input) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const recipeModel = process.env.OPENROUTER_RECIPE_MODEL || DEFAULT_RECIPE_MODEL;
  if (!apiKey) {
    const error = new Error(".env에 OPENROUTER_API_KEY가 없습니다.");
    error.statusCode = 500;
    throw error;
  }

  const ingredients = Array.isArray(input?.ingredients) ? input.ingredients : [];
  if (!ingredients.length) {
    const error = new Error("레시피 생성을 위한 재료 목록이 비어 있습니다.");
    error.statusCode = 400;
    throw error;
  }

  const preferences = input?.preferences || {};
  const prompt = [
    "당신은 냉장고 속 재료를 활용해 현실적인 레시피를 추천하는 요리 도우미입니다.",
    "아래 재료와 사용자 조건을 바탕으로 만들 수 있는 레시피 3개를 추천하세요.",
    "반드시 JSON만 반환하고 마크다운, 주석, 설명 문장을 추가하지 마세요.",
    "",
    "재료 목록:",
    JSON.stringify(ingredients, null, 2),
    "",
    "사용자 조건:",
    JSON.stringify(preferences, null, 2),
    "",
    "규칙:",
    "- 보유 재료를 우선 사용하세요.",
    "- 부족한 재료는 missingIngredients에 따로 적으세요.",
    "- allergies 또는 excludedIngredients에 있는 재료는 사용하지 마세요.",
    "- 조리 단계는 초보자도 따라 할 수 있게 구체적으로 작성하세요.",
    "- 한국어로 답변하세요.",
    "",
    "응답 JSON 스키마:",
    "{",
    '  "recipes": [',
    "    {",
    '      "title": "레시피 이름",',
    '      "summary": "한 줄 설명",',
    '      "estimatedTimeMinutes": 15,',
    '      "difficulty": "easy|medium|hard",',
    '      "usedIngredients": ["보유 재료"],',
    '      "missingIngredients": ["추가 필요 재료"],',
    '      "servings": 1,',
    '      "steps": ["조리 단계"],',
    '      "reason": "추천 이유",',
    '      "nutritionNote": "영양 관련 참고",',
    '      "substitutions": ["대체 재료 팁"],',
    '      "storageTip": "보관 팁"',
    "    }",
    "  ],",
    '  "globalNotes": ["전체 주의사항"]',
    "}"
  ].join("\n");

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost",
      "X-Title": "Refrigerator 15 Step 2"
    },
    body: JSON.stringify({
      model: recipeModel,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
      max_tokens: 2200
    })
  });

  const responseText = await response.text();
  if (!response.ok) {
    const error = new Error(`OpenRouter API 오류 (${response.status})`);
    error.statusCode = response.status;
    error.details = responseText.slice(0, 600);
    throw error;
  }

  const payload = JSON.parse(responseText);
  const modelText = payload?.choices?.[0]?.message?.content;
  if (!modelText) {
    throw new Error("OpenRouter 응답에 모델 출력이 없습니다.");
  }

  return {
    model: recipeModel,
    recommendations: normalizeRecipes(extractJson(modelText)),
    rawModelOutput: modelText
  };
}

async function serveStatic(req, res) {
  const requestUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = requestUrl.pathname === "/" ? "/index.html" : requestUrl.pathname;
  const relativePath = normalize(decodeURIComponent(pathname).replace(/^\/+/, ""));
  if (relativePath.startsWith("..") || relativePath.includes("..\\")) {
    sendJson(res, 400, { error: "잘못된 파일 경로입니다." });
    return;
  }
  const filePath = join(__dirname, "public", relativePath);

  try {
    const body = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[extname(filePath)] || "application/octet-stream"
    });
    res.end(body);
  } catch {
    sendJson(res, 404, { error: "파일을 찾을 수 없습니다." });
  }
}

await loadEnv();

createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/analyze-image") {
      const { imageDataUrl } = await readRequestJson(req);
      const result = await analyzeImage(imageDataUrl);
      sendJson(res, 200, result);
      return;
    }

    if (req.method === "POST" && req.url === "/api/generate-recipes") {
      const input = await readRequestJson(req);
      const result = await generateRecipes(input);
      sendJson(res, 200, result);
      return;
    }

    if (req.method === "GET") {
      await serveStatic(req, res);
      return;
    }

    sendJson(res, 405, { error: "지원하지 않는 메서드입니다." });
  } catch (error) {
    sendJson(res, error.statusCode || 500, {
      error: error.message || "서버 오류가 발생했습니다.",
      details: error.details
    });
  }
}).listen(PORT, () => {
  console.log(`Refrigerator app running at http://localhost:${PORT}`);
});

const imageInput = document.querySelector("#imageInput");
const analyzeButton = document.querySelector("#analyzeButton");
const previewImage = document.querySelector("#previewImage");
const emptyPreview = document.querySelector("#emptyPreview");
const statusBox = document.querySelector("#status");
const resultPanel = document.querySelector("#resultPanel");
const summary = document.querySelector("#summary");
const warnings = document.querySelector("#warnings");
const ingredients = document.querySelector("#ingredients");
const template = document.querySelector("#ingredientTemplate");
const addIngredientButton = document.querySelector("#addIngredientButton");
const saveForStep2Button = document.querySelector("#saveForStep2Button");
const loadStep1Button = document.querySelector("#loadStep1Button");
const recipeIngredientsInput = document.querySelector("#recipeIngredientsInput");
const maxCookingTimeInput = document.querySelector("#maxCookingTimeInput");
const difficultyInput = document.querySelector("#difficultyInput");
const dietaryRestrictionsInput = document.querySelector("#dietaryRestrictionsInput");
const allergiesInput = document.querySelector("#allergiesInput");
const preferredCuisineInput = document.querySelector("#preferredCuisineInput");
const excludedIngredientsInput = document.querySelector("#excludedIngredientsInput");
const generateRecipesButton = document.querySelector("#generateRecipesButton");
const recipeStatus = document.querySelector("#recipeStatus");
const recipeResultPanel = document.querySelector("#recipeResultPanel");
const recipeNotes = document.querySelector("#recipeNotes");
const recipes = document.querySelector("#recipes");
const recipeTemplate = document.querySelector("#recipeTemplate");
const profileNicknameInput = document.querySelector("#profileNicknameInput");
const profileFavoriteCuisinesInput = document.querySelector("#profileFavoriteCuisinesInput");
const profileAllergiesInput = document.querySelector("#profileAllergiesInput");
const profileDietaryRestrictionsInput = document.querySelector("#profileDietaryRestrictionsInput");
const profileMaxCookingTimeInput = document.querySelector("#profileMaxCookingTimeInput");
const profileDifficultyInput = document.querySelector("#profileDifficultyInput");
const profileExcludedIngredientsInput = document.querySelector("#profileExcludedIngredientsInput");
const saveProfileButton = document.querySelector("#saveProfileButton");
const applyProfileButton = document.querySelector("#applyProfileButton");
const profileStatus = document.querySelector("#profileStatus");
const savedSearchInput = document.querySelector("#savedSearchInput");
const savedMaxTimeInput = document.querySelector("#savedMaxTimeInput");
const savedDifficultyInput = document.querySelector("#savedDifficultyInput");
const savedIngredientInput = document.querySelector("#savedIngredientInput");
const savedFavoriteOnlyInput = document.querySelector("#savedFavoriteOnlyInput");
const savedRecipes = document.querySelector("#savedRecipes");
const savedRecipesStatus = document.querySelector("#savedRecipesStatus");

let imageDataUrl = "";
let latestRecipeSourceIngredients = [];
const PROFILE_STORAGE_KEY = "refrigerator15Profile";
const SAVED_RECIPES_STORAGE_KEY = "refrigerator15SavedRecipes";

function setStatus(message, type = "") {
  statusBox.textContent = message;
  statusBox.className = `status ${type}`.trim();
}

function setRecipeStatus(message, type = "") {
  recipeStatus.textContent = message;
  recipeStatus.className = `status ${type}`.trim();
}

function setProfileStatus(message, type = "") {
  profileStatus.textContent = message;
  profileStatus.className = `status ${type}`.trim();
}

function setSavedRecipesStatus(message, type = "") {
  savedRecipesStatus.textContent = message;
  savedRecipesStatus.className = `status ${type}`.trim();
}

function isSupportedImage(file) {
  return ["image/jpeg", "image/png", "image/webp"].includes(file.type);
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", () => reject(new Error("이미지를 읽을 수 없습니다.")));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", () => reject(new Error("이미지 미리보기를 만들 수 없습니다.")));
    image.src = src;
  });
}

async function resizeImage(dataUrl, maxSide = 1280) {
  const image = await loadImage(dataUrl);
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, width, height);

  return canvas.toDataURL("image/jpeg", 0.86);
}

function getIngredientFromCard(card) {
  const data = {};
  card.querySelectorAll("[data-field]").forEach((field) => {
    const key = field.dataset.field;
    data[key] = key === "confidence" ? Number(field.value) : field.value.trim();
  });
  return data;
}

function ingredientToText(item) {
  const label = item.displayName || item.name || "";
  const quantity = item.estimatedQuantity && item.estimatedQuantity !== "알 수 없음"
    ? ` ${item.estimatedQuantity}`
    : "";
  return `${label}${quantity}`.trim();
}

function parseCommaList(value) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function readJsonStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getProfile() {
  return readJsonStorage(PROFILE_STORAGE_KEY, null);
}

function getSavedRecipes() {
  return readJsonStorage(SAVED_RECIPES_STORAGE_KEY, []);
}

function getProfileFromForm() {
  const existing = getProfile();
  const now = new Date().toISOString();
  return {
    id: existing?.id || `user_${crypto.randomUUID()}`,
    nickname: profileNicknameInput.value.trim(),
    favoriteCuisines: parseCommaList(profileFavoriteCuisinesInput.value),
    allergies: parseCommaList(profileAllergiesInput.value),
    dietaryRestrictions: parseCommaList(profileDietaryRestrictionsInput.value),
    preferredMaxCookingTimeMinutes: profileMaxCookingTimeInput.value
      ? Number(profileMaxCookingTimeInput.value)
      : null,
    preferredDifficulty: profileDifficultyInput.value,
    excludedIngredients: parseCommaList(profileExcludedIngredientsInput.value),
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
}

function fillProfileForm(profile) {
  if (!profile) {
    return;
  }

  profileNicknameInput.value = profile.nickname || "";
  profileFavoriteCuisinesInput.value = (profile.favoriteCuisines || []).join(", ");
  profileAllergiesInput.value = (profile.allergies || []).join(", ");
  profileDietaryRestrictionsInput.value = (profile.dietaryRestrictions || []).join(", ");
  profileMaxCookingTimeInput.value = profile.preferredMaxCookingTimeMinutes || "";
  profileDifficultyInput.value = profile.preferredDifficulty || "";
  profileExcludedIngredientsInput.value = (profile.excludedIngredients || []).join(", ");
}

function saveProfile() {
  const profile = getProfileFromForm();
  writeJsonStorage(PROFILE_STORAGE_KEY, profile);
  setProfileStatus("프로필이 저장되었습니다.", "success");
  applyProfileToStep2(profile);
}

function applyProfileToStep2(profile = getProfile()) {
  if (!profile) {
    setProfileStatus("먼저 프로필을 저장하세요.", "error");
    return;
  }

  maxCookingTimeInput.value = profile.preferredMaxCookingTimeMinutes || "";
  difficultyInput.value = profile.preferredDifficulty || "";
  dietaryRestrictionsInput.value = (profile.dietaryRestrictions || []).join(", ");
  allergiesInput.value = (profile.allergies || []).join(", ");
  preferredCuisineInput.value = (profile.favoriteCuisines || []).join(", ");
  excludedIngredientsInput.value = (profile.excludedIngredients || []).join(", ");
  setProfileStatus("프로필을 Step 2 추천 조건에 적용했습니다.", "success");
}

function parseIngredientText(value) {
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => ({
      displayName: item,
      name: item,
      estimatedQuantity: "",
      category: "unknown"
    }));
}

function loadStep1Ingredients() {
  const saved = sessionStorage.getItem("step1Ingredients");
  if (!saved) {
    setRecipeStatus("저장된 Step 1 재료가 없습니다. 재료 목록을 직접 입력하세요.", "error");
    return [];
  }

  try {
    const parsed = JSON.parse(saved);
    const ingredientList = Array.isArray(parsed) ? parsed : [];
    recipeIngredientsInput.value = ingredientList.map(ingredientToText).join("\n");
    setRecipeStatus(`Step 1 재료 ${ingredientList.length}개를 불러왔습니다.`, "success");
    return ingredientList;
  } catch {
    setRecipeStatus("저장된 Step 1 재료를 읽을 수 없습니다.", "error");
    return [];
  }
}

function refreshCardTitle(card) {
  const displayName = card.querySelector('[data-field="displayName"]').value.trim();
  const name = card.querySelector('[data-field="name"]').value.trim();
  card.querySelector(".card-title").textContent = displayName || name || "재료";
}

function addIngredientCard(item = {}) {
  const fragment = template.content.cloneNode(true);
  const card = fragment.querySelector(".ingredient-card");

  card.querySelectorAll("[data-field]").forEach((field) => {
    const value = item[field.dataset.field];
    field.value = value ?? "";
    field.addEventListener("input", () => refreshCardTitle(card));
  });

  card.querySelector(".remove-button").addEventListener("click", () => {
    card.remove();
  });

  refreshCardTitle(card);
  ingredients.append(card);
}

function renderAnalysis(analysis) {
  summary.textContent = analysis.imageAnalysisSummary || "분석 요약이 없습니다.";
  warnings.innerHTML = "";
  ingredients.innerHTML = "";

  for (const warning of analysis.warnings || []) {
    const item = document.createElement("div");
    item.className = "warning";
    item.textContent = warning;
    warnings.append(item);
  }

  for (const ingredient of analysis.ingredients || []) {
    addIngredientCard(ingredient);
  }

  if (!ingredients.children.length) {
    addIngredientCard();
  }

  resultPanel.classList.remove("hidden");
}

async function analyzeImage() {
  if (!imageDataUrl) {
    setStatus("먼저 이미지를 선택하세요.", "error");
    return;
  }

  analyzeButton.disabled = true;
  setStatus("이미지를 분석하는 중입니다. 무료 모델은 응답이 느리거나 제한될 수 있습니다.");

  try {
    const response = await fetch("/api/analyze-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageDataUrl })
    });

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.details ? `${payload.error}: ${payload.details}` : payload.error);
    }

    renderAnalysis(payload.analysis);
    setStatus("재료 인식이 완료되었습니다. 목록을 검토하고 수정하세요.", "success");
  } catch (error) {
    setStatus(error.message || "재료 인식에 실패했습니다.", "error");
  } finally {
    analyzeButton.disabled = false;
  }
}

imageInput.addEventListener("change", async () => {
  const file = imageInput.files?.[0];
  if (!file) {
    return;
  }

  if (!isSupportedImage(file)) {
    imageInput.value = "";
    imageDataUrl = "";
    analyzeButton.disabled = true;
    setStatus("JPG, PNG, WEBP 파일만 업로드할 수 있습니다.", "error");
    return;
  }

  try {
    setStatus("이미지 미리보기를 준비하는 중입니다.");
    const originalDataUrl = await readFileAsDataUrl(file);
    imageDataUrl = await resizeImage(originalDataUrl);
    previewImage.src = imageDataUrl;
    previewImage.style.display = "block";
    emptyPreview.style.display = "none";
    analyzeButton.disabled = false;
    setStatus("이미지가 준비되었습니다. 재료 인식을 시작할 수 있습니다.", "success");
  } catch (error) {
    setStatus(error.message, "error");
  }
});

analyzeButton.addEventListener("click", analyzeImage);

addIngredientButton.addEventListener("click", () => {
  addIngredientCard({
    category: "other",
    estimatedQuantity: "알 수 없음",
    confidence: 1,
    conditionNote: "사용자 추가"
  });
});

saveForStep2Button.addEventListener("click", () => {
  const reviewedIngredients = [...ingredients.querySelectorAll(".ingredient-card")]
    .map(getIngredientFromCard)
    .filter((item) => item.displayName || item.name);

  sessionStorage.setItem("step1Ingredients", JSON.stringify(reviewedIngredients));
  recipeIngredientsInput.value = reviewedIngredients.map(ingredientToText).join("\n");
  setStatus(`검토한 재료 ${reviewedIngredients.length}개를 Step 2 입력용으로 저장했습니다.`, "success");
  setRecipeStatus("Step 2 재료 목록이 갱신되었습니다.", "success");
});

function getRecipeRequestInput() {
  const saved = sessionStorage.getItem("step1Ingredients");
  let ingredientsFromStorage = [];

  if (saved) {
    try {
      ingredientsFromStorage = JSON.parse(saved);
    } catch {
      ingredientsFromStorage = [];
    }
  }

  const ingredientsFromText = parseIngredientText(recipeIngredientsInput.value);
  const ingredients = ingredientsFromText.length ? ingredientsFromText : ingredientsFromStorage;

  const profile = getProfile();
  const savedTitles = getSavedRecipes().map((recipe) => recipe.title).slice(0, 10);

  return {
    ingredients,
    preferences: {
      maxCookingTimeMinutes: maxCookingTimeInput.value
        ? Number(maxCookingTimeInput.value)
        : profile?.preferredMaxCookingTimeMinutes || null,
      preferredDifficulty: difficultyInput.value || profile?.preferredDifficulty || "",
      dietaryRestrictions: parseCommaList(dietaryRestrictionsInput.value).length
        ? parseCommaList(dietaryRestrictionsInput.value)
        : profile?.dietaryRestrictions || [],
      allergies: parseCommaList(allergiesInput.value).length
        ? parseCommaList(allergiesInput.value)
        : profile?.allergies || [],
      preferredCuisine: preferredCuisineInput.value.trim() || (profile?.favoriteCuisines || []).join(", "),
      excludedIngredients: parseCommaList(excludedIngredientsInput.value).length
        ? parseCommaList(excludedIngredientsInput.value)
        : profile?.excludedIngredients || [],
      profileNickname: profile?.nickname || "",
      savedRecipeTitles: savedTitles
    }
  };
}

function createTag(text) {
  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = text;
  return tag;
}

function renderTags(container, values) {
  container.innerHTML = "";
  if (!values.length) {
    container.append(createTag("없음"));
    return;
  }
  values.forEach((value) => container.append(createTag(value)));
}

function renderRecipes(recommendations) {
  recipeNotes.innerHTML = "";
  recipes.innerHTML = "";

  for (const note of recommendations.globalNotes || []) {
    const item = document.createElement("div");
    item.className = "warning";
    item.textContent = note;
    recipeNotes.append(item);
  }

  for (const recipe of recommendations.recipes || []) {
    const fragment = recipeTemplate.content.cloneNode(true);
    const card = fragment.querySelector(".recipe-card");

    card.querySelector(".recipe-title").textContent = recipe.title;
    card.querySelector(".recipe-summary").textContent = recipe.summary;
    card.querySelector(".recipe-difficulty").textContent = recipe.difficulty;
    card.querySelector(".recipe-time").textContent = recipe.estimatedTimeMinutes
      ? `${recipe.estimatedTimeMinutes}분`
      : "알 수 없음";
    card.querySelector(".recipe-servings").textContent = `${recipe.servings || 1}인분`;
    card.querySelector(".recipe-reason").textContent = recipe.reason ? `추천 이유: ${recipe.reason}` : "";
    card.querySelector(".recipe-nutrition").textContent = recipe.nutritionNote
      ? `영양 참고: ${recipe.nutritionNote}`
      : "";
    card.querySelector(".recipe-substitutions").textContent = recipe.substitutions?.length
      ? `대체 재료: ${recipe.substitutions.join(", ")}`
      : "";
    card.querySelector(".recipe-storage").textContent = recipe.storageTip
      ? `보관 팁: ${recipe.storageTip}`
      : "";

    renderTags(card.querySelector(".used-tags"), recipe.usedIngredients || []);
    renderTags(card.querySelector(".missing-tags"), recipe.missingIngredients || []);

    const steps = card.querySelector(".recipe-steps");
    for (const step of recipe.steps || []) {
      const item = document.createElement("li");
      item.textContent = step;
      steps.append(item);
    }

    card.querySelector(".save-recipe-button").addEventListener("click", () => {
      const memo = card.querySelector(".recipe-memo").value.trim();
      saveRecipe(recipe, memo);
    });

    recipes.append(card);
  }

  recipeResultPanel.classList.remove("hidden");
}

function buildSavedRecipe(recipe, memo) {
  const profile = getProfile();
  const now = new Date().toISOString();
  return {
    id: `recipe_${crypto.randomUUID()}`,
    userId: profile?.id || "local_user",
    title: recipe.title,
    summary: recipe.summary,
    estimatedTimeMinutes: recipe.estimatedTimeMinutes,
    difficulty: recipe.difficulty,
    usedIngredients: recipe.usedIngredients || [],
    missingIngredients: recipe.missingIngredients || [],
    servings: recipe.servings || 1,
    steps: recipe.steps || [],
    memo,
    isFavorite: false,
    sourceIngredients: latestRecipeSourceIngredients,
    nutritionNote: recipe.nutritionNote || "",
    substitutions: recipe.substitutions || [],
    storageTip: recipe.storageTip || "",
    createdAt: now
  };
}

function saveRecipe(recipe, memo = "") {
  const saved = getSavedRecipes();
  const profile = getProfile();
  const userId = profile?.id || "local_user";
  const duplicate = saved.some(
    (item) => item.userId === userId && item.title.toLowerCase() === recipe.title.toLowerCase()
  );

  if (duplicate) {
    setRecipeStatus(`이미 저장된 레시피입니다: ${recipe.title}`, "error");
    return;
  }

  saved.unshift(buildSavedRecipe(recipe, memo));
  writeJsonStorage(SAVED_RECIPES_STORAGE_KEY, saved);
  renderSavedRecipes();
  setRecipeStatus(`레시피를 저장했습니다: ${recipe.title}`, "success");
}

function toggleFavorite(recipeId) {
  const saved = getSavedRecipes().map((recipe) =>
    recipe.id === recipeId ? { ...recipe, isFavorite: !recipe.isFavorite } : recipe
  );
  writeJsonStorage(SAVED_RECIPES_STORAGE_KEY, saved);
  renderSavedRecipes();
}

function deleteSavedRecipe(recipeId) {
  const saved = getSavedRecipes().filter((recipe) => recipe.id !== recipeId);
  writeJsonStorage(SAVED_RECIPES_STORAGE_KEY, saved);
  renderSavedRecipes();
}

function savedRecipeMatchesFilters(recipe) {
  const keyword = savedSearchInput.value.trim().toLowerCase();
  const ingredient = savedIngredientInput.value.trim().toLowerCase();
  const maxTime = savedMaxTimeInput.value ? Number(savedMaxTimeInput.value) : null;
  const difficulty = savedDifficultyInput.value;

  const searchable = [
    recipe.title,
    recipe.summary,
    recipe.memo,
    ...(recipe.usedIngredients || []),
    ...(recipe.missingIngredients || []),
    ...(recipe.sourceIngredients || [])
  ]
    .join(" ")
    .toLowerCase();

  if (keyword && !searchable.includes(keyword)) {
    return false;
  }
  if (ingredient && !(recipe.usedIngredients || []).join(" ").toLowerCase().includes(ingredient)) {
    return false;
  }
  if (maxTime && Number(recipe.estimatedTimeMinutes) > maxTime) {
    return false;
  }
  if (difficulty && recipe.difficulty !== difficulty) {
    return false;
  }
  if (savedFavoriteOnlyInput.checked && !recipe.isFavorite) {
    return false;
  }
  return true;
}

function renderSavedRecipes() {
  const saved = getSavedRecipes();
  const visible = saved.filter(savedRecipeMatchesFilters);
  savedRecipes.innerHTML = "";

  for (const recipe of visible) {
    const card = document.createElement("article");
    card.className = "recipe-card saved-recipe-card";

    const title = document.createElement("strong");
    title.className = "recipe-title";
    title.textContent = recipe.title;

    const badge = document.createElement("span");
    badge.className = `badge ${recipe.isFavorite ? "favorite-badge" : ""}`.trim();
    badge.textContent = recipe.isFavorite ? "즐겨찾기" : recipe.difficulty || "saved";

    const header = document.createElement("div");
    header.className = "card-header";
    header.append(title, badge);

    const summaryText = document.createElement("p");
    summaryText.className = "recipe-summary";
    summaryText.textContent = recipe.summary || "";

    const meta = document.createElement("p");
    meta.className = "recipe-reason";
    meta.textContent = `${recipe.estimatedTimeMinutes || "?"}분 · ${recipe.servings || 1}인분 · 저장일 ${new Date(recipe.createdAt).toLocaleDateString()}`;

    const tagGroup = document.createElement("div");
    tagGroup.className = "tags";
    (recipe.usedIngredients || []).forEach((item) => tagGroup.append(createTag(item)));

    const memo = document.createElement("p");
    memo.className = "recipe-reason";
    memo.textContent = recipe.memo ? `메모: ${recipe.memo}` : "메모 없음";

    const steps = document.createElement("ol");
    steps.className = "recipe-steps";
    (recipe.steps || []).forEach((step) => {
      const item = document.createElement("li");
      item.textContent = step;
      steps.append(item);
    });

    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "저장된 조리 순서 보기";
    details.append(summary, steps);

    const favoriteButton = document.createElement("button");
    favoriteButton.type = "button";
    favoriteButton.className = "secondary";
    favoriteButton.textContent = recipe.isFavorite ? "즐겨찾기 해제" : "즐겨찾기";
    favoriteButton.addEventListener("click", () => toggleFavorite(recipe.id));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "danger";
    deleteButton.textContent = "삭제";
    deleteButton.addEventListener("click", () => deleteSavedRecipe(recipe.id));

    const actions = document.createElement("div");
    actions.className = "card-actions";
    actions.append(favoriteButton, deleteButton);

    card.append(header, summaryText, meta, tagGroup, memo, details, actions);
    savedRecipes.append(card);
  }

  setSavedRecipesStatus(`저장된 레시피 ${saved.length}개 중 ${visible.length}개를 표시합니다.`, "success");
}

async function generateRecipes() {
  const requestInput = getRecipeRequestInput();
  if (!requestInput.ingredients.length) {
    setRecipeStatus("레시피 생성을 위한 재료를 입력하거나 Step 1 재료를 불러오세요.", "error");
    return;
  }
  latestRecipeSourceIngredients = requestInput.ingredients.map(ingredientToText);

  generateRecipesButton.disabled = true;
  setRecipeStatus("레시피를 생성하는 중입니다. 무료 모델은 응답이 느릴 수 있습니다.");

  try {
    const response = await fetch("/api/generate-recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestInput)
    });

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.details ? `${payload.error}: ${payload.details}` : payload.error);
    }

    renderRecipes(payload.recommendations);
    setRecipeStatus("레시피 추천이 완료되었습니다.", "success");
  } catch (error) {
    setRecipeStatus(error.message || "레시피 생성에 실패했습니다.", "error");
  } finally {
    generateRecipesButton.disabled = false;
  }
}

loadStep1Button.addEventListener("click", loadStep1Ingredients);
generateRecipesButton.addEventListener("click", generateRecipes);
saveProfileButton.addEventListener("click", saveProfile);
applyProfileButton.addEventListener("click", () => applyProfileToStep2());
[savedSearchInput, savedMaxTimeInput, savedDifficultyInput, savedIngredientInput, savedFavoriteOnlyInput].forEach(
  (input) => input.addEventListener("input", renderSavedRecipes)
);

if (sessionStorage.getItem("step1Ingredients")) {
  loadStep1Ingredients();
}

fillProfileForm(getProfile());
renderSavedRecipes();

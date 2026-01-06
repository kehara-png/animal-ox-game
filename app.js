const TOTAL_QUESTIONS = 10;
const YES_COUNT = 5; // 〇（動物＝脊椎動物）
const NO_COUNT  = 5; // ×（昆虫・植物・その他）
const FEEDBACK_MS = 380; // 正誤表示の時間

// DOM
const $ = (id) => document.getElementById(id);

const screens = {
  start: $("screen-start"),
  game: $("screen-game"),
  result: $("screen-result"),
};

const btnStart = $("btn-start");
const btnHow = $("btn-how");
const howDetail = $("how-detail");
const startError = $("start-error");

const qIndexEl = $("q-index");
const correctCountEl = $("correct-count");
const timerEl = $("timer");
const imgEl = $("q-image");
const btnYes = $("btn-yes");
const btnNo = $("btn-no");
const feedbackEl = $("feedback");

const rCorrect = $("r-correct");
const rAcc = $("r-acc");
const rTime = $("r-time");
const shareText = $("share-text");
const btnCopy = $("btn-copy");
const copyMsg = $("copy-msg");
const btnRetry = $("btn-retry");
const btnBack = $("btn-back");

// State
let pool = [];                 // 全問題プール
let questions = [];            // 今回の30問
let idx = 0;
let correct = 0;
let startTime = 0;
let timerHandle = null;
let locked = false;            // 連打防止

// --- Utilities ---
function shuffle(arr){
  const a = arr.slice();
  for(let i=a.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}

function showScreen(name){
  Object.values(screens).forEach(s => s.classList.add("hidden"));
  screens[name].classList.remove("hidden");
}

function formatTime(ms){
  return (ms/1000).toFixed(1);
}

function nowMs(){ return performance.now(); }

// 画像の先読み
function preloadImages(urls){
  urls.forEach(u => {
    const im = new Image();
    im.src = u;
  });
}

// --- Load questions.json ---
async function loadPool(){
  const res = await fetch("questions.json", { cache: "no-store" });
  if(!res.ok) throw new Error("questions.json を読み込めませんでした");
  const data = await res.json();
  if(!Array.isArray(data)) throw new Error("questions.json の形式が不正です（配列にしてください）");
  // 必須チェック
  data.forEach((q, i) => {
    if(typeof q.id === "undefined") throw new Error(`id がありません: index=${i}`);
    if(typeof q.imageUrl !== "string") throw new Error(`imageUrl が不正: id=${q.id}`);
    if(typeof q.answer !== "boolean") throw new Error(`answer が不正（true/false）: id=${q.id}`);
  });
  return data;
}

// YES_COUNT / NO_COUNT を保証して抽選
function pickQuestionsFromPool(all){
  const yes = all.filter(q => q.answer === true);
  const no  = all.filter(q => q.answer === false);

  if(yes.length < YES_COUNT) throw new Error(`〇（動物=true）が不足しています：必要${YES_COUNT} / 現在${yes.length}`);
  if(no.length  < NO_COUNT)  throw new Error(`×（動物=false）が不足しています：必要${NO_COUNT} / 現在${no.length}`);

  const pickedYes = shuffle(yes).slice(0, YES_COUNT);
  const pickedNo  = shuffle(no).slice(0, NO_COUNT);
  return shuffle([...pickedYes, ...pickedNo]);
}

// --- Game flow ---
function resetGame(){
  questions = [];
  idx = 0;
  correct = 0;
  locked = false;
  feedbackEl.textContent = "";
  feedbackEl.className = "feedback";
  correctCountEl.textContent = "0";
  qIndexEl.textContent = "1";
  timerEl.textContent = "0.0";
  if(timerHandle) cancelAnimationFrame(timerHandle);
  timerHandle = null;
}

function startTimer(){
  startTime = nowMs();
  const tick = () => {
    const t = nowMs() - startTime;
    timerEl.textContent = formatTime(t);
    timerHandle = requestAnimationFrame(tick);
  };
  timerHandle = requestAnimationFrame(tick);
}

function stopTimer(){
  if(timerHandle) cancelAnimationFrame(timerHandle);
  timerHandle = null;
  return nowMs() - startTime;
}

function renderQuestion(){
  const q = questions[idx];
  qIndexEl.textContent = String(idx + 1);
  imgEl.src = String(q.imageUrl).trim();
  imgEl.alt = "問題画像 " + String(q.id);

  // 次の2問を先読み
  const nextUrls = [];
  for(let k=1;k<=2;k++){
    const n = questions[idx + k];
    if(n) nextUrls.push(n.imageUrl);
  }
  preloadImages(nextUrls);
}
function answer(userAnswer){
  if(locked) return;
  locked = true;

  const q = questions[idx];
  const ok = (userAnswer === q.answer);

  if(ok){
    correct++;
    correctCountEl.textContent = String(correct);
    feedbackEl.textContent = "正解！";
    feedbackEl.className = "feedback good";
  }else{
    feedbackEl.textContent = "不正解…";
    feedbackEl.className = "feedback bad";
  }

  setTimeout(() => {
    idx++;
    feedbackEl.textContent = "";
    feedbackEl.className = "feedback";
    locked = false;

    if(idx >= TOTAL_QUESTIONS){
      finishGame();
      return;
    }
    renderQuestion();
  }, FEEDBACK_MS);
}

function finishGame(){
  const elapsed = stopTimer();
  showScreen("result");

  rCorrect.textContent = String(correct);
  rAcc.textContent = String(Math.round((correct / TOTAL_QUESTIONS) * 100));
  rTime.textContent = formatTime(elapsed);

  const share = `動物？〇×スピードゲーム 結果：${correct}/${TOTAL_QUESTIONS}（${Math.round((correct/TOTAL_QUESTIONS)*100)}%） タイム ${formatTime(elapsed)}秒`;
  shareText.value = share;
}

async function startGame(){
  startError.textContent = "";
  try{
    resetGame(); // 先に初期化

    if(pool.length === 0){
      pool = await loadPool();
    }

    questions = pickQuestionsFromPool(pool); // 初期化の後にセット

    showScreen("game");
    renderQuestion();
    startTimer();
  }catch(e){
    startError.textContent = String(e?.message || e);
  }
}

// --- Events ---
btnStart.addEventListener("click", startGame);
btnHow.addEventListener("click", () => {
  howDetail.open = !howDetail.open;
});

btnYes.addEventListener("click", () => answer(true));
btnNo.addEventListener("click", () => answer(false));

window.addEventListener("keydown", (e) => {
  if(screens.game.classList.contains("hidden")) return;
  if(e.key.toLowerCase() === "y") answer(true);
  if(e.key.toLowerCase() === "n") answer(false);
});

btnRetry.addEventListener("click", startGame);
btnBack.addEventListener("click", () => {
  showScreen("start");
  startError.textContent = "";
});

btnCopy.addEventListener("click", async () => {
  try{
    await navigator.clipboard.writeText(shareText.value);
    copyMsg.textContent = "コピーしました";
    setTimeout(()=> copyMsg.textContent = "", 1200);
  }catch{
    copyMsg.textContent = "コピーできませんでした";
    setTimeout(()=> copyMsg.textContent = "", 1200);
  }
});

// 初期表示
showScreen("start");
// 初期表示
showScreen("start");



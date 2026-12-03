import { initializeApp } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js";
import { getDatabase, ref, set, update, get, onValue, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDfLVi-Pn-txPql4-jq5SeyCSNZoB5i5d4",
  authDomain: "bonenkai-quiz.firebaseapp.com",
  databaseURL: "https://bonenkai-quiz-default-rtdb.firebaseio.com",
  projectId: "bonenkai-quiz",
  storageBucket: "bonenkai-quiz.firebasestorage.app",
  messagingSenderId: "1098766456590",
  appId: "1:1098766456590:web:6dd79790d75584c17c695f",
  measurementId: "G-JG20V7J6CB",
};
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const ROOM = "bonenkai";
const TIME_LIMIT_SECONDS = 10;
const LETTERS = ["A", "B", "C", "D", "E"];
const roomRef = ref(db, `rooms/${ROOM}`);
const el = Object.fromEntries([
  "participantCount", "participantList", "questionNumber", "questionText", "currentChoices", "answeredCount", "timer",
  "startBtn", "answersBtn", "correctBtn", "nextBtn", "finalBtn", "resetBtn", "finalPanel", "finalResults", "resultPreview",
].map(id => [id, document.getElementById(id)]));
let roomData = null;
let timerId = null;

// 現在のリポジトリに登録されている問題を維持
const QUIZ_DATA = [
  {
    question: "【麻雀】リーチを宣言した後、自分の手牌を自由に変更できる？",
    choices: ["できる", "できない", "伏せ牌で切るならできる"],
    answer: 1,
  },
  {
    question: "【麻雀】「東・南・西・北」は全部で何枚ある？",
    choices: ["4", "8", "16", "20", "0"],
    answer: 2,
  },
  {
    question: "【麻雀】この中で最も点数が高い役満は何？",
    choices: ["国士無双", "四暗刻", "大三元", "全部同じ"],
    answer: 3,
  },
  {
    question: "【麻雀】チーができるのは誰から？",
    choices: ["上家（左隣）", "対面", "下家（右隣）", "誰からでも"],
    answer: 0,
  },
  {
    question: "【麻雀】平和ツモの符は何符？",
    choices: ["20符", "22符", "25符", "30符"],
    answer: 0,
  },
];

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);
const participants = () => Object.entries(roomData?.participants || {}).map(([id, p]) => ({ id, ...p }));
const show = node => node.classList.remove("hidden");
const hide = node => node.classList.add("hidden");
const currentQuestion = () => roomData?.questions?.[roomData.currentQuestion] || null;
const answeredParticipants = () => participants().filter(p => p.answers?.[roomData.currentQuestion]);

function renderParticipants() {
  const list = participants();
  el.participantCount.textContent = list.length;
  el.participantList.className = list.length ? "participant-list" : "participant-list empty";
  el.participantList.innerHTML = list.length
    ? list.map(p => `<span class="participant-chip">👤 ${escapeHtml(p.name)}</span>`).join("")
    : "参加者を待っています…";
}

function setButtons() {
  const status = roomData.status;
  [el.startBtn, el.answersBtn, el.correctBtn, el.nextBtn, el.finalBtn].forEach(hide);
  if (status === "lobby") show(el.startBtn);
  if (status === "result_ready") show(el.answersBtn);
  if (status === "answers_revealed") show(el.correctBtn);
  if (status === "result") {
    if (roomData.currentQuestion < roomData.questions.length - 1) show(el.nextBtn);
    else show(el.finalBtn);
  }
}

function renderQuestion() {
  const q = currentQuestion();
  if (!q) return renderLobby();
  const index = roomData.currentQuestion;
  el.questionNumber.textContent = `QUESTION ${index + 1} / ${roomData.questions.length}`;
  el.questionText.textContent = q.question;
  el.currentChoices.innerHTML = q.choices.map((choice, i) => {
    const revealed = roomData.status === "result";
    const correct = revealed && i === q.answer;
    const dim = revealed && i !== q.answer;
    return `<div class="host-choice ${correct ? "correct-choice" : ""} ${dim ? "incorrect-choice" : ""}"><span class="choice-letter">${LETTERS[i] || i + 1}</span><span>${escapeHtml(choice)}</span>${correct ? '<b class="correct-mark">○</b>' : ""}</div>`;
  }).join("");
  el.answeredCount.textContent = `${answeredParticipants().length} / ${participants().length}`;
  el.resultPreview.textContent = roomData.status === "result_ready" ? "回答受付終了。回答一覧を公開できます。" : roomData.status === "answers_revealed" ? "回答一覧を公開中。正解はまだ非公開です。" : "";
  if (["result_ready", "answers_revealed"].includes(roomData.status)) show(el.resultPreview); else hide(el.resultPreview);
  setButtons();
}

function renderLobby() {
  el.questionNumber.textContent = "LOBBY";
  el.questionText.textContent = "ゲーム開始待ち";
  el.currentChoices.innerHTML = "";
  el.answeredCount.textContent = `0 / ${participants().length}`;
  hide(el.resultPreview);
  setButtons();
}

function stopTimer() { if (timerId) clearInterval(timerId); timerId = null; }
function startTimer() {
  stopTimer();
  if (roomData?.status !== "question" || !roomData.questionStartedAt) { el.timer.textContent = ""; return; }
  const startedAt = Number(roomData.questionStartedAt);
  timerId = setInterval(() => {
    const elapsed = (Date.now() - startedAt) / 1000;
    const remaining = Math.max(0, TIME_LIMIT_SECONDS - elapsed);
    el.timer.textContent = `${remaining.toFixed(1)}s`;
    if (elapsed >= TIME_LIMIT_SECONDS) {
      stopTimer();
      markResultReady();
    }
  }, 100);
}

async function markResultReady() {
  if (roomData?.status !== "question") return;
  await update(roomRef, { status: "result_ready", revealed: false });
}

async function snapshotAnswers() {
  const index = roomData.currentQuestion;
  const q = currentQuestion();
  const snapshot = {};
  participants().forEach(p => {
    const a = p.answers?.[index];
    if (!a) return;
    snapshot[p.id] = { name: p.name, choice: Number(a.choice), elapsedMs: Number(a.elapsedMs || 0), correct: Number(a.choice) === q.answer };
  });
  await update(roomRef, {
    status: "answers_revealed",
    revealed: false,
    previousAnswers: { questionIndex: index, answers: snapshot },
  });
}
async function revealCorrectAnswer() {
  if (roomData?.status !== "answers_revealed") return;
  await update(roomRef, { status: "result", revealed: true });
}
async function startGame() {
  await update(roomRef, { status: "question", currentQuestion: 0, questionStartedAt: serverTimestamp(), revealed: false, previousAnswers: null });
}
async function nextQuestion() {
  const next = roomData.currentQuestion + 1;
  if (next >= roomData.questions.length) return;
  await update(roomRef, { status: "question", currentQuestion: next, questionStartedAt: serverTimestamp(), revealed: false, previousAnswers: null });
}
async function showFinal() { await update(roomRef, { status: "final", revealed: true }); }

function calculateRanking() {
  const questions = roomData.questions || [];
  return participants().map(p => {
    let correctCount = 0, totalAnswerTime = 0;
    questions.forEach((q, i) => {
      const a = p.answers?.[i];
      if (!a) return;
      totalAnswerTime += Number(a.elapsedMs || 0);
      if (Number(a.choice) === q.answer) correctCount++;
    });
    return { ...p, correctCount, totalAnswerTime, accuracy: questions.length ? correctCount / questions.length : 0 };
  }).sort((a, b) => b.accuracy - a.accuracy || a.totalAnswerTime - b.totalAnswerTime);
}
function renderFinal() {
  stopTimer();
  const ranking = calculateRanking();
  show(el.finalPanel);
  if (!ranking.length) { el.finalResults.innerHTML = "<p>参加者はいません。</p>"; return; }
  const winner = ranking[0], total = roomData.questions.length;
  const rows = ranking.map((p, i) => {
    const prev = ranking[i - 1];
    const rank = prev && p.accuracy === prev.accuracy && p.totalAnswerTime === prev.totalAnswerTime ? i : i + 1;
    return `<div class="rank-row"><b>${rank}位</b><strong>${escapeHtml(p.name)}</strong><span>${(p.accuracy * 100).toFixed(0)}%（${p.correctCount}/${total}）</span><span>${(p.totalAnswerTime / 1000).toFixed(2)}秒</span></div>`;
  }).join("");
  el.finalResults.innerHTML = `<div class="winner-card"><div class="winner-crown">🏆</div><div class="step">WINNER</div><h3>${escapeHtml(winner.name)} さん</h3><div class="winner-stats">正答率 <b>${(winner.accuracy * 100).toFixed(0)}%</b>　正解 <b>${winner.correctCount}/${total}</b>　総回答時間 <b>${(winner.totalAnswerTime / 1000).toFixed(2)}秒</b></div></div><div class="ranking">${rows}</div><p class="result-note">順位は正答率、同率の場合は総回答時間の短さで決定します。</p>`;
}
async function resetGame() {
  if (!confirm("参加者・回答・進行状況をすべてリセットしますか？")) return;
  stopTimer();
  await set(roomRef, { status: "lobby", currentQuestion: -1, questionStartedAt: null, revealed: false, questions: QUIZ_DATA, participants: {}, previousAnswers: null });
}

el.startBtn.addEventListener("click", startGame);
el.answersBtn.addEventListener("click", snapshotAnswers);
el.correctBtn.addEventListener("click", revealCorrectAnswer);
el.nextBtn.addEventListener("click", nextQuestion);
el.finalBtn.addEventListener("click", showFinal);
el.resetBtn.addEventListener("click", resetGame);

async function ensureRoom() {
  const snap = await get(roomRef);
  if (!snap.exists()) {
    await set(roomRef, { status: "lobby", currentQuestion: -1, questionStartedAt: null, revealed: false, questions: QUIZ_DATA, participants: {}, previousAnswers: null });
  } else {
    // 既存の問題・参加者・回答は上書きしない
    if (!snap.val().questions) await update(roomRef, { questions: QUIZ_DATA });
  }
}
await ensureRoom();
onValue(roomRef, snap => {
  roomData = snap.val();
  if (!roomData) return;
  renderParticipants();
  hide(el.finalPanel);
  if (roomData.status === "final") { setButtons(); renderFinal(); return; }
  if (roomData.status === "lobby") { stopTimer(); renderLobby(); return; }
  renderQuestion();
  if (roomData.status === "question") startTimer(); else stopTimer();
});

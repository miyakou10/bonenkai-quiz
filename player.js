import { initializeApp } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js";
import { getDatabase, ref, set, update, get, onValue, push, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-database.js";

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
const el = {
  join: document.getElementById("joinScreen"), nickname: document.getElementById("nickname"), joinBtn: document.getElementById("joinBtn"), joinError: document.getElementById("joinError"),
  waiting: document.getElementById("waitingScreen"), playerName: document.getElementById("playerName"),
  questionScreen: document.getElementById("questionScreen"), questionNo: document.getElementById("questionNo"), question: document.getElementById("question"), choices: document.getElementById("choices"), answerState: document.getElementById("answerState"), timer: document.getElementById("timer"),
  result: document.getElementById("resultScreen"), resultIcon: document.getElementById("resultIcon"), resultTitle: document.getElementById("resultTitle"), resultDetail: document.getElementById("resultDetail"),
  final: document.getElementById("finalScreen"), finalDetail: document.getElementById("finalDetail"),
};
let roomData = null;
let playerId = localStorage.getItem("bonenkai_player_id");
let playerName = localStorage.getItem("bonenkai_player_name");
let questionStartedAtLocal = 0;
let currentQuestionIndex = -1;
let timerId = null;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);
const myParticipant = () => roomData?.participants?.[playerId];
const currentQuestion = () => roomData?.questions?.[roomData.currentQuestion];
function showScreen(target) {
  [el.join, el.waiting, el.questionScreen, el.result, el.final].forEach(node => node.classList.add("hidden"));
  target.classList.remove("hidden");
}
function stopTimer() { if (timerId) clearInterval(timerId); timerId = null; }

async function joinGame() {
  const name = el.nickname.value.trim();
  if (!name) { el.joinError.textContent = "ニックネームを入力してください。"; return; }
  const snap = await get(roomRef);
  if (!snap.exists()) { el.joinError.textContent = "ゲームが見つかりません。"; return; }
  roomData = snap.val();
  if (playerId && roomData.participants?.[playerId]) {
    await update(ref(db, `rooms/${ROOM}/participants/${playerId}`), { name });
  } else {
    const participantRef = push(ref(db, `rooms/${ROOM}/participants`));
    playerId = participantRef.key;
    await set(participantRef, { name, joinedAt: serverTimestamp(), answers: {} });
    localStorage.setItem("bonenkai_player_id", playerId);
  }
  playerName = name;
  localStorage.setItem("bonenkai_player_name", name);
  el.playerName.textContent = name;
  el.joinError.textContent = "";
}

function renderQuestion() {
  const q = currentQuestion();
  if (!q) return;
  const index = roomData.currentQuestion;
  const answer = myParticipant()?.answers?.[index];
  const alreadyAnswered = Boolean(answer);
  showScreen(el.questionScreen);
  el.questionNo.textContent = `Q${index + 1} / ${roomData.questions.length}`;
  el.question.textContent = q.question;
  el.choices.innerHTML = q.choices.map((choice, i) => `<button class="player-choice" data-choice-index="${i}" ${alreadyAnswered || roomData.status !== "question" ? "disabled" : ""}><span class="choice-letter">${LETTERS[i] || i + 1}</span><span>${escapeHtml(choice)}</span></button>`).join("");
  el.choices.querySelectorAll("button").forEach(button => button.addEventListener("click", () => submitAnswer(Number(button.dataset.choiceIndex))));
  if (currentQuestionIndex !== index) { currentQuestionIndex = index; questionStartedAtLocal = Date.now(); }
  el.answerState.textContent = alreadyAnswered ? "回答済みです" : roomData.status === "question" ? "答えをタップしてください" : "回答受付終了";
  startTimer(alreadyAnswered || roomData.status !== "question");
}
function startTimer(disabled) {
  stopTimer();
  if (disabled) { el.timer.textContent = "回答受付終了"; return; }
  timerId = setInterval(() => {
    const elapsed = (Date.now() - questionStartedAtLocal) / 1000;
    const remaining = Math.max(0, TIME_LIMIT_SECONDS - elapsed);
    el.timer.textContent = `${remaining.toFixed(1)}s`;
    if (remaining <= 0) { stopTimer(); el.choices.querySelectorAll("button").forEach(b => b.disabled = true); el.answerState.textContent = "時間切れ"; }
  }, 100);
}
async function submitAnswer(choice) {
  if (roomData?.status !== "question" || myParticipant()?.answers?.[roomData.currentQuestion]) return;
  const elapsedMs = Math.round(Date.now() - questionStartedAtLocal);
  el.choices.querySelectorAll("button").forEach(b => b.disabled = true);
  stopTimer();
  el.answerState.textContent = "回答を送信しました！";
  el.timer.textContent = `${(elapsedMs / 1000).toFixed(2)}s`;
  await update(ref(db, `rooms/${ROOM}/participants/${playerId}/answers/${roomData.currentQuestion}`), { choice, elapsedMs, answeredAt: serverTimestamp() });
}
function renderWaitingResult() {
  stopTimer();
  showScreen(el.result);
  const answer = myParticipant()?.answers?.[roomData.currentQuestion];
  el.resultIcon.textContent = "⏳";
  el.resultTitle.textContent = "結果発表待ち";
  el.resultDetail.innerHTML = answer
    ? `<p>回答を受け付けました！</p><p>司会者が発表するまでお待ちください。</p><div class="big-time">回答時間 ${(Number(answer.elapsedMs) / 1000).toFixed(2)}秒</div>`
    : `<p>回答受付が終了しました。</p><p>司会者が発表するまでお待ちください。</p>`;
}
function renderResult() {
  stopTimer();
  showScreen(el.result);
  const q = currentQuestion();
  const answer = myParticipant()?.answers?.[roomData.currentQuestion];
  if (!answer) {
    el.resultIcon.textContent = "⏰";
    el.resultTitle.textContent = "時間切れ";
    el.resultDetail.innerHTML = `<p>今回は回答できませんでした。</p><p>正解：<strong>${escapeHtml(q.choices[q.answer])}</strong></p>`;
    return;
  }
  const correct = Number(answer.choice) === q.answer;
  el.resultIcon.textContent = correct ? "🎉" : "😵";
  el.resultTitle.textContent = correct ? "正解！" : "残念…";
  el.resultDetail.innerHTML = `<p>あなたの回答：${escapeHtml(q.choices[answer.choice])}</p><p>正解：<strong>${escapeHtml(q.choices[q.answer])}</strong></p><div class="big-time">${(Number(answer.elapsedMs) / 1000).toFixed(2)}秒</div>`;
}
function renderFinal() {
  stopTimer();
  const p = myParticipant();
  if (!p) { showScreen(el.join); return; }
  let correct = 0, totalMs = 0;
  roomData.questions.forEach((q, i) => {
    const a = p.answers?.[i];
    if (!a) return;
    totalMs += Number(a.elapsedMs || 0);
    if (Number(a.choice) === q.answer) correct++;
  });
  showScreen(el.final);
  el.finalDetail.innerHTML = `<p><strong>${escapeHtml(p.name)}</strong> さん</p><p>正答率：<strong>${(correct / roomData.questions.length * 100).toFixed(0)}%</strong></p><p>正解：${correct} / ${roomData.questions.length}</p><div class="big-time">総回答時間 ${(totalMs / 1000).toFixed(2)}秒</div><p class="muted">おつかれさまでした！</p>`;
}
function render() {
  if (!roomData) return;
  const p = myParticipant();
  if (!p) { stopTimer(); showScreen(el.join); return; }
  el.playerName.textContent = p.name;
  switch (roomData.status) {
    case "lobby": stopTimer(); showScreen(el.waiting); break;
    case "question": renderQuestion(); break;
    case "result_ready":
    case "answers_revealed": renderWaitingResult(); break; // 回答一覧公開中も正解は参加者に見せない
    case "result": renderResult(); break;
    case "final": renderFinal(); break;
    default: stopTimer(); showScreen(el.join);
  }
}
el.joinBtn.addEventListener("click", joinGame);
el.nickname.addEventListener("keydown", event => { if (event.key === "Enter") joinGame(); });
if (playerName) el.nickname.value = playerName;
onValue(roomRef, snap => { roomData = snap.val(); render(); });

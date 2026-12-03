
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-database.js";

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
const roomRef = ref(db, "rooms/bonenkai");

const LETTERS = ["A", "B", "C", "D", "E"];
const MEDALS = {
  1: "🥇",
  2: "🥈",
  3: "🥉",
  4: "🏅",
  5: "🏅",
};

const ids = [
  "displayLobby",
  "displayQuestion",
  "displayAnswers",
  "displayResult",
  "displayFinal",
];

const el = Object.fromEntries([
  "displayLobby", "displayQuestion", "displayAnswers", "displayResult", "displayFinal",
  "displayQuestionNo", "displayAnswerCount", "displayQuestionText", "displayChoices", "displayQuestionStatus",
  "displayAnswersQuestion", "displayAnswerGroups", "displayResultQuestion", "displayCorrectAnswer", "displayResultStats",
  "displayWinner", "displayRanking",
].map(id => [id, document.getElementById(id)]));

let roomData = null;

const escapeHtml = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[c]);

const participants = () =>
  Object.entries(roomData?.participants || {}).map(([id, p]) => ({ id, ...p }));

const question = index => roomData?.questions?.[index];

function showScreen(id) {
  ids.forEach(key => el[key].classList.add("hidden"));
  el[id].classList.remove("hidden");
}

function currentQuestion() {
  return question(roomData?.currentQuestion);
}

function answerSnapshot() {
  return roomData?.previousAnswers?.answers || {};
}

function renderQuestion() {
  const q = currentQuestion();

  if (!q) return showScreen("displayLobby");

  showScreen("displayQuestion");

  el.displayQuestionNo.textContent =
    `QUESTION ${roomData.currentQuestion + 1} / ${roomData.questions.length}`;

  el.displayQuestionText.textContent = q.question;

  el.displayChoices.innerHTML = q.choices.map((choice, i) => `
    <div class="display-choice">
      <span>${LETTERS[i] || i + 1}</span>
      <strong>${escapeHtml(choice)}</strong>
    </div>
  `).join("");

  const count = participants().filter(
    p => p.answers?.[roomData.currentQuestion]
  ).length;

  el.displayAnswerCount.textContent =
    `${count} / ${participants().length}人 回答済み`;

  el.displayQuestionStatus.textContent =
    roomData.status === "question"
      ? "回答受付中"
      : "回答受付終了・発表をお待ちください";
}

function renderAnswerGroups() {
  const index =
    roomData.previousAnswers?.questionIndex ?? roomData.currentQuestion;

  const q = question(index);
  if (!q) return;

  showScreen("displayAnswers");

  el.displayAnswersQuestion.textContent =
    `第${index + 1}問：${q.question}`;

  const answers = answerSnapshot();
  const answeredIds = new Set(Object.keys(answers));

  const groups = q.choices.map((choice, choiceIndex) => {
    const names = Object.values(answers)
      .filter(a => Number(a.choice) === choiceIndex)
      .map(a => escapeHtml(a.name));

    return `
      <section class="display-answer-group">
        <h2>
          <span>${LETTERS[choiceIndex] || choiceIndex + 1}</span>
          ${escapeHtml(choice)}
          <small>${names.length}人</small>
        </h2>
        <div class="display-answer-names">
          ${
            names.length
              ? names.map(name => `<span>${name}</span>`).join("")
              : "<span class='display-no-answer'>回答者なし</span>"
          }
        </div>
      </section>
    `;
  }).join("");

  const unanswered = participants().filter(
    p => !answeredIds.has(p.id)
  );

  const unansweredHtml = `
    <section class="display-answer-group display-unanswered">
      <h2>未回答 <small>${unanswered.length}人</small></h2>
      <div class="display-answer-names">
        ${
          unanswered.length
            ? unanswered.map(p => `<span>${escapeHtml(p.name)}</span>`).join("")
            : "<span class='display-no-answer'>未回答者なし</span>"
        }
      </div>
    </section>
  `;

  el.displayAnswerGroups.innerHTML = groups + unansweredHtml;
}

function renderCorrectResult() {
  const index =
    roomData.previousAnswers?.questionIndex ?? roomData.currentQuestion;

  const q = question(index);
  if (!q) return;

  showScreen("displayResult");

  el.displayResultQuestion.textContent = `第${index + 1}問`;

  el.displayCorrectAnswer.innerHTML = `
    <span class="display-answer-check">○</span>
    ${escapeHtml(q.choices[q.answer])}
  `;

  // 正解者全員を回答時間の早い順に並べる。
  const answers = Object.values(answerSnapshot());

  const correct = answers
    .filter(a => Number(a.choice) === q.answer)
    .sort((a, b) => Number(a.elapsedMs) - Number(b.elapsedMs));

  let previousElapsedMs = null;
  let currentRank = 0;

  const rows = correct.length
    ? correct.map((a, i) => {
        const elapsedMs = Number(a.elapsedMs);

        // 同じ回答時間なら同順位。
        if (i === 0 || elapsedMs !== previousElapsedMs) {
          currentRank = i + 1;
        }

        previousElapsedMs = elapsedMs;

        const medal = MEDALS[currentRank] || "";
        const rankLabel = `${currentRank}位`;

        return `
          <div class="display-speed-row ${
            currentRank <= 3 ? "display-speed-top" : ""
          }">
            <b>${medal} ${rankLabel}</b>
            <strong>${escapeHtml(a.name)} さん</strong>
            <span>${(elapsedMs / 1000).toFixed(2)}秒</span>
          </div>
        `;
      }).join("")
    : `<p class="display-top-three-empty">正解者はいません</p>`;

  el.displayResultStats.innerHTML = `
    <div class="display-correct-count">
      正解者 ${correct.length} / ${participants().length}人
    </div>
    <h2 class="display-speed-title">
      正解者全員の回答速度ランキング
    </h2>
    <div class="display-speed-ranking">${rows}</div>
  `;
}

function calculateRanking() {
  const questions = roomData.questions || [];

  return participants().map(p => {
    let correctCount = 0;
    let totalAnswerTime = 0;

    questions.forEach((q, i) => {
      const a = p.answers?.[i];
      if (!a) return;

      totalAnswerTime += Number(a.elapsedMs || 0);

      if (Number(a.choice) === q.answer) {
        correctCount++;
      }
    });

    return {
      ...p,
      correctCount,
      totalAnswerTime,
      accuracy: questions.length
        ? correctCount / questions.length
        : 0,
    };
  }).sort((a, b) =>
    b.accuracy - a.accuracy ||
    a.totalAnswerTime - b.totalAnswerTime
  );
}

function renderFinal() {
  showScreen("displayFinal");

  const ranking = calculateRanking();

  // 別枠のトップ5は表示しない。
  el.displayWinner.innerHTML = "";

  if (!ranking.length) {
    el.displayRanking.innerHTML = "<p>参加者はいません。</p>";
    return;
  }

  const total = roomData.questions.length;

  let currentRank = 0;

  el.displayRanking.innerHTML = ranking.map((p, i) => {
    const previous = ranking[i - 1];

    const sameAsPrevious = previous &&
      p.accuracy === previous.accuracy &&
      p.totalAnswerTime === previous.totalAnswerTime;

    // 同率の場合は直前と同じ順位を維持する。
    if (!sameAsPrevious) {
      currentRank = i + 1;
    }

    const medal = MEDALS[currentRank] || "";
    const rankLabel = medal
      ? `${medal} ${currentRank}位`
      : `${currentRank}位`;

    return `
      <div class="display-rank-row">
        <b>${rankLabel}</b>
        <strong>${escapeHtml(p.name)}</strong>
        <span>${(p.accuracy * 100).toFixed(0)}%</span>
        <span>${p.correctCount}/${total}問</span>
        <span>${(p.totalAnswerTime / 1000).toFixed(2)}秒</span>
      </div>
    `;
  }).join("");
}

function render() {
  if (!roomData) return;

  switch (roomData.status) {
    case "lobby":
      showScreen("displayLobby");
      break;

    case "question":
    case "result_ready":
      renderQuestion();
      break;

    case "answers_revealed":
      renderAnswerGroups();
      break;

    case "result":
      renderCorrectResult();
      break;

    case "final":
      renderFinal();
      break;

    default:
      showScreen("displayLobby");
  }
}

onValue(roomRef, snapshot => {
  roomData = snapshot.val();
  render();
});

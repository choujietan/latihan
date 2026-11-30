const STORAGE_KEY = "ruang-latihan-upa-v1";
const LETTERS = ["A", "B", "C", "D"];
const MOTIVATION_INTERVAL_MS = 5 * 60 * 1000;
const MOTIVATION_MESSAGES = [
  "DesyKUU sayang, sudah sampai sini. Lanjut satu soal lagi dan tetap tenang",
  "Istriku, tetap fokus. Usaha kecil yang konsisten juga berarti",
  "Hasianku, tarik napas sebentar. bisa kok, lanjut pelan-pelan aja yaaa",
  "Desyku sayang, pelan-pelan aja, yang penting terus maju",
  "Istriku, percaya sama dirimu; kau sudah belajar banyak sayang, pasti bisa !!!",
  "Hasianku, satu langkah kecil hari ini mendekatkanmu sama goals, SEMANGAT !!!",
];

const screens = {
  loading: document.querySelector("#loading-screen"),
  error: document.querySelector("#error-screen"),
  home: document.querySelector("#home-screen"),
  quiz: document.querySelector("#quiz-screen"),
  result: document.querySelector("#result-screen"),
};

const state = {
  questions: [],
  answers: {},
  currentQuestion: 0,
  startedAt: null,
  finishedAt: null,
  motivationCount: 0,
  timerInterval: null,
  motivationTimeout: null,
};

const elements = {
  errorMessage: document.querySelector("#error-message"),
  questionTotal: document.querySelector("#question-total"),
  startButton: document.querySelector("#start-button"),
  restartButton: document.querySelector("#restart-button"),
  timer: document.querySelector("#timer"),
  progressLabel: document.querySelector("#progress-label"),
  answeredLabel: document.querySelector("#answered-label"),
  progressTrack: document.querySelector(".progress-track"),
  progressFill: document.querySelector("#progress-fill"),
  questionNumber: document.querySelector("#question-number"),
  questionText: document.querySelector("#question-text"),
  choices: document.querySelector("#choices"),
  questionGrid: document.querySelector("#question-grid"),
  previousButton: document.querySelector("#previous-button"),
  nextButton: document.querySelector("#next-button"),
  finishButton: document.querySelector("#finish-button"),
  sidebarProgress: document.querySelector("#sidebar-progress"),
  reviewButton: document.querySelector("#review-button"),
  newSessionButton: document.querySelector("#new-session-button"),
  resultTime: document.querySelector("#result-time"),
  resultCorrect: document.querySelector("#result-correct"),
  resultScore: document.querySelector("#result-score"),
  resultAnswered: document.querySelector("#result-answered"),
  resultUnanswered: document.querySelector("#result-unanswered"),
  motivationToast: document.querySelector("#motivation-toast"),
  motivationMessage: document.querySelector("#motivation-message"),
  dismissMotivation: document.querySelector("#dismiss-motivation"),
};

function showScreen(name) {
  for (const [screenName, element] of Object.entries(screens)) {
    element.hidden = screenName !== name;
  }
}

function validQuestionBank(data) {
  return Array.isArray(data) && data.length > 0 && data.every((item, index) =>
    item &&
    item.id === index + 1 &&
    typeof item.question === "string" &&
    item.question.trim().length > 0 &&
    Array.isArray(item.choices) &&
    item.choices.length === 4 &&
    item.choices.every((choice) => typeof choice === "string" && choice.trim().length > 0) &&
    Number.isInteger(item.correctAnswer) &&
    item.correctAnswer >= 0 &&
    item.correctAnswer < item.choices.length
  );
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      answers: state.answers,
      currentQuestion: state.currentQuestion,
      startedAt: state.startedAt,
      finishedAt: state.finishedAt,
      motivationCount: state.motivationCount,
    }));
  } catch (error) {
    console.error("Progres tidak dapat disimpan di browser.", error);
    document.querySelector("#saved-indicator").textContent = "Gagal menyimpan";
    document.querySelector("#saved-indicator").classList.add("save-error");
  }
}

function restoreState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object") return;

    const answers = saved.answers && typeof saved.answers === "object" ? saved.answers : {};
    for (const [questionId, choice] of Object.entries(answers)) {
      const question = state.questions[Number(questionId) - 1];
      if (question && Number.isInteger(choice) && choice >= 0 && choice < question.choices.length) {
        state.answers[questionId] = choice;
      }
    }

    const currentQuestion = Number(saved.currentQuestion);
    if (Number.isInteger(currentQuestion) && currentQuestion >= 0 && currentQuestion < state.questions.length) {
      state.currentQuestion = currentQuestion;
    }
    if (Number.isFinite(saved.startedAt) && saved.startedAt > 0) {
      state.startedAt = saved.startedAt;
    }
    if (Number.isFinite(saved.finishedAt) && saved.finishedAt >= state.startedAt) {
      state.finishedAt = saved.finishedAt;
    }
    if (Number.isInteger(saved.motivationCount) && saved.motivationCount >= 0) {
      state.motivationCount = saved.motivationCount;
    }
  } catch (error) {
    console.error("Progres tersimpan tidak dapat dibaca.", error);
  }
}

function answeredCount() {
  return Object.keys(state.answers).length;
}

function correctCount() {
  return state.questions.reduce((count, question) =>
    count + (state.answers[question.id] === question.correctAnswer ? 1 : 0), 0);
}

function formatDuration(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
}

function elapsedTime() {
  if (!state.startedAt) return 0;
  return (state.finishedAt || Date.now()) - state.startedAt;
}

function updateTimer() {
  elements.timer.textContent = formatDuration(elapsedTime());
}

function hideMotivation() {
  window.clearTimeout(state.motivationTimeout);
  elements.motivationToast.hidden = true;
}

function showMotivation(messageIndex) {
  const message = MOTIVATION_MESSAGES[messageIndex % MOTIVATION_MESSAGES.length];
  elements.motivationMessage.textContent = message;
  elements.motivationToast.hidden = false;
  window.clearTimeout(state.motivationTimeout);
  state.motivationTimeout = window.setTimeout(hideMotivation, 7000);
}

function checkMotivation() {
  if (!state.startedAt || state.finishedAt || screens.quiz.hidden) return;

  const dueCount = Math.floor(elapsedTime() / MOTIVATION_INTERVAL_MS);
  if (dueCount <= state.motivationCount || document.visibilityState !== "visible") return;

  state.motivationCount = dueCount;
  saveState();
  showMotivation(dueCount - 1);
}

function startTimer() {
  window.clearInterval(state.timerInterval);
  updateTimer();
  checkMotivation();
  if (!state.finishedAt) {
    state.timerInterval = window.setInterval(() => {
      updateTimer();
      checkMotivation();
    }, 1000);
  }
}

function renderHome() {
  showScreen("home");
  elements.questionTotal.textContent = String(state.questions.length);

  const hasSavedSession = Boolean(state.startedAt);
  elements.restartButton.hidden = !hasSavedSession;
  elements.startButton.textContent = !hasSavedSession
    ? "Mulai latihan"
    : state.finishedAt
      ? "Lihat hasil latihan"
      : "Lanjutkan latihan";
}

function renderQuestion() {
  const question = state.questions[state.currentQuestion];
  if (!question) return;

  elements.questionNumber.textContent = `SOAL ${question.id}`;
  elements.questionText.textContent = question.question;
  elements.choices.replaceChildren();

  question.choices.forEach((choiceText, index) => {
    const label = document.createElement("label");
    label.className = "choice";
    const isSelected = state.answers[question.id] === index;
    const isCorrect = index === question.correctAnswer;
    if (isSelected) label.classList.add("is-selected");
    if (state.finishedAt && isCorrect) label.classList.add("is-correct");
    if (state.finishedAt && isSelected && !isCorrect) label.classList.add("is-incorrect");

    const input = document.createElement("input");
    input.type = "radio";
    input.name = `question-${question.id}`;
    input.value = String(index);
    input.checked = state.answers[question.id] === index;
    input.disabled = Boolean(state.finishedAt);
    input.setAttribute("aria-label", `Pilihan ${LETTERS[index]}`);
    input.addEventListener("change", () => {
      state.answers[question.id] = index;
      state.finishedAt = null;
      saveState();
      renderQuestion();
      renderProgress();
    });

    const letter = document.createElement("span");
    letter.className = "choice-letter";
    letter.textContent = LETTERS[index];

    const text = document.createElement("span");
    text.textContent = choiceText;

    label.append(input, letter, text);
    if (state.finishedAt && (isCorrect || isSelected)) {
      const result = document.createElement("span");
      result.className = "choice-result";
      result.textContent = isCorrect
        ? question.correctAnswerNote
          ? `Kunci: ${question.correctAnswerNote}`
          : "Kunci jawaban"
        : "Jawabanmu";
      label.append(result);
    }
    elements.choices.append(label);
  });

  elements.previousButton.disabled = state.currentQuestion === 0;
  elements.nextButton.disabled = state.currentQuestion === state.questions.length - 1;
  document.querySelector("#saved-indicator").textContent = "Tersimpan otomatis";
  document.querySelector("#saved-indicator").classList.remove("save-error");
}

function renderProgress() {
  const total = state.questions.length;
  const answered = answeredCount();
  const percentage = total ? (answered / total) * 100 : 0;
  elements.progressLabel.textContent = `Soal ${state.currentQuestion + 1} dari ${total}`;
  elements.answeredLabel.textContent = `${answered} dijawab`;
  elements.sidebarProgress.textContent = `${answered}/${total}`;
  elements.progressFill.style.width = `${percentage}%`;
  elements.progressTrack.setAttribute("aria-valuenow", String(Math.round(percentage)));

  for (const button of elements.questionGrid.children) {
    const questionIndex = Number(button.dataset.questionIndex);
    const questionId = state.questions[questionIndex].id;
    button.classList.toggle("is-current", questionIndex === state.currentQuestion);
    button.classList.toggle("is-answered", Object.hasOwn(state.answers, questionId));
    button.setAttribute("aria-current", questionIndex === state.currentQuestion ? "step" : "false");
  }
}

function renderQuestionGrid() {
  const fragment = document.createDocumentFragment();
  state.questions.forEach((question, index) => {
    const button = document.createElement("button");
    button.className = "question-number-button";
    button.type = "button";
    button.textContent = String(question.id);
    button.dataset.questionIndex = String(index);
    button.setAttribute("aria-label", `Buka soal ${question.id}`);
    button.addEventListener("click", () => goToQuestion(index));
    fragment.append(button);
  });
  elements.questionGrid.replaceChildren(fragment);
}

function renderQuiz() {
  showScreen("quiz");
  renderQuestionGrid();
  renderQuestion();
  renderProgress();
  startTimer();
}

function goToQuestion(index) {
  if (index < 0 || index >= state.questions.length) return;
  state.currentQuestion = index;
  saveState();
  renderQuestion();
  renderProgress();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function finishSession() {
  const unanswered = state.questions.length - answeredCount();
  if (unanswered > 0 && !window.confirm(`Masih ada ${unanswered} soal yang belum dijawab. Selesaikan latihan sekarang?`)) {
    return;
  }

  state.finishedAt = Date.now();
  hideMotivation();
  saveState();
  renderResult();
}

function renderResult() {
  window.clearInterval(state.timerInterval);
  showScreen("result");
  const correct = correctCount();
  elements.resultTime.textContent = formatDuration(elapsedTime());
  elements.resultCorrect.textContent = `${correct} dari ${state.questions.length}`;
  elements.resultScore.textContent = `${Math.round((correct / state.questions.length) * 100)}%`;
  elements.resultAnswered.textContent = `${answeredCount()} dari ${state.questions.length}`;
  elements.resultUnanswered.textContent = `${state.questions.length - answeredCount()} soal`;
}

function resetSession() {
  if (!window.confirm("Mulai latihan baru? Progres dan jawaban pada sesi ini akan dihapus.")) return;
  window.clearInterval(state.timerInterval);
  state.answers = {};
  state.currentQuestion = 0;
  state.startedAt = null;
  state.finishedAt = null;
  state.motivationCount = 0;
  hideMotivation();
  localStorage.removeItem(STORAGE_KEY);
  renderHome();
}

async function initialize() {
  try {
    const response = await fetch("./questions.json");
    if (!response.ok) {
      throw new Error(`questions.json tidak dapat dimuat (HTTP ${response.status}).`);
    }

    const questionBank = await response.json();
    if (!validQuestionBank(questionBank)) {
      throw new Error("Format questions.json tidak sesuai: setiap soal harus memiliki empat pilihan.");
    }

    state.questions = questionBank;
    restoreState();
    renderHome();
  } catch (error) {
    console.error("Gagal memuat bank soal.", error);
    elements.errorMessage.textContent = error.message || "Terjadi kesalahan saat memuat bank soal.";
    showScreen("error");
  }
}

elements.startButton.addEventListener("click", () => {
  if (!state.startedAt) state.startedAt = Date.now();
  saveState();
  if (state.finishedAt) renderResult();
  else renderQuiz();
});

elements.restartButton.addEventListener("click", resetSession);
elements.previousButton.addEventListener("click", () => goToQuestion(state.currentQuestion - 1));
elements.nextButton.addEventListener("click", () => goToQuestion(state.currentQuestion + 1));
elements.finishButton.addEventListener("click", finishSession);
elements.reviewButton.addEventListener("click", renderQuiz);
elements.newSessionButton.addEventListener("click", resetSession);
elements.dismissMotivation.addEventListener("click", hideMotivation);
document.addEventListener("visibilitychange", checkMotivation);

initialize();

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const elements = {
  title: document.querySelector("#meetingTitle"),
  date: document.querySelector("#meetingDate"),
  participants: document.querySelector("#participants"),
  transcript: document.querySelector("#transcript"),
  emptyState: document.querySelector("#emptyState"),
  transcriptTemplate: document.querySelector("#transcriptItemTemplate"),
  actionTemplate: document.querySelector("#actionItemTemplate"),
  actionList: document.querySelector("#actionList"),
  summary: document.querySelector("#summary"),
  recordButton: document.querySelector("#recordButton"),
  recordButtonText: document.querySelector("#recordButtonText"),
  recordStatus: document.querySelector("#recordStatus"),
  statusText: document.querySelector("#statusText"),
  timer: document.querySelector("#timer"),
  interimText: document.querySelector("#interimText"),
  liveCaption: document.querySelector("#liveCaption"),
  supportWarning: document.querySelector("#supportWarning"),
  saveState: document.querySelector("#saveState"),
  addNoteButton: document.querySelector("#addNoteButton"),
  clearButton: document.querySelector("#clearButton"),
  addActionButton: document.querySelector("#addActionButton"),
  suggestSummaryButton: document.querySelector("#suggestSummaryButton"),
  exportButton: document.querySelector("#exportButton"),
  noteDialog: document.querySelector("#noteDialog"),
  noteForm: document.querySelector("#noteForm"),
  manualNote: document.querySelector("#manualNote"),
  saveManualNote: document.querySelector("#saveManualNote")
};

const STORAGE_KEY = "meeting-notes-v1";
let state = {
  title: "未命名會議",
  date: new Date().toISOString().slice(0, 10),
  participants: "",
  transcript: [],
  summary: "",
  actions: [{ text: "", done: false }],
  elapsedSeconds: 0
};

let recognition = null;
let isRecording = false;
let shouldRestart = false;
let timerId = null;
let saveTimer = null;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") {
      state = {
        ...state,
        ...saved,
        transcript: Array.isArray(saved.transcript) ? saved.transcript : [],
        actions: Array.isArray(saved.actions) && saved.actions.length
          ? saved.actions
          : [{ text: "", done: false }]
      };
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function saveState() {
  elements.saveState.innerHTML = '<span class="save-dot"></span>儲存中…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    elements.saveState.innerHTML = '<span class="save-dot"></span>已儲存於本機';
  }, 250);
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function renderTranscript() {
  elements.transcript.querySelectorAll(".transcript-item").forEach((item) => item.remove());
  elements.emptyState.hidden = state.transcript.length > 0;

  state.transcript.forEach((entry, index) => {
    const fragment = elements.transcriptTemplate.content.cloneNode(true);
    const item = fragment.querySelector(".transcript-item");
    item.querySelector("time").textContent = entry.time;
    item.querySelector("p").textContent = entry.text;
    item.querySelector("button").addEventListener("click", () => {
      state.transcript.splice(index, 1);
      renderTranscript();
      saveState();
    });
    elements.transcript.append(fragment);
  });

  elements.transcript.scrollTop = elements.transcript.scrollHeight;
}

function addTranscript(text) {
  const cleaned = text.trim();
  if (!cleaned) return;
  state.transcript.push({
    time: formatTime(state.elapsedSeconds),
    text: cleaned
  });
  renderTranscript();
  saveState();
}

function renderActions() {
  elements.actionList.innerHTML = "";
  state.actions.forEach((action, index) => {
    const fragment = elements.actionTemplate.content.cloneNode(true);
    const item = fragment.querySelector(".action-item");
    const checkbox = item.querySelector('input[type="checkbox"]');
    const textInput = item.querySelector(".action-text");
    checkbox.checked = action.done;
    textInput.value = action.text;

    checkbox.addEventListener("change", () => {
      state.actions[index].done = checkbox.checked;
      saveState();
    });

    textInput.addEventListener("input", () => {
      state.actions[index].text = textInput.value;
      saveState();
    });

    item.querySelector("button").addEventListener("click", (event) => {
      event.preventDefault();
      state.actions.splice(index, 1);
      if (!state.actions.length) state.actions.push({ text: "", done: false });
      renderActions();
      saveState();
    });

    elements.actionList.append(fragment);
  });
}

function updateTimer() {
  elements.timer.textContent = formatTime(state.elapsedSeconds);
}

function startTimer() {
  clearInterval(timerId);
  timerId = setInterval(() => {
    state.elapsedSeconds += 1;
    updateTimer();
    if (state.elapsedSeconds % 5 === 0) saveState();
  }, 1000);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
  saveState();
}

function updateRecordingUI(recording) {
  elements.recordButton.classList.toggle("recording", recording);
  elements.recordStatus.classList.toggle("recording", recording);
  elements.recordButtonText.textContent = recording
    ? "暫停記錄"
    : state.elapsedSeconds
      ? "繼續記錄"
      : "開始記錄";
  elements.statusText.textContent = recording ? "正在聆聽" : state.elapsedSeconds ? "已暫停" : "尚未開始";
  elements.liveCaption.hidden = !recording;
  if (!recording) elements.interimText.textContent = "";
}

function setupRecognition() {
  if (!SpeechRecognition) {
    elements.supportWarning.hidden = false;
    elements.recordButton.disabled = true;
    elements.recordButton.title = "目前瀏覽器不支援語音辨識";
    elements.recordButton.style.opacity = "0.5";
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = "zh-TW";
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onresult = (event) => {
    let interim = "";
    let finalText = "";
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const text = event.results[index][0].transcript;
      if (event.results[index].isFinal) finalText += text;
      else interim += text;
    }
    elements.interimText.textContent = interim;
    if (finalText) addTranscript(finalText);
  };

  recognition.onerror = (event) => {
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      stopRecording();
      elements.supportWarning.hidden = false;
      elements.supportWarning.textContent = "無法使用麥克風。請在瀏覽器網址列旁允許麥克風權限後再試一次。";
    }
    if (event.error === "no-speech") {
      elements.interimText.textContent = "等待語音…";
    }
  };

  recognition.onend = () => {
    if (shouldRestart) {
      try {
        recognition.start();
      } catch {
        setTimeout(() => shouldRestart && recognition.start(), 250);
      }
    }
  };
}

function startRecording() {
  if (!recognition) return;
  shouldRestart = true;
  isRecording = true;
  try {
    recognition.start();
  } catch {
    // Recognition may already be active after an automatic restart.
  }
  startTimer();
  updateRecordingUI(true);
}

function stopRecording() {
  shouldRestart = false;
  isRecording = false;
  if (recognition) recognition.stop();
  stopTimer();
  updateRecordingUI(false);
}

function buildSuggestedSummary() {
  const lines = state.transcript
    .map((entry) => entry.text.trim())
    .filter(Boolean);

  if (!lines.length) {
    elements.summary.focus();
    elements.summary.placeholder = "目前沒有逐字稿可整理，請先記錄會議內容。";
    return;
  }

  const keywords = ["決定", "確認", "結論", "需要", "預計", "完成", "負責", "下週", "截止"];
  const important = lines.filter((line) => keywords.some((keyword) => line.includes(keyword)));
  const selected = (important.length ? important : lines).slice(0, 5);
  state.summary = selected.map((line) => `• ${line}`).join("\n");
  elements.summary.value = state.summary;
  saveState();
}

function exportNotes() {
  const actions = state.actions
    .filter((action) => action.text.trim())
    .map((action) => `- [${action.done ? "x" : " "}] ${action.text.trim()}`)
    .join("\n") || "（無）";
  const transcript = state.transcript
    .map((entry) => `[${entry.time}] ${entry.text}`)
    .join("\n") || "（無）";
  const content = [
    `# ${state.title || "未命名會議"}`,
    "",
    `日期：${state.date || "未填寫"}`,
    `參與者：${state.participants || "未填寫"}`,
    `會議時長：${formatTime(state.elapsedSeconds)}`,
    "",
    "## 會議重點",
    state.summary || "（無）",
    "",
    "## 待辦事項",
    actions,
    "",
    "## 會議逐字稿",
    transcript,
    ""
  ].join("\n");

  const blob = new Blob(["\ufeff", content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeTitle = (state.title || "會議紀錄").replace(/[\\/:*?"<>|]/g, "-");
  link.href = url;
  link.download = `${safeTitle}-${state.date || "未定日期"}.md`;
  link.click();
  URL.revokeObjectURL(url);
}

function bindEvents() {
  elements.recordButton.addEventListener("click", () => {
    if (isRecording) stopRecording();
    else startRecording();
  });

  [
    [elements.title, "title"],
    [elements.date, "date"],
    [elements.participants, "participants"],
    [elements.summary, "summary"]
  ].forEach(([element, key]) => {
    element.addEventListener("input", () => {
      state[key] = element.value;
      saveState();
    });
  });

  elements.addNoteButton.addEventListener("click", () => {
    elements.noteDialog.showModal();
    setTimeout(() => elements.manualNote.focus(), 50);
  });

  elements.noteForm.addEventListener("submit", (event) => {
    if (event.submitter !== elements.saveManualNote) return;
    event.preventDefault();
    addTranscript(elements.manualNote.value);
    elements.manualNote.value = "";
    elements.noteDialog.close();
  });

  elements.clearButton.addEventListener("click", () => {
    if (!state.transcript.length) return;
    const confirmed = window.confirm("確定要清除所有逐字稿嗎？此動作無法復原。");
    if (!confirmed) return;
    state.transcript = [];
    renderTranscript();
    saveState();
  });

  elements.addActionButton.addEventListener("click", () => {
    state.actions.push({ text: "", done: false });
    renderActions();
    const inputs = elements.actionList.querySelectorAll(".action-text");
    inputs[inputs.length - 1].focus();
    saveState();
  });

  elements.suggestSummaryButton.addEventListener("click", buildSuggestedSummary);
  elements.exportButton.addEventListener("click", exportNotes);
  window.addEventListener("beforeunload", () => {
    if (isRecording) recognition.stop();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  });
}

function initialize() {
  loadState();
  elements.title.value = state.title;
  elements.date.value = state.date;
  elements.participants.value = state.participants;
  elements.summary.value = state.summary;
  renderTranscript();
  renderActions();
  updateTimer();
  setupRecognition();
  updateRecordingUI(false);
  bindEvents();
}

initialize();

// ============================================================
// STATE
// ============================================================
const CONFIG = {
  className: '',
  subjects: [],
  averages: [],
  redLine: 30,
  passLine: 60,
  examDate: '2026-08-01'
};

const STUDENT = {
  number: '',
  name: '',
  scores: [],
  zones: [],
  profile: null,
  plan: []
};

let radarChart = null;

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);

  if (params.has('s')) {
    CONFIG.className  = params.get('c') || '';
    CONFIG.subjects   = params.get('s').split(',');
    CONFIG.averages   = params.get('a').split(',').map(Number);
    CONFIG.redLine    = Number(params.get('r') || 30);
    CONFIG.passLine   = Number(params.get('p') || 60);
    CONFIG.examDate   = params.get('e') || '2026-08-01';
    showStudentApp();
  } else {
    showSetup();
  }
});

// ============================================================
// SETUP — TEACHER
// ============================================================
const DEFAULT_SUBJECTS = ['国語', '数学', '英語', '理科', '社会', '保健体育', '芸術', '情報'];
const DEFAULT_AVERAGES  = [68, 65, 62, 70, 66, 75, 72, 74];

function showSetup() {
  document.getElementById('setup-screen').classList.remove('hidden');
  DEFAULT_SUBJECTS.forEach((s, i) => addSubjectRow(s, DEFAULT_AVERAGES[i]));
}

function addSubjectRow(name = '', avg = 65) {
  const list = document.getElementById('subjects-list');
  const div = document.createElement('div');
  div.className = 'subject-row';
  div.innerHTML = `
    <input type="text"   class="subject-name" placeholder="科目名" value="${name}">
    <input type="number" class="subject-avg"  placeholder="平均点" value="${avg}" min="0" max="100">
    <button class="btn-remove" onclick="this.parentElement.remove()">✕</button>
  `;
  list.appendChild(div);
}

function generateURL() {
  const className = document.getElementById('setup-class').value.trim() || '1年';
  const red  = document.getElementById('setup-red').value;
  const pass = document.getElementById('setup-pass').value;
  const exam = document.getElementById('setup-exam').value;

  if (Number(red) >= Number(pass)) {
    alert('赤点ラインは合格ラインより低く設定してください');
    return;
  }

  const rows = document.querySelectorAll('.subject-row');
  const subjects = [], averages = [];
  rows.forEach(row => {
    const name = row.querySelector('.subject-name').value.trim();
    const avg  = row.querySelector('.subject-avg').value;
    if (name) { subjects.push(name); averages.push(avg); }
  });

  if (subjects.length === 0) {
    alert('科目を1つ以上追加してください');
    return;
  }

  const base = window.location.href.split('?')[0];
  const url  = new URL(base);
  url.searchParams.set('c', className);
  url.searchParams.set('s', subjects.join(','));
  url.searchParams.set('a', averages.join(','));
  url.searchParams.set('r', red);
  url.searchParams.set('p', pass);
  url.searchParams.set('e', exam);

  document.getElementById('url-text').textContent = url.toString();
  document.getElementById('url-result').classList.remove('hidden');
}

function copyURL() {
  const text = document.getElementById('url-text').textContent;
  navigator.clipboard.writeText(text).then(() => flashButton('copy-url-btn', 'コピーしました！'));
}

// ============================================================
// STUDENT APP
// ============================================================
function showStudentApp() {
  document.getElementById('student-screen').classList.remove('hidden');
  document.getElementById('class-display').textContent = CONFIG.className;

  const container = document.getElementById('score-inputs');
  CONFIG.subjects.forEach((subject, i) => {
    const div = document.createElement('div');
    div.className = 'score-row';
    div.innerHTML = `
      <label>${subject}</label>
      <input type="number" id="score-${i}" min="0" max="100" placeholder="0〜100">
      <span class="avg-hint">平均 ${CONFIG.averages[i]}点</span>
    `;
    container.appendChild(div);
  });
}

function goToStep(step) {
  if (step === 2) {
    const num  = document.getElementById('student-number').value.trim();
    const name = document.getElementById('student-name').value.trim();
    if (!num || !name) { alert('出席番号と氏名を入力してください'); return; }
    STUDENT.number = num;
    STUDENT.name   = name;
  }
  if (step === 5) generateSubmitText();

  document.querySelectorAll('.step-content').forEach(el => el.classList.add('hidden'));
  document.getElementById(`step-${step}`).classList.remove('hidden');

  document.querySelectorAll('.prog-step').forEach(el => {
    const s = Number(el.dataset.step);
    el.classList.toggle('active', s === step);
    el.classList.toggle('done',   s < step);
  });

  window.scrollTo(0, 0);
}

// ============================================================
// ANALYSIS
// ============================================================

// Zones: red=赤点危機, yellow=合格圏外, green=要改善(平均以下), blue=得意(平均以上)
function getZone(score, red, pass, avg) {
  if (score <= red)  return 'red';
  if (score <= pass) return 'yellow';
  if (score <= avg)  return 'green';
  return 'blue';
}

const ZONE_INFO = {
  red:    { label: '🔴 赤点危機',              cls: 'zone-red',    priority: 0 },
  yellow: { label: '🟡 合格圏外',              cls: 'zone-yellow', priority: 1 },
  green:  { label: '🟢 要改善（偏差値50未満）', cls: 'zone-green',  priority: 2 },
  blue:   { label: '🔵 得意（偏差値50以上）',   cls: 'zone-blue',   priority: 3 }
};

const PROFILES = [
  {
    check: (c, n) => c.red >= 2,
    icon: '🚨', name: '赤点解消最優先',
    desc: '複数の赤点科目がある。まず赤点を解消することが最優先。',
    strategy: '赤点科目に学習時間の6割以上を投入。週4日以上で集中的に取り組もう。'
  },
  {
    check: (c, n) => c.red === 1,
    icon: '⚡', name: '一点突破型',
    desc: '赤点科目が1つある。まずその1科目を合格ラインに乗せよう。',
    strategy: '赤点科目に週3〜4日充てる。他の科目は現状維持でOK。'
  },
  {
    check: (c, n) => c.yellow + c.green > n / 2,
    icon: '📈', name: '底上げ型',
    desc: '平均以下の科目が多い。偏差値を全体的に底上げする必要がある。',
    strategy: '日ごとに科目をローテーション。毎日少しずつ全科目を底上げしよう。'
  },
  {
    check: (c, n) => c.blue > n / 2 && c.red === 0 && c.yellow === 0,
    icon: '⭐', name: '得意強化型',
    desc: '多くの科目が平均以上。強みをさらに伸ばしながら苦手を安定させよう。',
    strategy: '得意科目で高得点を狙いつつ、平均以下の科目は週2〜3日で補強。'
  },
  {
    check: (c, n) => c.green >= 1,
    icon: '⚖️', name: 'バランス改善型',
    desc: '合格はしているが平均を下回っている科目がある。偏差値の底上げが鍵。',
    strategy: '平均以下の科目に週2〜3日を充て、得意科目の維持も忘れずに。'
  },
  {
    check: () => true,
    icon: '🚀', name: '安定発展型',
    desc: '全科目が平均以上。さらに高みを目指せる状態。',
    strategy: '得意科目を伸ばしてクラストップを狙おう。全科目でさらなる上を目指せ。'
  }
];

function getProfile(zones) {
  const c = { red: 0, yellow: 0, green: 0, blue: 0 };
  zones.forEach(z => c[z]++);
  return PROFILES.find(p => p.check(c, zones.length));
}

function analyzeScores() {
  const scores = [];
  for (let i = 0; i < CONFIG.subjects.length; i++) {
    const val = document.getElementById(`score-${i}`).value;
    if (val === '') { alert(`「${CONFIG.subjects[i]}」の点数を入力してください`); return; }
    scores.push(Number(val));
  }

  STUDENT.scores  = scores;
  STUDENT.zones   = scores.map((s, i) => getZone(s, CONFIG.redLine, CONFIG.passLine, CONFIG.averages[i]));
  STUDENT.profile = getProfile(STUDENT.zones);

  renderAnalysis();
  generatePlan();
  goToStep(3);
}

function renderAnalysis() {
  const p = STUDENT.profile;
  document.getElementById('profile-box').innerHTML = `
    <div class="profile-card">
      <div class="profile-icon">${p.icon}</div>
      <div class="profile-info">
        <div class="profile-name">${p.name}</div>
        <div class="profile-desc">${p.desc}</div>
        <div class="profile-strategy"><strong>作戦：</strong>${p.strategy}</div>
      </div>
    </div>
  `;

  // Subject zones
  const el = document.getElementById('subject-zones');
  el.innerHTML = '';
  CONFIG.subjects.forEach((s, i) => {
    const zone = STUDENT.zones[i];
    const info = ZONE_INFO[zone];
    const diff = STUDENT.scores[i] - CONFIG.averages[i];
    const diffStr = diff >= 0 ? `+${diff}` : `${diff}`;

    const div = document.createElement('div');
    div.className = `zone-row ${info.cls}`;
    div.innerHTML = `
      <span class="zone-subject">${s}</span>
      <span class="zone-score">${STUDENT.scores[i]}点</span>
      <span class="zone-badge">${info.label}</span>
      <span class="zone-diff">平均比 ${diffStr}</span>
    `;
    el.appendChild(div);
  });

  // Radar chart
  if (radarChart) radarChart.destroy();
  const ctx = document.getElementById('radar-chart').getContext('2d');
  radarChart = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: CONFIG.subjects,
      datasets: [
        {
          label: 'あなた',
          data: STUDENT.scores,
          backgroundColor: 'rgba(99,102,241,0.2)',
          borderColor: 'rgb(99,102,241)',
          pointBackgroundColor: 'rgb(99,102,241)',
          borderWidth: 2, pointRadius: 4
        },
        {
          label: 'クラス平均（偏差値50）',
          data: CONFIG.averages,
          backgroundColor: 'rgba(156,163,175,0.1)',
          borderColor: 'rgb(156,163,175)',
          borderWidth: 1.5, pointRadius: 2,
          borderDash: [4, 4]
        },
        {
          label: `合格ライン(${CONFIG.passLine}点)`,
          data: Array(CONFIG.subjects.length).fill(CONFIG.passLine),
          backgroundColor: 'transparent',
          borderColor: 'rgb(239,68,68)',
          borderWidth: 1, pointRadius: 0,
          borderDash: [2, 3]
        }
      ]
    },
    options: {
      responsive: true,
      scales: { r: { min: 0, max: 100, ticks: { stepSize: 20 } } },
      plugins: { legend: { position: 'bottom', labels: { font: { size: 12 } } } }
    }
  });
}

// ============================================================
// STUDY PLAN
// ============================================================
function generatePlan() {
  const today = new Date();
  const exam  = new Date(CONFIG.examDate);
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  const totalWeeks = Math.max(1, Math.ceil((exam - today) / msPerWeek));

  // Sort subjects by priority (red=0 first, blue=3 last)
  const sorted = CONFIG.subjects
    .map((name, i) => ({ name, zone: STUDENT.zones[i], score: STUDENT.scores[i], avg: CONFIG.averages[i] }))
    .sort((a, b) => ZONE_INFO[a.zone].priority - ZONE_INFO[b.zone].priority);

  const urgent   = sorted.filter(s => s.zone === 'red' || s.zone === 'yellow');
  const belowAvg = sorted.filter(s => s.zone === 'red' || s.zone === 'yellow' || s.zone === 'green');
  const all      = sorted;

  STUDENT.plan = [];

  for (let w = 0; w < totalWeeks; w++) {
    const start = new Date(today);
    start.setDate(today.getDate() + w * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    const ratio = w / totalWeeks;
    let focus, phaseCls, note;

    if (w === totalWeeks - 1) {
      focus    = all.map(s => ({ name: s.name, zone: s.zone }));
      phaseCls = 'week-phase-final';
      note     = '試験直前。全科目の重要ポイントを確認！';
    } else if (ratio < 0.4) {
      // Phase 1: urgent subjects first
      const targets = urgent.length > 0 ? urgent : belowAvg.length > 0 ? belowAvg : all;
      focus    = targets.map(s => ({ name: s.name, zone: s.zone }));
      phaseCls = 'week-phase-1';
      note     = urgent.length > 0
        ? '赤点・合格圏外の科目を集中攻略。毎日コツコツ続けよう'
        : '平均以下の科目（偏差値50未満）を重点的に取り組もう';
    } else if (ratio < 0.75) {
      // Phase 2: all below average
      focus    = (belowAvg.length > 0 ? belowAvg : all).map(s => ({ name: s.name, zone: s.zone }));
      phaseCls = 'week-phase-2';
      note     = '全体的な底上げを図ろう。得意科目は維持しながら苦手を削る';
    } else {
      // Phase 3: all subjects + strengthen
      focus    = all.map(s => ({ name: s.name, zone: s.zone }));
      phaseCls = 'week-phase-3';
      note     = '全科目バランスよく仕上げ。得意科目でさらに高みを目指そう';
    }

    STUDENT.plan.push({
      week: w + 1,
      start: formatDate(start),
      end:   formatDate(end),
      focus, phaseCls, note, memo: ''
    });
  }

  renderPlan();
}

function formatDate(d) {
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function renderPlan() {
  const container = document.getElementById('weekly-plan');
  container.innerHTML = '';

  STUDENT.plan.forEach((week, wi) => {
    const div = document.createElement('div');
    div.className = 'week-card';

    const phaseLabel = {
      'week-phase-1':     '重点対策',
      'week-phase-2':     '底上げ',
      'week-phase-3':     '総仕上げ',
      'week-phase-final': '直前対策'
    }[week.phaseCls] || '';

    div.innerHTML = `
      <div class="week-header">
        <span class="week-num">第${week.week}週</span>
        <span class="week-dates">${week.start}〜${week.end}</span>
        <span class="week-phase ${week.phaseCls}">${phaseLabel}</span>
      </div>
      <div class="week-focus">
        ${week.focus.map(f =>
          `<span class="focus-tag priority-${f.zone}">${f.name}</span>`
        ).join('')}
      </div>
      <div class="week-note">${week.note}</div>
      <textarea class="week-memo" placeholder="目標・やることメモ（自由記入）"
        oninput="STUDENT.plan[${wi}].memo = this.value">${week.memo}</textarea>
    `;
    container.appendChild(div);
  });
}

// ============================================================
// SUBMIT TEXT
// ============================================================
function generateSubmitText() {
  const lines = [];
  lines.push('【学習計画提出】');
  lines.push(`クラス：${CONFIG.className}`);
  lines.push(`出席番号：${STUDENT.number}　氏名：${STUDENT.name}`);
  lines.push('');
  lines.push('【中間試験結果】');
  CONFIG.subjects.forEach((s, i) => {
    const info = ZONE_INFO[STUDENT.zones[i]];
    const diff = STUDENT.scores[i] - CONFIG.averages[i];
    const diffStr = diff >= 0 ? `+${diff}` : `${diff}`;
    lines.push(`${s}：${STUDENT.scores[i]}点　${info.label}　（平均${CONFIG.averages[i]}点 / ${diffStr}）`);
  });
  lines.push('');
  lines.push(`【学習プロフィール】${STUDENT.profile.icon} ${STUDENT.profile.name}`);
  lines.push(STUDENT.profile.desc);
  lines.push(`作戦：${STUDENT.profile.strategy}`);
  lines.push('');
  lines.push(`【${STUDENT.plan.length}週間学習計画】`);
  STUDENT.plan.forEach(week => {
    const subjects = week.focus.map(f => f.name).join('・');
    lines.push(`第${week.week}週（${week.start}〜${week.end}）：${subjects}`);
    if (week.memo.trim()) lines.push(`  → ${week.memo.trim()}`);
  });

  document.getElementById('submit-text').value = lines.join('\n');
}

function copySubmitText() {
  const text = document.getElementById('submit-text').value;
  navigator.clipboard.writeText(text).then(() => flashButton('copy-submit-btn', 'コピーしました！'));
}

// ============================================================
// UTILS
// ============================================================
function flashButton(id, msg) {
  const btn = document.getElementById(id);
  const orig = btn.textContent;
  btn.textContent = msg;
  setTimeout(() => { btn.textContent = orig; }, 2000);
}

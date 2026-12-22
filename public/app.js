const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const ERRORS = {
  not_configured: 'Hevy connection is not configured yet on this deployment. The sample report below shows exactly how RepMirror works.',
  access_denied: 'You declined the Hevy connection. Nothing was read. You can reconnect any time.',
  bad_state: 'That sign-in link expired. Please connect again.',
  token_exchange: 'Hevy sign-in could not be completed. Please try again.',
  no_code: 'Hevy sign-in could not be completed. Please try again.',
};

function setLine(summary) {
  if (!summary) return '—';
  const parts = summary.sets.map((s) => `${s.weightKg ?? '—'} kg × ${s.reps ?? '—'}`);
  return `${summary.setCount} sets · ${parts.join(', ')}`;
}

function renderReport(report, sample) {
  const badge = { completed: 'Completed', partial: 'Partial', missed: 'Missed', added: 'Added', 'extra-sets': 'Extra sets' };
  const rows = report.rows.map((r) => `
    <tr>
      <td><strong>${esc(r.title)}</strong><br><span class="tag ${r.status}">${badge[r.status]}</span></td>
      <td>${esc(setLine(r.planned))}</td>
      <td>${esc(setLine(r.completed))}</td>
      <td>${r.setDiff > 0 ? '+' : ''}${r.setDiff}${r.weightDiffKg != null && r.weightDiffKg !== 0 ? `<br><span class="fine">top weight ${r.weightDiffKg > 0 ? '+' : ''}${r.weightDiffKg} kg</span>` : ''}</td>
    </tr>`).join('');
  $('result').innerHTML = `
    ${sample ? '<p class="sample">SAMPLE DATA — not your Hevy data</p>' : ''}
    <h2>The Mirror Report</h2>
    <p class="fine">${esc(report.planTitle)} vs ${esc(report.workoutTitle)}${report.workoutStartTime ? ' · ' + esc(new Date(report.workoutStartTime).toLocaleString()) : ''}</p>
    <div class="score"><div><strong>${report.completionPct ?? '—'}%</strong><span>of planned sets completed</span></div>
    <div><strong>${report.plannedSets}</strong><span>planned sets</span></div>
    <div><strong>${report.completedSets}</strong><span>logged sets</span></div></div>
    <table><thead><tr><th>Exercise</th><th>Planned</th><th>Completed</th><th>Set diff</th></tr></thead><tbody>${rows}</tbody></table>
    ${report.nextSession.length ? `<h3>Before your next session</h3><ul>${report.nextSession.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '<p>Every planned exercise was completed. Nothing to review.</p>'}
    <details><summary>How this is calculated</summary><p class="fine">Exercises are matched by Hevy exercise template, then exact title. Unmatched exercises are shown as Missed or Added — never guessed. Completion counts at most the planned sets per exercise, so extra work cannot hide a missed exercise. Weights are shown as logged in Hevy (kg).</p></details>`;
}

function renderReview(review) {
  $('result').innerHTML = `
    <h2>Routine review</h2>
    <p>You have a plan but no completed workout to compare yet, so here is your plan itself — no completion rate is invented.</p>
    <p class="fine">${esc(review.planTitle)} · ${review.exerciseCount} exercises · ${review.totalSets} sets${review.duplicates.length ? ' · repeated: ' + esc(review.duplicates.join(', ')) : ''}</p>
    <table><thead><tr><th>Exercise</th><th>Planned</th></tr></thead>
    <tbody>${review.rows.map((r) => `<tr><td><strong>${esc(r.title)}</strong></td><td>${esc(setLine(r))}</td></tr>`).join('')}</tbody></table>
    <p>Log one workout from this routine in Hevy, then come back for the full Mirror Report.</p>`;
}

async function loadDemo() {
  const data = await (await fetch('/api/demo')).json();
  renderReport(data.report, true);
}

async function loadData(params = '') {
  const res = await fetch('/api/data' + params);
  if (res.status === 401) return false;
  const data = await res.json();
  if (!res.ok) {
    $('error').hidden = false;
    $('error').textContent = ERRORS[data.error] ?? 'Something went wrong reading your Hevy data.';
    return true;
  }
  $('account').innerHTML = `Connected to Hevy${data.username ? ' as <strong>' + esc(data.username) + '</strong>' : ''} · read-only <button class="btn small" id="logoutBtn" type="button">Disconnect</button>`;
  $('logoutBtn').onclick = async () => { await fetch('/api/auth/logout', { method: 'POST' }); location.href = '/'; };

  if (data.routines.length || data.workouts.length) {
    $('picker').hidden = false;
    $('routineSel').innerHTML = data.routines.map((r) => `<option value="${esc(r.id)}">${esc(r.title)} (${r.exerciseCount} exercises)</option>`).join('');
    $('workoutSel').innerHTML = data.workouts.map((w) => `<option value="${esc(w.id)}">${esc(w.title)}${w.startTime ? ' · ' + esc(new Date(w.startTime).toLocaleDateString()) : ''}</option>`).join('');
    if (data.selected) { $('routineSel').value = data.selected.routineId; $('workoutSel').value = data.selected.workoutId; }
    $('compareBtn').onclick = () => loadData(`?routineId=${encodeURIComponent($('routineSel').value)}&workoutId=${encodeURIComponent($('workoutSel').value)}`);
  }

  if (data.mode === 'mirror') renderReport(data.report, false);
  else if (data.mode === 'routine-review') renderReview(data.review);
  else if (data.mode === 'workout-only')
    $('result').innerHTML = '<h2>One workout found, no routine yet</h2><p>Create a routine in Hevy, train from it once, and RepMirror can compare plan vs proof. Meanwhile, here is the sample report:</p>';
  else
    $('result').innerHTML = '<h2>Connected — no routines or workouts yet</h2><p>That is fine. Create a routine in Hevy and log one workout; RepMirror needs just one of each. Meanwhile, here is the sample report:</p>';
  if (data.mode === 'workout-only' || data.mode === 'empty') {
    const demo = await (await fetch('/api/demo')).json();
    const div = document.createElement('div');
    $('result').appendChild(div);
    const prev = $('result').innerHTML;
    renderReport(demo.report, true);
    $('result').innerHTML = prev + $('result').innerHTML;
  }
  return true;
}

(async () => {
  const params = new URLSearchParams(location.search);
  const err = params.get('error');
  if (err && ERRORS[err]) { $('error').hidden = false; $('error').textContent = ERRORS[err]; }
  $('demoBtn').onclick = loadDemo;
  const connected = await loadData().catch(() => false);
  if (!connected && !err) await loadDemo();
})();

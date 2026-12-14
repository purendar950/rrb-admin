/* INSERT into index.html's main script scope (near toggleFlag, line ~2339).
   Replaces the bare toggleFlag(qid) call on the Report button at line ~15220.
   Uses the app's existing sbCfg()/sbReq()/sbSession() helpers. */
function openReportModal(qid, context) {
  const cfg = sbCfg();
  if (!cfg.url || !cfg.key) { toast('Reporting is not configured on this build'); return; }
  const sess = sbSession();
  if (!sess || !sess.access_token) {
    if (typeof openAuthPage === 'function') openAuthPage('signin');
    toast('Sign in to report a question');
    return;
  }
  const kinds = [
    ['wrong_key', 'Wrong answer key'], ['typo', 'Typo in question / solution'],
    ['hindi', 'Hindi translation'], ['image', 'Missing / broken image'], ['other', 'Something else'],
  ];
  let kind = 'wrong_key';
  const ov = document.createElement('div');
  ov.className = 'dlg-ov';
  const box = document.createElement('div');
  box.className = 'dlg-box';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.innerHTML = '<h3 style="margin:0 0 8px">Report a question</h3>' +
    '<p style="font-size:12px;color:var(--muted);margin-bottom:10px">' + esc(qid) + '</p>' +
    kinds.map(([v, l], i) => '<label style="display:block;padding:5px 0"><input type="radio" name="rptKind" value="' + v + '"' + (i === 0 ? ' checked' : '') + '> ' + l + '</label>').join('') +
    '<textarea id="rptNote" maxlength="500" rows="4" placeholder="What is wrong?" style="width:100%;margin:10px 0;padding:8px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--ink)"></textarea>' +
    '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn-ghost" id="rptCancel">Cancel</button><button class="btn-blue" id="rptSend">Send report</button></div>';
  ov.appendChild(box);
  document.body.appendChild(ov);
  const close = () => ov.remove();
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  box.querySelector('#rptCancel').onclick = close;
  box.querySelectorAll('input[name=rptKind]').forEach(r => r.onchange = () => { kind = r.value; });
  box.querySelector('#rptSend').onclick = async () => {
    const note = box.querySelector('#rptNote').value.trim();
    if (note.length < 5) { toast('Please describe the problem (at least 5 characters)'); return; }
    const btn = box.querySelector('#rptSend');
    btn.disabled = true;
    try {
      const rows = await sbReq('/rest/v1/question_reports', {
        method: 'POST',
        body: JSON.stringify({
          qid, user_id: sbUid(sess), kind, note,
          context: { exam: context && context.exam, mock: context && context.mock, shown: context && context.shown },
        }),
      }, true, { Prefer: 'return=representation' });
      if (rows && rows.error) throw new Error(rows.error);
      if (typeof toggleFlag === 'function') toggleFlag(qid);
      toast('Report sent — thank you', 'success');
      close();
    } catch (e) {
      toast(/duplicate/i.test(e.message) ? 'You already reported this question' : e.message, 'danger');
      btn.disabled = false;
    }
  };
}

// At the Report button handler:
//   openReportModal(q.qid, { exam: activeExam, mock: activeMockName, shown: q.a });

/* INSERT into index.html's main script scope. Add a "Contact support" button in the profile screen. */
function openSupportModal() {
  const cfg = sbCfg();
  const sess = sbSession();
  if (!sess || !sess.access_token) { openAuthPage('signin'); toast('Sign in to contact support'); return; }
  const ov = document.createElement('div');
  ov.className = 'dlg-ov';
  const box = document.createElement('div');
  box.className = 'dlg-box';
  box.setAttribute('role', 'dialog');
  box.innerHTML = '<h3 style="margin:0 0 8px">Contact support</h3>' +
    '<input id="supSubj" maxlength="120" placeholder="Subject" style="width:100%;margin:6px 0;padding:8px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--ink)">' +
    '<textarea id="supBody" rows="5" maxlength="5000" placeholder="Describe your problem" style="width:100%;margin:6px 0;padding:8px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--ink)"></textarea>' +
    '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn-ghost" id="supCancel">Cancel</button><button class="btn-blue" id="supSend">Send</button></div>';
  ov.appendChild(box);
  document.body.appendChild(ov);
  const close = () => ov.remove();
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  box.querySelector('#supCancel').onclick = close;
  box.querySelector('#supSend').onclick = async () => {
    const subject = box.querySelector('#supSubj').value.trim();
    const body = box.querySelector('#supBody').value.trim();
    if (subject.length < 3 || body.length < 10) { toast('Add a subject and a longer description'); return; }
    try {
      await sbReq('/rest/v1/support_tickets', {
        method: 'POST',
        body: JSON.stringify({ user_id: sbUid(sess), subject, body }),
      }, true, { Prefer: 'return=minimal' });
      toast('Ticket sent — support will reply', 'success');
      close();
    } catch (e) { toast(e.message, 'danger'); }
  };
}

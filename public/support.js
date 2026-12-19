// Separate the support message from the current report, conversation and letter.
(() => {
  'use strict'
  const area = location.pathname.split('/')[1]
  const consult = area === '31'
  const actions = document.querySelector(consult ? '.top #tools' : '#envelope > header .actions')
  if (!actions || !window.T06 || !['31', '33'].includes(area)) return
  const title = consult ? '联系顾问' : '工具支持'
  const agent = consult ? '企业顾问' : '技术支持'
  const hint = consult
    ? '只发送下方留言，不会附上诊断报告或 AI 对话。请勿填写联系方式、个人资料或商业机密。'
    : '只发送下方留言，不会附上信件。请勿填写口令、密文、信件内容、联系方式或个人资料。技术支持无法找回口令。'
  const prompt = consult ? '例如，库存盘点方案应该先在哪个环节试行？' : '例如，写入 NFC 卡时提示容量不足，如何处理？'
  const api = (op, data) => T06.request('admin', op, data)
  const element = (tag, cls, label) => {
    const el = document.createElement(tag)
    el.className = cls
    if (label != null) el.textContent = label
    if (tag === 'button') el.type = 'button'
    return el
  }
  // This runs after the capsule captures its offline shell. Support never travels with an export.
  const opener = element('button', 'mini')
  opener.id = 'supportOpen'
  opener.setAttribute('aria-haspopup', 'dialog')
  opener.setAttribute('aria-controls', 'supportBox')
  opener.innerHTML = '<svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14v-2a9 9 0 0 1 18 0v4c0 3.3-2.7 5.5-6.5 5.5M3 12h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-.5A1.5 1.5 0 0 1 3 16.5Zm18 0h-2a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h1"/><path d="M12 21.5h2"/></svg>'
  opener.append(title)
  opener.setAttribute('aria-label', title)
  opener.title = title
  actions.before(opener)
  const dialog = document.createElement('dialog')
  dialog.id = 'supportBox'
  dialog.setAttribute('aria-labelledby', 'supportTitle')
  dialog.innerHTML = `
    <div class="support-head">
      <h2 id="supportTitle">${title}</h2>
      <button id="supportClose" type="button" aria-label="关闭留言窗口" autofocus>×</button>
    </div>
    <div class="support-body">
      <form id="supportForm">
        <label for="supportMessage">给${agent}留言</label>
        <p id="supportHint">${hint}</p>
        <textarea id="supportMessage" aria-describedby="supportHint" autocomplete="off"
          maxlength="400" required rows="3" placeholder="${prompt}"></textarea>
        <div class="support-tools">
          <span id="supportCount">0 / 400</span>
          <button class="primary" id="supportSend" type="submit">发送留言</button>
        </div>
      </form>
      <div id="supportFeedback" role="status"></div>
      <div class="support-tools">
        <h3>我的留言 <span id="supportTotal"></span></h3>
        <button type="button" class="support-link" id="supportRefresh">刷新回复</button>
      </div>
      <p id="supportScope"></p>
      <div id="supportList"></div>
    </div>`
  document.body.append(dialog)
  const get = id => dialog.querySelector('#support' + id)
  const message = get('Message'), list = get('List'), refresh = get('Refresh')
  const send = get('Send'), feedback = get('Feedback')
  const time = new Intl.DateTimeFormat('zh-CN', {month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false})
  const status = {open: '等待回复', answered: '已回复', cancelled: '已撤回'}
  let tickets = [], generation = 0, pending = false, writing = false, timer
  function notify(text, error = false) {
    feedback.textContent = text
    feedback.classList.toggle('support-error', error)
  }
  function showCount() {
    get('Count').textContent = message.value.length + ' / 400'
  }
  function forgetHistory() {
    tickets = []
    list.replaceChildren()
    get('Total').textContent = ''
  }
  message.oninput = showCount
  function render() {
    get('Total').textContent = tickets.length ? '（' + tickets.length + '）' : ''
    list.replaceChildren()
    if (!tickets.length) {
      list.append(element('p', 'support-empty', '还没有留言。发送后，可在这里查看回复。'))
      return
    }
    for (const t of tickets) {
      const item = element('div', 'support-ticket')
      item.dataset.state = t.state
      const meta = element('div', 'support-meta')
      const open = t.state === 'open'
      const action = element('button', 'support-link', open ? '撤回' : '删除')
      action.dataset.supportAction = open ? 'cancel' : 'clear'
      action.onclick = () => confirmAction(item, action, t)
      meta.append(element('strong', '', status[t.state]), element('time', '', time.format(t.created)), action)
      item.append(meta, element('p', 'support-text', t.message))
      if (t.state === 'answered') {
        const reply = element('div', 'support-reply')
        reply.append(element('b', '', agent + ' · ' + time.format(t.changed)), element('p', 'support-text', t.reply))
        item.append(reply)
      }
      list.append(item)
    }
  }
  function confirmAction(item, action, ticket) {
    const op = action.dataset.supportAction
    const cancel = op === 'cancel'
    list.querySelector('.support-confirm')?.remove()
    const panel = element('div', 'support-confirm')
    const accept = element('button', '', cancel ? '确认撤回' : '确认删除')
    const back = element('button', '', '保留')
    accept.dataset.supportConfirm = op
    back.onclick = () => { panel.remove(); action.focus() }
    accept.onclick = () => change(op, {id: ticket.id})
    panel.append(element('p', '', cancel ? '撤回后，工作人员将不再处理这条留言。' : '删除这条留言及回复？删除后无法恢复。'), back, accept)
    item.append(panel)
    back.focus()
  }
  async function load(quiet = false) {
    if (!dialog.open || pending || writing || (quiet && list.querySelector('.support-confirm'))) return
    const id = ++generation
    pending = true
    refresh.disabled = true
    if (!quiet) notify('正在查询留言…')
    try {
      const result = await api('mine', {area})
      if (id !== generation || !dialog.open) return
      if (quiet && list.querySelector('.support-confirm')) return
      const changed = result.tickets.some(t => t.state === 'answered' && !tickets.some(prev => prev.id === t.id && prev.state === 'answered'))
      if (!quiet || JSON.stringify(tickets) !== JSON.stringify(result.tickets)) {
        tickets = result.tickets
        render()
      }
      if (!quiet) notify('')
      else if (changed) notify(agent + '有新回复。')
      else if (feedback.dataset.retry) notify('')
      delete feedback.dataset.retry
    } catch (e) {
      if (id === generation && dialog.open) {
        if (e.status === 403) forgetHistory()
        if (!quiet || !feedback.textContent) {
          notify('查询失败。' + e.message, true)
          feedback.dataset.retry = '1'
        }
      }
    } finally {
      if (id === generation) { pending = false; refresh.disabled = false }
    }
  }
  async function change(op, data) {
    if (writing) return
    ++generation
    pending = false
    writing = true
    delete feedback.dataset.retry
    const sending = op === 'request'
    message.readOnly = send.disabled = refresh.disabled = true
    list.inert = true
    notify(sending ? '正在发送…' : '正在处理…')
    try {
      const result = await api(op, data)
      if (sending) { message.value = ''; showCount() }
      if (!dialog.open) return
      const duplicate = sending && tickets.some(t => t.id === result.ticket.id)
      if (sending && !duplicate) tickets.unshift(result.ticket)
      else if (duplicate) { notify('已收到相同留言，正在等待回复。'); return }
      else if (op === 'cancel') tickets = tickets.map(t => t.id === data.id ? result.ticket : t)
      else tickets = tickets.filter(t => t.id !== data.id)
      render()
      notify(sending ? '留言已发送。稍后可在这里查看回复。' : op === 'cancel' ? '已撤回。' : '已删除。')
    } catch (e) {
      if (dialog.open) {
        if (e.status === 403) forgetHistory()
        notify(e.message, true)
        feedback.scrollIntoView({block: 'nearest'})
      }
    } finally {
      writing = message.readOnly = send.disabled = refresh.disabled = list.inert = false
      if (dialog.open) {
        if (!sending) get('Close').focus({preventScroll: true})
        load(true)
      }
    }
  }
  get('Form').onsubmit = event => {
    event.preventDefault()
    const value = message.value.trim()
    if (Array.from(value).length < 2) {
      notify('请至少输入两个字。', true)
      return message.focus()
    }
    change('request', {area, message: value})
  }
  get('Close').onclick = () => dialog.close()
  refresh.onclick = () => load()
  opener.onclick = () => {
    if (dialog.open) return
    dialog.showModal()
    dialog.scrollTop = 0
    T06.ready.then(user => {
      get('Scope').textContent = (user.user ? '仅显示当前账号的留言。' : '访客请在当前浏览器查看回复。') + '已处理的留言保留 30 天。'
    }).catch(() => {})
    load()
    timer = setInterval(() => { if (!document.hidden) load(true) }, 15000)
  }
  dialog.addEventListener('close', () => {
    clearInterval(timer)
    ++generation
    pending = false
    forgetHistory()
    notify('')
  })
  window.addEventListener('pagehide', () => {
    if (dialog.open) dialog.close()
    message.value = ''
    showCount()
  })
})()

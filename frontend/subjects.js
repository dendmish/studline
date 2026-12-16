const labels = {
  new: 'Новое',
  in_progress: 'В работе',
  done: 'Выполнено'
};

const progressMarks = read('inProgress') || {};

const taskKey = t => JSON.stringify([
  config.url, t.id, t.title, t.deadline, t.subject || ''
]);
// В режиме API получаем статус с сервера, в деморежиме — из браузера
function taskStatus(t) {
  if (config.url) {
    return t.status;
  }

  return t.done ? 'done' : progressMarks[taskKey(t)] ? 'in_progress' : 'new';
}
function rememberStatus(t, status, changes={}) {
  delete progressMarks[taskKey(t)];
  if (status === 'in_progress') progressMarks[taskKey({...t,...changes})] = true;
  save('inProgress', progressMarks);
}
function statusControl(t) {
  const current=taskStatus(t);
  const options=Object.entries(labels).map(([v,label])=>
    `<option value="${v}" ${v===current?'selected':''}>${label}</option>`).join('');
  return `<select class="status-picker ${current}" data-task="${t.id}" aria-label="Статус задания «${escapeHTML(t.title)}»">${options}</select>`;
}
// Обработка изменения статуса задания
document.addEventListener('change', e => {
  if (!e.target.matches('[data-task]')) return;

  const t = tasks.find(x => x.id === Number(e.target.dataset.task));

  if (!t || busy || loading) {
    render();
    return;
  }

  const status = e.target.value;

  if (config.url) {
    return change('PATCH', t.id, {status}, 'Статус обновлён');
  }

  const done = status === 'done';

  if (t.done !== done) {
    return change('PATCH', t.id, {done}, 'Статус обновлён', status);
  }

  rememberStatus(t, status);
  render();
  toast('Статус сохранён в этом браузере');
});

let courses=[], courseError='';
let demoCourses=read('courses') ?? [...new Set(local.map(t=>t.subject).filter(Boolean))]
  .map((name,i)=>({name,id:i+1}));
async function loadCourses() {
  courseError='';
  if(!config.url){ courses=demoCourses; return; }
  try {
    const list=await request('', 'GET', undefined, '/subjects');
    if(!Array.isArray(list)||!list.every(c=>c && Number.isSafeInteger(c.id) && typeof c.name==='string'))
      throw new Error('Сервер вернул неверный формат списка предметов.');
    courses=list;
  } catch(e) { courses=[]; courseError=e.message; }
}
// Получаем названия предметов по ID и определяем выполненные задания
function syncTaskLabels() {
  const names = new Map(courses.map(c => [c.id, c.name]));

  for (const t of tasks) {
    t.subject = names.get(t.subject_id) ?? 'Предмет №' + t.subject_id;
    t.done = t.status === 'done';
  }
}
function subjectPanel() {
  const rows=courses.slice().sort((a,b)=>a.name.localeCompare(b.name,'ru')).map(c=>{
    const name=escapeHTML(c.name);
    return `<li class="course" data-course="${c.id}">
      <span class="book color${courseColor(c.name)}">${icon('BookOpen',21)}</span>
      <strong>${name}</strong>
      ${button('rename-course','Pencil','Переименовать «'+c.name+'»')}
      ${button('remove-course','Trash2','Удалить «'+c.name+'»')}
    </li>`;
  }).join('');
  return `<section class="panel"><div class="course-head"><h2>Список предметов · ${courses.length}</h2>
    <p>${config.url
  ? 'При переименовании предмета название обновится во всех заданиях.'
  : 'В созданных заданиях сохраняется прежнее название предмета.'}</p></div>
    <ul>${rows||`<li class="empty">${icon('BookOpen',32)}${loading?'Загрузка…':courseError?'Список недоступен':'Добавьте первый предмет, чтобы выбирать его в заданиях.'}</li>`}</ul></section>`;
}
// Выбор предмета при создании и редактировании задания
function courseField(t) {
  if (config.url) {
    const options = courses.slice()
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
      .map(c => `
        <option value="${c.id}" ${t?.subject_id === c.id ? 'selected' : ''}>
          ${escapeHTML(c.name)}
        </option>
      `).join('');

    return `
      <label>Предмет
        <select name="subject_id" required>
          <option disabled value="" ${t ? '' : 'selected'}>
            Выберите предмет
          </option>
          ${options}
        </select>
      </label>
    `;
  }

  // Выбор предмета в деморежиме
  const current = t?.subject || '';
  const names = courses.map(c => c.name)
    .sort((a, b) => a.localeCompare(b, 'ru'));

  if (current && !names.includes(current)) {
    names.unshift(current);
  }

  const options = names.map(name =>
    `<option ${current === name ? 'selected' : ''} value="${escapeHTML(name)}">
      ${escapeHTML(name)}
    </option>`
  ).join('');

  return `
    <label>Предмет <span>необязательно</span>
      <select name="subject">
        <option value="">Без предмета</option>
        ${options}
      </select>
    </label>
    ${!courses.length ? '<p>Добавить предмет можно в разделе «Предметы».</p>' : ''}
  `;
}
// Создание, переименование и удаление предметов
function courseDialog(c, remove = false) {
  if (remove) {
    // Проверяем наличие заданий у предмета
    if (config.url && tasks.some(t => t.subject_id === c.id)) {
      toast('Сначала перенесите задания этого предмета в другой предмет.');
      return;
    }

    return form(
      'Удалить предмет?',
      `<p class="question">«${escapeHTML(c.name)}»</p>
       <p>${config.url
         ? 'Это действие нельзя отменить.'
         : 'Задания останутся без изменений.'}</p>`,
      'Удалить',
      () => changeCourse('DELETE', c),
      true
    );
  }

  form(
    c ? 'Переименовать предмет' : 'Новый предмет',
    `<label>Название
      <input name="name" autofocus required maxlength="60"
        placeholder="Например, физика"
        value="${escapeHTML(c?.name || '')}">
    </label>`,
    c ? 'Сохранить' : 'Добавить',
    data => changeCourse(c ? 'PATCH' : 'POST', c, data.get('name').trim())
  );
}
async function changeCourse(method,c,name) {
  if(busy||loading) return;
  const submit=dialog.querySelector('[type=submit]');
  busy=true;
  submit.disabled=true;
  try {
    if(method!=='DELETE' && !name) throw new Error('Введите название предмета.');
    if(config.url) {
      await request(c?'/'+c.id:'',method,name?{name}:undefined,'/subjects');
    } else {
      if(demoCourses.some(x=>x.id!==c?.id&&x.name===name)) throw new Error('Такой предмет уже есть.');
      if(method==='POST') demoCourses.push({name,id:Date.now()});
      if(method==='PATCH') c.name=name;
      if(method==='DELETE') demoCourses=demoCourses.filter(x=>x.id!==c.id);
      save('courses',demoCourses);
    }
    dialog.close();
    await loadCourses();

    // Обновляем названия предметов в заданиях
    if (config.url && !courseError) {
      syncTaskLabels();
    }

    if (!courseError) {
      toast(method === 'DELETE' ? 'Предмет удалён' :
            method === 'PATCH' ? 'Название изменено' :
            'Предмет добавлен');
    }
  } catch(e) { $('#form-error').textContent=e.message; }
  finally { busy=false;submit.disabled=false;render(); }
}
loadTasks();

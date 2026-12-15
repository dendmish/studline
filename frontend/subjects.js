// До перехода API на TaskStatus сервер хранит только done.
const labels = {new:'Новое', in_progress:'В работе', done:'Выполнено'};
const progressMarks = read('inProgress') || {};
const taskKey = t => JSON.stringify([config.url, t.id, t.title, t.deadline, t.subject || '']);
function taskStatus(t) {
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
document.addEventListener('change', e=>{
  if(!e.target.matches('[data-task]')) return;
  const t=tasks.find(x=>x.id===Number(e.target.dataset.task));
  if(!t || busy || loading) { render(); return; }
  const status=e.target.value;
  const done=status==='done';
  if(t.done!==done) return change('PATCH', t.id, {done}, 'Статус обновлён', status);
  rememberStatus(t,status);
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
    <p>${config.url?'Предметы из базы данных':'Предметы этого браузера'}. В созданных заданиях сохраняется прежнее название предмета.</p></div>
    <ul>${rows||`<li class="empty">${icon('BookOpen',32)}${loading?'Загрузка…':courseError?'Список недоступен':'Добавьте первый предмет, чтобы выбирать его в заданиях.'}</li>`}</ul></section>`;
}
function courseField(t) {
  const current=t?.subject||'';
  const names=courses.map(c=>c.name).sort((a,b)=>a.localeCompare(b,'ru'));
  if(current&&!names.includes(current)) names.unshift(current);
  const options=names.map(name=>`<option ${current===name?'selected':''} value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join('');
  return `<label>Предмет <span>необязательно</span>
    <select name="subject"><option value="">Без предмета</option>${options}</select></label>
    ${!courses.length?'<p>Добавить предмет можно в разделе «Предметы».</p>':''}`;
}
function courseDialog(c,remove=false) {
  if(remove) {
    return form('Удалить предмет?',`<p class="question">«${escapeHTML(c.name)}»</p><p>Задания останутся без изменений.</p>`,
      'Удалить',()=>changeCourse('DELETE',c),true);
  }
  form(c?'Переименовать предмет':'Новый предмет',
    `<label>Название<input name="name" autofocus required maxlength="60" placeholder="Например, физика" value="${escapeHTML(c?.name||'')}"></label>`,
    c?'Сохранить':'Добавить',data=>changeCourse(c?'PATCH':'POST',c,data.get('name').trim()));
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
    if(!courseError) toast(method==='DELETE'?'Предмет удалён':method==='PATCH'?'Название изменено':'Предмет добавлен');
  } catch(e) { $('#form-error').textContent=e.message; }
  finally { busy=false;submit.disabled=false;render(); }
}
loadTasks();
